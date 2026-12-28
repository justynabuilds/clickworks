"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"

// An event ticket on two stocks, a light body and a graphite stub joined along a perforated line: pull the stub
// outward (or press Enter) and it tears off. The motion is a few hand-rolled springs and tweens that write CSS
// variables on the ticket, and the sound is made live, so there are no dependencies or audio files.

export type TearTicketFoil = "silver" | "gold" | "rose" | "copper"

/** Colours you can set per theme. Part keys default to the base token they use. */
export interface TearTicketColors {
  surface: string
  ink: string
  /** The body's card stock. The torn fibres mix from it. */
  paper: string
  /** Values on the body. */
  text: string
  /** Labels and the tagline on the body. */
  muted: string
  /** The stub's stock. */
  stub: string
  /** Text and barcode on the stub; its labels use a tint of it. */
  stubText: string
  /** The card's visible thickness along the bottom. */
  edge: string
  /** The stamp's ink, after the tear. */
  stamp: string
  /** The keyboard focus ring. */
  focus: string
}

export interface TearTicketDetail {
  label: string
  value: string
}

export interface TearTicketProps {
  /** The event's name, foil stamped. */
  title?: string
  /** The small line above the title. */
  kicker?: string
  /** One line under the title. */
  tagline?: string
  /** The columns along the bottom of the body. */
  details?: TearTicketDetail[]
  /** An oversized numeral pressed into the card. Empty hides it. */
  edition?: string
  /** The ticket's serial, top right; also the microtext on the strip and the barcode's pattern. */
  number?: string
  /** An image url for a small mark before the kicker, printed in the label colour. */
  logo?: string
  /** The big foil number on the stub. */
  entry?: string
  /** The label at the top of the stub. */
  admit?: string
  /** The seat line under the entry number. */
  seat?: string
  /** The hint by the arrow, before the tear. */
  hint?: string
  /** The stamp pressed into the body after the tear. Empty: no stamp. */
  stamp?: string
  /** Which end the stub is on. */
  stubSide?: "right" | "left"
  /** The tear, for a ticket you control. Leave it out and the ticket keeps its own. */
  torn?: boolean
  /** Whether the ticket starts torn, when you don't control it. */
  defaultTorn?: boolean
  /** Torn or put back, by a pull, a key or a reset. */
  onChange?: (torn: boolean) => void
  /** After the tear the stub stays beside the body, or drops away. */
  afterTear?: "keep" | "drop"
  /** Put the stub back this many seconds after the tear. 0 keeps it torn. */
  resetAfter?: number
  /** How far to pull, in px, before the stub comes away. */
  tearDistance?: number
  /** How far a mouse tilts the ticket, in degrees. 0 keeps it flat. */
  tilt?: number
  foil?: TearTicketFoil
  /** The holographic strip along the perforation. */
  holo?: boolean
  /** Paper grain: 0 none, 1 default, 2 twice as much. */
  grain?: number
  /** A tap for every bit that gives way, firmer the further it tears, and a full one as it comes off. */
  sound?: boolean
  /** A small vibration as it tears, on phones that have it. */
  haptics?: boolean
  /** The ticket's widest width in px. It scales down with its container. */
  maxWidth?: number
  /** Corner radius in px. Default: follows the corners (--cw-radius), else 14. */
  radius?: number
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<TearTicketColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<TearTicketColors>
  /** Font family. Leave it out to use the page's font. */
  font?: string
  /** Depth of the shadows: 0 flat, 1 default, 2 deeper. */
  shadow?: number
  /** The finish: "pearl" (default) has the sheen and soft shadows, "soft" keeps a little of both, "flat" has neither, for flat sites. */
  finish?: "pearl" | "soft" | "flat"
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

const DETAILS: TearTicketDetail[] = [
  { label: "When", value: "Fri 12 Nov" },
  { label: "Doors", value: "19:30" },
  { label: "Where", value: "Pier 4" },
]

// Foils: highlights stop short of pure white, darks short of black.
const FOILS: Record<TearTicketFoil, string> = {
  silver: "linear-gradient(100deg,#5d6168 0%,#8f959d 12%,#d5d9de 24%,#f3f4f6 31%,#aab0b8 40%,#666b72 52%,#9aa0a8 62%,#e1e4e8 72%,#f5f6f7 77%,#9ca2aa 87%,#5f636a 100%)",
  gold: "linear-gradient(100deg,#6b4d1e 0%,#a8813a 12%,#e9cf86 24%,#fbf0c8 31%,#c39a45 40%,#7a5822 52%,#b88f3e 62%,#f3dd9a 72%,#fdf3d2 77%,#b38a3c 87%,#6e5020 100%)",
  rose: "linear-gradient(100deg,#7c4237 0%,#b26f60 12%,#e8b3a2 24%,#fbe3d8 31%,#c88676 40%,#84493d 52%,#b97a6a 62%,#f0c5b5 72%,#fde9df 77%,#b47567 87%,#7a4136 100%)",
  copper: "linear-gradient(100deg,#5e2f16 0%,#94522a 12%,#d9915c 24%,#f6c99d 31%,#b06a37 40%,#6a3519 52%,#a65f31 62%,#e8a875 72%,#f9d7b4 77%,#a35d30 87%,#5c2e15 100%)",
}

// Tiled svg noise: a fine grain and long paper fibres. A worn mask so the stamp reads pressed, not printed.
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`
const FIBRE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.012 0.38' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23f)'/></svg>")`
const WORN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='w'><feTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='2' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 2.05'/></filter><rect width='100%' height='100%' filter='url(%23w)'/></svg>")`

// Motion. Each named channel writes its value to a --_<name> CSS variable on the ticket. A Spring has stiffness
// k, damping c and mass m; a Tween has a duration d in seconds and cubic-bezier points e.
type Spring = { k: number; c: number; m: number }
type Tween = { d: number; e: [number, number, number, number] }
const HEAVY: Spring = { k: 260, c: 32, m: 1.2 }
const SETTLE: Spring = { k: 190, c: 27, m: 1 }
const CURL: Spring = { k: 520, c: 42, m: 1 }
// Taken while it still settles, the stub comes to the hand instead of jumping into it.
const CATCH: Spring = { k: 1500, c: 76, m: 1 }
// Paper let go: it whips back past flat and flutters once or twice before it lies still.
const WHIP: Spring = { k: 210, c: 11, m: 1 }
const FALL: Tween = { d: 0.85, e: [0.55, 0, 0.85, 0.4] }
const QUICK: Tween = { d: 0.2, e: [0, 0, 0.58, 1] }
const SNAP: Tween = { d: 0.22, e: [0.2, 0.8, 0.2, 1] }
const EASE: Tween = { d: 0.35, e: [0, 0, 0.58, 1] }

// How many strips the stub curls in, and how far the first and the last one turn, in degrees.
const STRIPS = 12
const TURN = [3.2, 6.4]

// A CSS cubic-bezier as a function of x, solved for t with a few Newton steps.
function bezier([x1, y1, x2, y2]: Tween["e"]) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  return (x: number) => {
    let t = x
    for (let i = 0; i < 8; i++) {
      const slope = (3 * ax * t + 2 * bx) * t + cx
      if (Math.abs(slope) < 1e-6) break
      t -= (((ax * t + bx) * t + cx) * t - x) / slope
    }
    t = Math.min(1, Math.max(0, t))
    return ((ay * t + by) * t + cy) * t
  }
}

type Channel = { v: number; vel: number; to: number; sp?: Spring; tw?: { d: number; f: (x: number) => number; from: number; t: number } }
function motion(get: () => HTMLElement | null) {
  const channels: Record<string, Channel> = {}
  let raf = 0
  let last = 0
  const o = { speed: 1, reduced: false }
  const write = (name: string, value: number) => get()?.style.setProperty(`--_${name}`, String(Math.round(value * 1000) / 1000))
  const loop = (now: number) => {
    raf = 0
    // Frames are capped at 48ms, so a stalled tab doesn't jump.
    const dt = (Math.min(48, now - last) / 1000) * o.speed
    last = now
    let busy = false
    for (const name in channels) {
      const ch = channels[name]
      if (ch.tw) {
        ch.tw.t += dt
        const progress = Math.min(1, ch.tw.t / ch.tw.d)
        ch.v = ch.tw.from + (ch.to - ch.tw.from) * ch.tw.f(progress)
        if (progress >= 1) ch.tw = undefined
        else busy = true
      } else if (ch.sp) {
        // Steps of at most 4ms keep the stiff springs stable on a slow frame.
        for (let step = 0, steps = Math.max(1, Math.ceil(dt / 0.004)); step < steps; step++) {
          const h = dt / steps
          ch.vel += ((-ch.sp.k * (ch.v - ch.to) - ch.sp.c * ch.vel) / ch.sp.m) * h
          ch.v += ch.vel * h
        }
        if (Math.abs(ch.v - ch.to) < 0.001 && Math.abs(ch.vel) < 0.01) {
          ch.v = ch.to
          ch.vel = 0
          ch.sp = undefined
        } else busy = true
      } else continue
      write(name, ch.v)
    }
    if (busy) raf = requestAnimationFrame(loop)
  }
  const api = {
    o,
    get: (name: string) => channels[name]?.v ?? 0,
    set(name: string, v: number) {
      const ch = (channels[name] ??= { v, vel: 0, to: v })
      ch.v = ch.to = v
      ch.vel = 0
      ch.sp = ch.tw = undefined
      write(name, v)
    },
    to(name: string, v: number, how: Spring | Tween) {
      if (o.speed <= 0) return api.set(name, v)
      const ch = (channels[name] ??= { v: 0, vel: 0, to: 0 })
      const curve = o.reduced ? QUICK : how
      ch.to = v
      if ("k" in curve) {
        ch.sp = curve
        ch.tw = undefined
      } else {
        ch.tw = { d: curve.d, f: bezier(curve.e), from: ch.v, t: 0 }
        ch.sp = undefined
        ch.vel = 0
      }
      if (!raf && typeof requestAnimationFrame !== "undefined") {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    },
    /** Sets a channel moving without changing where it's going. */
    push(name: string, vel: number) {
      const ch = channels[name]
      if (ch && o.speed > 0 && !o.reduced) ch.vel += vel
    },
    stop() {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    },
  }
  return api
}

// Sound: one short, warm, round tone, made live with Web Audio, the same in every Clickworks component. What happens is
// told by when the taps fall, how firm they are and how close together. Nothing plays before a real press.
let audio: AudioContext | null = null

const voice = { out: null as GainNode | null, due: [] as number[], tired: 0 }

/** Gets the sound ready. Only ever from a real press, or once there has been one. */
const warm = () => {
  const AC = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  try {
    audio ??= new AC()
  } catch {
    return
  }
  if (audio.state !== "running") void audio.resume().catch(() => {})
  if (voice.out) return
  voice.out = audio.createGain()
  voice.out.gain.value = 0.48
  voice.out.connect(audio.destination)
}

// How a tap dies away: quick at first, then a long, smooth settle.
const DYING = Array.from({ length: 128 }, (_, i) => {
  let a = 0,
    b = 1
  for (let n = 0; n < 24; n++) {
    const t = (a + b) / 2
    if (((1.6 * t - 1.2) * t + 0.6) * t < i / 127) a = t
    else b = t
  }
  return i === 127 ? 0 : (1 - (3 - 2 * a) * a * a) ** 2.2
})

/** One tap. w: how firm, 0 to 1. at: seconds from now. pan: left to right, -1 to 1. out: letting go. dull: it can't, or it's wrong. */
type Tap = { w: number; at?: number; pan?: number; out?: boolean; dull?: boolean }

const bead = ({ w: firm, at = 0, pan = 0, out, dull }: Tap) => {
  if (!audio || !voice.out) return
  const t = audio.currentTime + 0.003 + at,
    w = Math.min(1, Math.max(0, firm)) * (out ? 0.62 : 1),
    close = w > 0.58 || dull ? 0.03 : 0.05
  // closer together than this they melt into a buzz, so a fast pull skips some; a firm one gets through
  if (voice.due.some((d) => Math.abs(t - d) < close)) return
  // many in a row step back, so a long pull stays pleasant
  voice.tired *= Math.exp(-Math.max(0, t - Math.max(-9, ...voice.due)) / 0.5)
  const loud = (0.1 + 0.33 * w) * (0.95 + Math.random() * 0.1) * (1 - 0.45 * Math.min(1, voice.tired / 6) * (1 - w)),
    long = 0.082 * (dull ? 0.7 : 0.8 + 0.5 * w),
    up = t + (out ? 0.009 : 0.004),
    soft = audio.createBiquadFilter(),
    side = audio.createStereoPanner()
  voice.tired = Math.min(6, voice.tired + 1)
  voice.due = [...voice.due.slice(-11), t]
  soft.type = "lowpass"
  // firmer is a little brighter too, the way a real touch is
  soft.frequency.value = 950 * (dull ? 0.7 : 0.8 + 0.4 * w)
  soft.Q.value = 0.5
  side.pan.value = Math.min(1, Math.max(-1, pan)) * 0.3
  soft.connect(side).connect(voice.out)
  for (const [times, much, share] of [
    [1, 1, 1],
    [2, 0.12, 0.5],
    [3, 0.03, 0.5],
  ]) {
    const o = audio.createOscillator(),
      g = audio.createGain()
    o.frequency.value = 415 * times
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(loud * much, up)
    g.gain.setValueCurveAtTime(Float32Array.from(DYING, (y) => y * loud * much), up, long * share)
    o.connect(g).connect(soft)
    o.start(t)
    o.stop(up + long * share + 0.02)
  }
}

// A seeded random generator (mulberry32), so the fibres and the barcode come out the same on every render.
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// An FNV-1a hash of the ticket number, to seed its barcode.
function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// The perforated edge: two corner notches and half holes along the tear line. Each piece carries half of
// every hole, so joined they read as full punches, and once torn each edge is scalloped.
function perf(side: "left" | "right", notch: number, hole: number, spacing: number): CSSProperties {
  const x = side === "right" ? "100%" : "0%"
  const toward = side === "right" ? "to left" : "to right"
  const step = Math.max(hole * 2 + 2, spacing)
  const image = [
    `radial-gradient(circle at ${x} 0%,transparent ${notch}px,#000 ${notch + 0.6}px)`,
    `radial-gradient(circle at ${x} 100%,transparent ${notch}px,#000 ${notch + 0.6}px)`,
    `radial-gradient(circle at ${x} 50%,transparent ${hole}px,#000 ${hole + 0.6}px)`,
    `linear-gradient(${toward},transparent ${hole * 2}px,#000 ${hole * 2}px)`,
  ].join(",")
  const size = `100% 100%,100% 100%,${hole * 2}px ${step}px,100% 100%`
  const position = `0 0,0 0,${x} 50%,0 0`
  const repeat = "no-repeat,no-repeat,repeat-y,no-repeat"
  return {
    WebkitMaskImage: image,
    maskImage: image,
    WebkitMaskSize: size,
    maskSize: size,
    WebkitMaskPosition: position,
    maskPosition: position,
    WebkitMaskRepeat: repeat,
    maskRepeat: repeat,
    WebkitMaskComposite: "source-in,source-in,source-over,source-over",
    maskComposite: "intersect,intersect,add,add",
  } as CSSProperties
}

// Torn fibres: thin strands along the tear, revealed top to bottom as it runs. The notches are cut, not torn.
function Fibres({ k, side, seed, inset, notch }: { k: string; side: "left" | "right"; seed: number; inset: number; notch: number }) {
  const strands = useMemo(() => {
    const random = seeded(seed)
    return Array.from({ length: 90 }, (_, i) => ({ y: ((i + random()) / 90) * 100, x: random() * inset, len: 1.5 + random() * 6, a: (random() - 0.5) * 70, w: 0.4 + random() * 0.6, o: 0.45 + random() * 0.5, alt: random() > 0.72 }))
  }, [seed, inset])
  const flip = side === "left"
  const cut = `linear-gradient(to bottom,transparent ${notch + 1}px,#000 ${notch + 4}px,#000 calc(100% - ${notch + 4}px),transparent calc(100% - ${notch + 1}px))`
  return (
    <div
      className={`${k}-fib`}
      aria-hidden="true"
      style={{ width: inset + 8, [flip ? "right" : "left"]: "100%", [flip ? "marginRight" : "marginLeft"]: -inset, transform: flip ? "scaleX(-1)" : undefined }}
    >
      <div style={{ position: "absolute", inset: 0, WebkitMaskImage: cut, maskImage: cut }}>
        {strands.map((strand, i) => (
          <i
            key={i}
            className={strand.alt ? `${k}-alt` : undefined}
            style={{ top: `${strand.y}%`, left: strand.x, width: strand.len, height: strand.w, borderRadius: strand.w, opacity: strand.o, transform: `rotate(${strand.a}deg)` }}
          />
        ))}
      </div>
    </div>
  )
}

function Barcode({ k, value, height }: { k: string; value: string; height: number }) {
  const { bars, total } = useMemo(() => {
    const random = seeded(hash(value || "0"))
    const widths = [0.7, 1, 1.6, 2.2]
    let x = 0
    const drawn: { x: number; w: number }[] = []
    // Bars and gaps alternate, so only every other width is drawn.
    for (let i = 0; i < 52; i++) {
      const w = widths[Math.floor(random() * widths.length)]
      if (i % 2 === 0) drawn.push({ x, w })
      x += w
    }
    return { bars: drawn, total: x }
  }, [value])
  return (
    <svg className={`${k}-bar`} aria-hidden="true" viewBox={`0 0 ${total} 10`} preserveAspectRatio="none" width="100%" height={height}>
      {bars.map((bar, i) => (
        <rect key={i} x={bar.x} y={0} width={bar.w} height={10} fill="currentColor" />
      ))}
    </svg>
  )
}

// Focus rings are for keyboard users. Any press hides them page-wide until a real key comes in.
const MOD = /^(Shift|Meta|Control|Alt|AltGraph|CapsLock|Fn|FnLock|Hyper|Super|OS)$/
const hand = () => {
  const g = globalThis as { cwHand?: boolean }
  if (g.cwHand || typeof document === "undefined") return
  g.cwHand = true
  const html = document.documentElement
  addEventListener("pointerdown", (e) => e.isTrusted && html.setAttribute("data-cw-hand", ""), true)
  addEventListener("keydown", (e) => e.isTrusted && !e.metaKey && !e.ctrlKey && !MOD.test(e.key) && html.removeAttribute("data-cw-hand"), true)
}
// useLayoutEffect warns during server rendering, so fall back to useEffect there.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect

// Each part reads its own colour for the theme (--cwl-* or --cwd-*), then the base token it paints with.
const PARTS = (prefix: string, fallback: { paper: string; muted: string; stub: string; stubText: string; edge: string }) => `
  --_paper:var(--${prefix}-paper,${fallback.paper});
  --_text:var(--${prefix}-text,var(--_ink));
  --_muted:var(--${prefix}-muted,${fallback.muted});
  --_stub:var(--${prefix}-stub,${fallback.stub});
  --_stubText:var(--${prefix}-stubText,${fallback.stubText});
  --_edge:var(--${prefix}-edge,${fallback.edge});
  --_stamp:var(--${prefix}-stamp,var(--cw-accent,var(--_ink)));
  --_focus:var(--${prefix}-focus,var(--_ink));`
const LIGHT_PARTS = PARTS("cwl", {
  paper: "color-mix(in oklab,var(--_surface),#fff 45%)",
  muted: "color-mix(in oklab,var(--_ink) 54%,var(--_paper))",
  stub: "var(--cw-key,color-mix(in oklab,var(--_ink) 90%,var(--_surface)))",
  stubText: "var(--cw-key-ink,color-mix(in oklab,var(--_surface),#fff 40%))",
  edge: "color-mix(in oklab,var(--_ink) 13%,var(--_surface))",
})
const DARK_PARTS = PARTS("cwd", {
  paper: "var(--_surface)",
  muted: "color-mix(in oklab,var(--_ink) 56%,var(--_paper))",
  stub: "var(--cw-key,color-mix(in oklab,var(--_ink) 94%,var(--_surface)))",
  stubText: "var(--cw-key-ink,color-mix(in oklab,var(--_surface) 55%,#000))",
  edge: "color-mix(in oklab,var(--_surface) 38%,#000)",
})
const DARK = `
  --_surface:var(--cwd-surface,var(--cw-surface,#25262A));
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F3F5));
  --_shadow:var(--cw-shadow,0 0 0);
  --_shadow-near:.6;
  --_shadow-mid:.36;
  --_shadow-far:.32;
  --_edition-ink:7%;
  --_edition-light:4%;
  --_edition-shade:30%;
  --_grain-strength:.35;
  --_score-shade:22%;
  --_blend:screen;
  --_face-light:93%;
  --_ft-paper:0%;
  --_ft-stub:16%;
  ${DARK_PARTS}`

/** Keeps a site's own rules for plain tags (button, form, h2, svg) out. Weaker than any class, so yours still win. */
const guard = (c: string) => {
  const on = (tags: string) => `:where(.${c}) :is(${tags}):not(x y z)`
  return `
:is(section,article,figure,form,nav,div):where(.${c}):not(x y z){margin:0;padding:0}
${on("button,input,textarea,select")}{width:auto;min-width:0;min-height:0;margin:0;letter-spacing:normal;text-transform:none;text-shadow:none;box-shadow:none}
${on("section,article,figure,blockquote,form,nav,header,footer,p,ul,ol,li,label")}{margin:0;padding:0;border:0;background:none;box-shadow:none;color:inherit;font-family:inherit;font-size:inherit;font-weight:inherit;font-style:inherit;line-height:inherit;letter-spacing:inherit;text-transform:inherit}
${on("ul,ol,li")}{list-style:none}
${on("h1,h2,h3,h4")}{margin:0;padding:0;border:0;color:inherit;font-family:inherit;letter-spacing:inherit;text-transform:inherit}
${on("a,span,b,i,em,small")}{letter-spacing:inherit;text-transform:inherit}
${on("label")}{display:inline}
${on("svg")}{stroke:inherit}
${on("svg")}:where(:not([fill])){fill:inherit}
${on("svg")}:where([fill=none]){fill:none}
${on("svg")}:where([fill=currentColor]){fill:currentColor}
${on("svg")}:where([stroke=currentColor]){stroke:currentColor}`
}

const CSS = `${guard("cwtk")}
.cwtk{
  --_surface:var(--cwl-surface,var(--cw-surface,#F3F4F6));
  --_ink:var(--cwl-ink,var(--cw-ink,#111214));
  --_sheen:var(--cw-sheen,1);
  --_shadow:var(--cw-shadow,30 34 50);
  --_shadow-near:.3;
  --_shadow-mid:.12;
  --_shadow-far:.1;
  --_edition-ink:5%;
  --_edition-light:55%;
  --_edition-shade:6%;
  --_grain-strength:1;
  --_score-shade:7%;
  --_blend:multiply;
  --_face-light:82%;
  --_ft-paper:16%;
  --_ft-stub:0%;
  /* The stub is the key: you pull it. Card stock, no wells and no controls besides it, so no sunk or control radius. */
  ${LIGHT_PARTS}
}
.cwtk[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwtk[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwtk[data-theme=auto]{${DARK}}
.cwtk{--_lx:.5;--_ly:.5;--_sx:0;--_sy:0;--_sr:0;--_so:1;--_mx:0;--_pull:0;--_tear:0;--_curl:0;--_depth:var(--cw-depth,1);--_ring:color-mix(in oklab,var(--_focus) 40%,transparent);
  position:relative;box-sizing:border-box;display:flex;width:100%;max-width:var(--_max-width,640px);min-height:calc(280px * var(--_k));
  font-size:0;line-height:0;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;-webkit-font-smoothing:antialiased}
.cwtk *{box-sizing:border-box}
.cwtk p{margin:0}
/* The tilt: a few degrees toward a mouse, and every reflection moves against it. */
.cwtk-tilt{flex:1;min-width:0;display:flex}
.cwtk[data-tilt] .cwtk-tilt{transform:perspective(1100px) rotateX(calc((.5 - var(--_ly)) * 2deg * var(--_tilt))) rotateY(calc((var(--_lx) - .5) * 2deg * var(--_tilt)))}
.cwtk[data-side=left] .cwtk-tilt{flex-direction:row-reverse}
.cwtk-main,.cwtk-stub{position:relative;display:flex;
  filter:drop-shadow(0 .5px .5px rgb(var(--_shadow) / calc(var(--_shadow-near) * var(--_depth)))) drop-shadow(1px 3px 4px rgb(var(--_shadow) / calc(var(--_shadow-mid) * var(--_depth)))) drop-shadow(4px 14px 18px rgb(var(--_shadow) / calc(var(--_shadow-far) * var(--_depth))))}
.cwtk-main{flex:1;min-width:0;transform:translateX(calc(var(--_mx) * 1px))}
.cwtk-edge,.cwtk-face{position:absolute;inset:0;pointer-events:none}
.cwtk-edge{transform:translateY(1.5px);background:var(--_edge)}
.cwtk-stub .cwtk-edge{background:color-mix(in srgb,var(--_stub) 82%,#000)}
/* Flat stock with only a whisper of falloff, so it reads as print, not a render. */
.cwtk-face{overflow:hidden;background:linear-gradient(170deg,color-mix(in srgb,var(--_paper) calc(100% - 3% * var(--_sheen)),#fff) 0%,var(--_paper) 50%,color-mix(in srgb,var(--_paper) 97%,#000) 100%);
  box-shadow:inset 0 1px 0 color-mix(in srgb,var(--_paper) calc(100% - (100% - var(--_face-light)) * var(--_sheen)),#fff),inset 0 -1px 0 rgb(var(--_shadow) / calc(.1 * var(--_depth)))}
.cwtk-stub .cwtk-face{background:linear-gradient(170deg,color-mix(in srgb,var(--_stub) calc(100% - 3% * var(--_sheen)),#fff) 0%,var(--_stub) 50%,color-mix(in srgb,var(--_stub) 97%,#000) 100%);box-shadow:inset 0 1px 0 color-mix(in srgb,var(--_stub) calc(100% - 18% * var(--_sheen)),#fff),inset 0 -1px 0 rgb(var(--_shadow) / calc(.1 * var(--_depth)))}
.cwtk-grain{position:absolute;inset:0;background-image:${GRAIN},${FIBRE};background-size:160px 160px,320px 320px;mix-blend-mode:multiply;opacity:calc(.07 * var(--_grain,1) * var(--_grain-strength))}
/* Shade where the card is scored along the perforation. */
.cwtk-occ{position:absolute;top:0;bottom:0;width:18px;right:0;background:linear-gradient(to left,rgb(var(--_shadow) / var(--_score-shade)),transparent)}
.cwtk-stub .cwtk-occ,.cwtk[data-side=left] .cwtk-main .cwtk-occ{right:auto;left:0;background:linear-gradient(to right,rgb(var(--_shadow) / var(--_score-shade)),transparent)}
.cwtk[data-side=left] .cwtk-stub .cwtk-occ{left:auto;right:0;background:linear-gradient(to left,rgb(var(--_shadow) / var(--_score-shade)),transparent)}
.cwtk-ed{position:absolute;bottom:0;font-size:calc(205px * var(--_k));font-weight:300;line-height:.74;letter-spacing:-.06em;font-variant-numeric:tabular-nums;white-space:nowrap;
  color:color-mix(in srgb,var(--_text) var(--_edition-ink),transparent);text-shadow:0 1px 0 color-mix(in srgb,#fff var(--_edition-light),transparent),0 -1px 0 rgb(var(--_shadow) / var(--_edition-shade))}
/* The holographic strip: mostly silver with a narrow, quiet iridescent band, like a security foil. */
.cwtk-holo{position:absolute;top:0;bottom:0;overflow:hidden;border-radius:1px;opacity:.85;
  background-image:repeating-linear-gradient(72deg,rgb(255 255 255 / .22) 0px,rgb(255 255 255 / .22) .6px,transparent .6px,transparent 2.4px),linear-gradient(135deg,#d9dcdf 0%,#d9dcdf 30%,#e3d7df 38%,#d6e0dd 46%,#d5dbe6 54%,#e2ddce 62%,#d9dcdf 70%,#d9dcdf 100%),linear-gradient(180deg,#e4e6e8 0%,#a9aeb4 50%,#e8e9eb 100%);
  background-size:100% 100%,300% 300%,100% 100%;background-position:0 0,calc(20% + (1 - var(--_lx)) * 60%) calc((1 - var(--_ly)) * 100%),0 0;background-blend-mode:overlay,multiply,normal;
  box-shadow:inset 0 0 0 .5px rgb(30 24 40 / .16),inset 1px 0 0 rgb(255 255 255 / .4)}
.cwtk-holo::before{content:"";position:absolute;inset:0;mix-blend-mode:screen;background:radial-gradient(120px 90px at calc((1 - var(--_lx)) * 100%) calc((1 - var(--_ly)) * 100%),rgb(255 252 240 / .55),transparent 70%)}
.cwtk-micro::before{content:attr(data-t)}
.cwtk-micro{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;white-space:nowrap;font-size:4.5px;line-height:1;letter-spacing:.14em;text-transform:uppercase;color:rgb(40 36 70 / .38)}
.cwtk-fib{position:absolute;top:0;bottom:0;pointer-events:none;transform-origin:50% 50%;
  -webkit-mask-image:linear-gradient(to bottom,#000 calc(var(--_tear) * 100% - 3%),transparent calc(var(--_tear) * 100% + 1%));mask-image:linear-gradient(to bottom,#000 calc(var(--_tear) * 100% - 3%),transparent calc(var(--_tear) * 100% + 1%))}
.cwtk-fib i{position:absolute;transform-origin:0 50%;background:color-mix(in srgb,var(--_paper) 78%,#fff)}
.cwtk-fib i.cwtk-alt{background:color-mix(in srgb,var(--_paper) 86%,#9a9b9e)}
.cwtk-stub .cwtk-fib i{background:color-mix(in srgb,var(--_stub) 78%,#fff)}
.cwtk-stub .cwtk-fib i.cwtk-alt{background:color-mix(in srgb,var(--_stub) 86%,#9a9b9e)}
.cwtk-in{position:relative;flex:1;min-width:0;display:flex;flex-direction:column}
.cwtk-top{display:flex;justify-content:space-between;align-items:center}
.cwtk-kick{display:flex;align-items:center;min-width:0}
.cwtk-logo{flex:none;display:flex;background:var(--_muted);-webkit-mask:var(--_logo) left center/contain no-repeat;mask:var(--_logo) left center/contain no-repeat}
.cwtk-logo img{display:block;width:auto;visibility:hidden}
.cwtk-l{font-size:calc(11px * var(--_label-scale));font-weight:500;line-height:1.2;letter-spacing:.01em;color:var(--_muted)}
.cwtk-b{font-size:calc(14px * var(--_body-scale));font-weight:500;line-height:1.4;letter-spacing:-.005em;color:var(--_muted)}
.cwtk-v{font-size:calc(14px * var(--_body-scale));font-weight:500;line-height:1.4;letter-spacing:-.005em;color:var(--_text);font-variant-numeric:tabular-nums}
.cwtk-tag{max-width:36ch;text-wrap:balance}
.cwtk-meta{display:flex;flex-wrap:wrap;margin-top:auto}
.cwtk-meta>div{display:flex;flex-direction:column;gap:4px}
/* Foil is pressed in, so with a light at the top left it has a shadow on its upper edge and a light on its lower. */
.cwtk-foil{display:inline-block;filter:drop-shadow(.5px 1px 0 rgb(255 255 255 / .35)) drop-shadow(0 -.5px 0 rgb(0 0 0 / .3))}
/* On light stock the foil is laid a shade deeper, so its brightest sweep never vanishes into the paper. */
.cwtk-title{--_ft:var(--_ft-paper)}
.cwtk-entry{--_ft:var(--_ft-stub)}
.cwtk-foil>span{display:inline-block;color:transparent;padding:.18em .12em .24em .06em;margin:-.18em -.12em -.24em -.06em;background-image:linear-gradient(rgb(0 0 0 / var(--_ft,0%)),rgb(0 0 0 / var(--_ft,0%))),var(--_foil);background-size:260% 100%;
  background-position:calc((1 - var(--_lx)) * 100%) 50%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.cwtk-title{font-size:max(24px,calc(44px * var(--_k)));font-weight:600;line-height:1;letter-spacing:-.035em}
.cwtk-entry{font-size:max(34px,calc(60px * var(--_k)));font-weight:300;line-height:1;letter-spacing:-.05em;font-variant-numeric:tabular-nums}
/* The stamp, pressed in once the stub is gone. */
.cwtk-stamp{position:absolute;top:50%;pointer-events:none;mix-blend-mode:var(--_blend);opacity:0;transform:translateY(-50%) rotate(-9deg) scale(1.14);
  -webkit-mask:${WORN} 0 0/140px 140px;mask:${WORN} 0 0/140px 140px;transition:opacity calc(.2s * var(--cw-time,1)) ease-out,transform calc(.2s * var(--cw-time,1)) ease-out}
.cwtk-stamp>div{font-size:calc(14px * var(--_body-scale));font-weight:500;line-height:1.4;white-space:nowrap;letter-spacing:.02em;color:var(--_stamp);border:1.5px solid var(--_stamp);border-radius:4px;box-shadow:inset 0 0 0 2.5px var(--_paper),inset 0 0 0 3.5px var(--_stamp)}
.cwtk[data-torn] .cwtk-stamp{opacity:.9;transform:translateY(-50%) rotate(-9deg) scale(1);transition:opacity calc(.45s * var(--cw-time,1)) cubic-bezier(.2,.9,.3,1) calc(.15s * var(--cw-time,1)),transform calc(.5s * var(--cw-time,1)) cubic-bezier(.2,.9,.3,1) calc(.15s * var(--cw-time,1))}
.cwtk-stub{flex:none;transform-origin:0 100%;touch-action:pan-y;cursor:grab;outline:2px solid transparent;outline-offset:4px;opacity:var(--_so);
  transform:translate(calc(var(--_sx) * 1px),calc(var(--_sy) * 1px)) rotate(calc(var(--_sr) * 1deg));transition:outline-color calc(.12s * var(--cw-time,1)) ease}
.cwtk[data-side=left] .cwtk-stub{transform-origin:100% 100%}
.cwtk[data-drag] .cwtk-stub{cursor:grabbing}
.cwtk[data-torn] .cwtk-stub{cursor:default}
.cwtk-stub:focus-visible{outline-color:var(--_ring)}
:root[data-cw-hand] .cwtk-stub{outline-color:transparent}
/* While it's pulled the stub is cut into strips that each turn a little further than the last, so it curls up out of the
   page like paper. Flat again, the strips are gone and the stub is one plain piece. */
.cwtk[data-bent] .cwtk-flat{visibility:hidden}
.cwtk-flat{position:relative;flex:1;min-width:0;display:flex}
.cwtk-bend{position:absolute;inset:0;pointer-events:none;perspective:900px;perspective-origin:-60% 40%}
.cwtk[data-side=left] .cwtk-bend{perspective-origin:160% 40%}
.cwtk-fold{position:absolute;top:0;bottom:0;transform-style:preserve-3d;transform-origin:0 50%;transform:rotateY(calc(var(--_curl) * var(--_turn)))}
.cwtk[data-side=left] .cwtk-fold{transform-origin:100% 50%}
.cwtk-bend>.cwtk-fold{transform-origin:0 100%;transform:rotateX(calc(var(--_curl) * -9deg)) rotateY(calc(var(--_curl) * var(--_turn)))}
.cwtk[data-side=left] .cwtk-bend>.cwtk-fold{transform-origin:100% 100%}
.cwtk-slice{position:absolute;inset:0;backface-visibility:hidden}
.cwtk-copy{position:absolute;top:0;bottom:0;display:flex}
/* The light is at the top left: the part that rises toward it brightens, the part in the bend falls into shade. */
.cwtk-lit{position:absolute;inset:0;opacity:var(--_curl);background:linear-gradient(to right,rgb(255 255 255 / .02),rgb(255 255 255 / .04) 35%,rgb(255 255 255 / .09) 65%,rgb(255 255 255 / .19)),linear-gradient(to right,rgb(0 0 0 / .26),rgb(0 0 0 / .13) 30%,rgb(0 0 0 / .04) 65%,transparent)}
.cwtk[data-side=left] .cwtk-lit{transform:scaleX(-1)}
.cwtk-sin{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between}
.cwtk-stub .cwtk-l{color:color-mix(in srgb,var(--_stubText) 68%,var(--_stub))}
.cwtk-seat{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:color-mix(in srgb,var(--_stubText) 68%,var(--_stub))}
.cwtk-bar{display:block;opacity:.86;color:color-mix(in srgb,var(--_stubText) 80%,transparent)}
.cwtk-hint{display:flex;align-items:center;gap:6px;opacity:max(0,1 - var(--_pull) * 4);transition:visibility 0s}
.cwtk[data-side=left] .cwtk-hint{flex-direction:row-reverse;justify-content:flex-end}
.cwtk[data-torn] .cwtk-hint{visibility:hidden}
.cwtk-hint svg{flex:none;color:color-mix(in srgb,var(--_stubText) 68%,var(--_stub));transition:transform calc(.35s * var(--cw-time,1)) cubic-bezier(.23,1,.32,1)}
.cwtk[data-side=left] .cwtk-hint svg{transform:scaleX(-1)}
@media (hover:hover) and (pointer:fine){.cwtk:not([data-torn]) .cwtk-stub:hover .cwtk-hint svg{transform:translateX(3px)}.cwtk[data-side=left]:not([data-torn]) .cwtk-stub:hover .cwtk-hint svg{transform:scaleX(-1) translateX(3px)}}
@media (prefers-reduced-motion:reduce){.cwtk[data-tilt] .cwtk-tilt{transform:none}.cwtk-hint svg{transition:none}}
`

// The class prefix every part of the ticket shares.
const k = "cwtk"

export function TearTicket({
  title = "Low Light",
  kicker = "Evenings at the Boathouse",
  tagline = "Slow piano and strings by the water. One night only.",
  details = DETAILS,
  edition = "07",
  number = "No. 014 / 060",
  logo,
  entry = "14",
  admit = "Admit one",
  seat = "Row B · Seat 4",
  hint = "Tear to enter",
  stamp = "Enjoy the show",
  stubSide = "right",
  torn,
  defaultTorn = false,
  onChange,
  afterTear = "keep",
  resetAfter = 0,
  tearDistance = 140,
  tilt = 5,
  foil = "silver",
  holo = true,
  grain = 1,
  sound = true,
  haptics = true,
  maxWidth,
  radius,
  colors,
  darkColors,
  font,
  shadow,
  finish,
  speed,
  theme = "auto",
  className,
  style,
}: TearTicketProps) {
  const root = useRef<HTMLDivElement>(null)
  const [anim] = useState(() => motion(() => root.current))
  const sign = stubSide === "left" ? -1 : 1
  const start = torn ?? defaultTorn
  const [isTorn, setIsTorn] = useState(start)
  const [drag, setDrag] = useState(false)
  // Cut into strips, so it can curl. Only while it moves.
  const [bent, setBent] = useState(false)
  const [tiltOn, setTiltOn] = useState(false)
  const [width, setWidth] = useState(maxWidth ?? 640)
  const tornRef = useRef(start)
  // How far the tear has run, 0 to 1. A partial tear never heals.
  const maxRef = useRef(start ? 1 : 0)
  const gesture = useRef({ on: false, id: -1, sx: 0, sy: 0, p: 0, ticked: 0, caught: true })
  const latest = useRef({ sign, afterTear, sound, haptics, tearDistance, onChange })
  // At speed 0 nothing moves, but it still tears, at once.
  const still = speed === 0

  // Everything scales from the 640px design, so a phone never overflows.
  const scale = clamp(width / 640, 0.6, 1)
  const compact = width < 480
  latest.current = { sign, afterTear, sound, haptics, tearDistance: tearDistance * scale, onChange }

  useEffect(hand, [])
  useEffect(() => {
    anim.o.speed = speed ?? 1
    const mq = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null
    anim.o.reduced = !!mq?.matches
  }, [anim, speed])
  useEffect(() => () => anim.stop(), [anim])

  useIsoLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => {
      const measured = el.offsetWidth
      if (measured) setWidth((prev) => (Math.abs(prev - measured) < 1 ? prev : measured))
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Where the halves come to lie. On a phone there is no room beside the ticket, so the main part gives way too:
  // the gap stays as it is, and the page never gets wider than the screen.
  const apart = (dir: number) => {
    const want = 28 * clamp((root.current?.offsetWidth || 640) / 640, 0.6, 1)
    const box = root.current?.getBoundingClientRect()
    const stub = root.current?.querySelector<HTMLElement>(`.${k}-stub`)
    if (!box || !stub) return { sx: dir * want, mx: 0 }
    const screen = document.documentElement.clientWidth
    const [ahead, behind] = dir > 0 ? [screen - box.right, box.left] : [box.left, screen - box.right]
    // turned by 5 degrees around its lower corner, its top reaches further out
    const corner = stub.offsetHeight * Math.sin((5 * Math.PI) / 180)
    const over = Math.max(0, want + corner + 2 - Math.max(0, ahead))
    const give = Math.min(over, Math.max(0, behind - 2))
    return { sx: dir * (want - over), mx: -dir * give }
  }
  useIsoLayoutEffect(() => {
    if (!tornRef.current || latest.current.afterTear === "drop") return
    const { sx, mx } = apart(latest.current.sign)
    anim.set("sx", sx)
    anim.set("mx", mx)
  }, [width])

  // The starting pose, written straight away so a torn ticket never flashes whole.
  useIsoLayoutEffect(() => {
    const wasTorn = tornRef.current
    const rest = wasTorn ? apart(sign) : { sx: 0, mx: 0 }
    anim.set("sx", rest.sx)
    anim.set("mx", rest.mx)
    anim.set("sy", wasTorn ? 6 : 0)
    anim.set("sr", wasTorn ? sign * 5 : 0)
    anim.set("tear", wasTorn ? 1 : 0)
    anim.set("so", wasTorn && afterTear === "drop" ? 0 : 1)
  }, [])

  const buzz = (ms: number) => {
    if (!latest.current.haptics) return
    try {
      navigator.vibrate?.(ms)
    } catch {
      /* not every browser vibrates */
    }
  }

  const tearOff = (tell: boolean) => {
    if (tornRef.current) return
    const dir = latest.current.sign
    tornRef.current = true
    maxRef.current = 1
    setIsTorn(true)
    setDrag(false)
    anim.to("tear", 1, SNAP)
    anim.to("pull", 0, QUICK)
    if (!still && !anim.o.reduced) {
      setBent(true)
      anim.to("curl", 0, WHIP)
      // torn with a key there was no hand to bend it, so the tear does
      if (anim.get("curl") < 0.2) anim.push("curl", 9)
    }
    if (latest.current.afterTear === "drop") {
      anim.to("mx", 0, SETTLE)
      anim.to("sx", dir * 36, FALL)
      anim.to("sy", 220, FALL)
      anim.to("sr", dir * 24, FALL)
      anim.to("so", 0, { d: 0.8, e: [0.7, 0, 1, 0.6] })
    } else {
      const { sx, mx } = apart(dir)
      anim.to("sx", sx, HEAVY)
      anim.to("mx", mx, HEAVY)
      anim.to("sy", 6, HEAVY)
      anim.to("sr", dir * 5, HEAVY)
    }
    if (latest.current.sound) {
      warm()
      bead({ w: 0.86 })
    }
    buzz(10)
    if (tell) latest.current.onChange?.(true)
  }

  const putBack = (tell: boolean) => {
    if (!tornRef.current) return
    tornRef.current = false
    maxRef.current = 0
    setIsTorn(false)
    anim.to("tear", 0, EASE)
    anim.to("mx", 0, HEAVY)
    anim.to("curl", 0, WHIP)
    if (latest.current.afterTear === "drop") {
      anim.set("sx", 0)
      anim.set("sr", 0)
      anim.set("sy", -10)
      anim.set("so", 0)
      anim.to("sy", 0, HEAVY)
      anim.to("so", 1, { d: 0.5, e: [0, 0, 0.58, 1] })
    } else {
      anim.to("sx", 0, HEAVY)
      anim.to("sy", 0, HEAVY)
      anim.to("sr", 0, HEAVY)
    }
    if (tell) latest.current.onChange?.(false)
  }

  // A ticket you control follows torn.
  useEffect(() => {
    if (torn === undefined || torn === tornRef.current) return
    if (torn) tearOff(false)
    else putBack(false)
  }, [torn])

  // Put the stub back after a while, if asked.
  useEffect(() => {
    if (!isTorn || !resetAfter) return
    const timer = setTimeout(() => putBack(true), Math.max(0.5, resetAfter) * 1000)
    return () => clearTimeout(timer)
  }, [isTorn, resetAfter])

  // Lying flat and still, it goes back to one piece. A half-torn stub keeps the bend it was given.
  useEffect(() => {
    if (!bent || drag || (!isTorn && maxRef.current > 0)) return
    const timer = setTimeout(() => setBent(false), 1300 / Math.max(0.1, speed ?? 1))
    return () => clearTimeout(timer)
  }, [bent, drag, isTorn, speed])

  // The tilt follows a mouse only: touch never tilts, and nothing tilts mid-tear.
  const tiltDegrees = still ? 0 : tilt
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!tiltDegrees || e.pointerType !== "mouse" || gesture.current.on || anim.o.reduced) return
    const box = e.currentTarget.getBoundingClientRect()
    if (!box.width || !box.height) return
    if (!tiltOn) setTiltOn(true)
    anim.to("lx", clamp((e.clientX - box.left) / box.width, 0, 1), HEAVY)
    anim.to("ly", clamp((e.clientY - box.top) / box.height, 0, 1), HEAVY)
  }
  const onLeave = () => {
    anim.to("lx", 0.5, HEAVY)
    anim.to("ly", 0.5, HEAVY)
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (tornRef.current) return
    if (e.pointerType === "mouse" && e.button !== 0) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* capture is best effort */
    }
    if (latest.current.sound) warm()
    // Taken again on its way back, it goes on from where it is.
    const from = clamp(anim.get("pull"), 0, 0.99)
    gesture.current = { on: true, id: e.pointerId, sx: e.clientX - latest.current.sign * from * Math.max(40, latest.current.tearDistance), sy: e.clientY, p: from, ticked: maxRef.current, caught: false }
    anim.set("pull", anim.get("pull"))
    setDrag(true)
    if (!still && !anim.o.reduced) setBent(true)
    // Level the ticket while tearing, so the hand and the paper agree.
    anim.to("lx", 0.5, HEAVY)
    anim.to("ly", 0.5, HEAVY)
  }
  const onDragMove = (e: PointerEvent<HTMLDivElement>) => {
    const grip = gesture.current
    if (!grip.on || e.pointerId !== grip.id) return
    const dir = latest.current.sign
    // Pulling outward tears, and pulling down helps a little, like a real stub.
    const reach = (e.clientX - grip.sx) * dir + Math.max(0, e.clientY - grip.sy) * 0.35
    const p = clamp(reach / Math.max(40, latest.current.tearDistance), 0, 1)
    if (p >= 1) {
      grip.on = false
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
      tearOff(true)
      return
    }
    grip.p = p
    anim.set("pull", p)
    // It bends early, while the perforation still holds it, then follows the hand.
    if (!anim.o.reduced) anim.to("curl", Math.sin((Math.min(1, p * 1.15) * Math.PI) / 2), CURL)
    const sr = dir * Math.max(p * 9, maxRef.current * 1.2)
    const sx = dir * p * 4
    if (!grip.caught) grip.caught = Math.abs(anim.get("sr") - sr) < 0.4 && Math.abs(anim.get("sx") - sx) < 0.4 && Math.abs(anim.get("sy")) < 0.4
    const put = grip.caught ? anim.set : (name: string, v: number) => anim.to(name, v, CATCH)
    put("sr", sr)
    put("sx", sx)
    put("sy", 0)
    put("mx", dir * p * 1.5)
    // The paper stretches over the first 12% of the pull, then the tear starts running down the perforation.
    const tear = Math.max(0, (p - 0.12) / 0.88)
    if (tear > maxRef.current) {
      maxRef.current = tear
      anim.set("tear", tear)
      // Fibres give way in small steps, each with a light tap and a tiny buzz.
      if (tear - grip.ticked > 0.07) {
        grip.ticked = tear
        if (latest.current.sound) bead({ w: 0.12 + 0.3 * tear })
        buzz(4)
      }
    }
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const grip = gesture.current
    if (!grip.on || e.pointerId !== grip.id) return
    grip.on = false
    setDrag(false)
    if (grip.p >= 0.86 && e.type === "pointerup") return tearOff(true)
    // A partial tear stays partial: the stub settles back with a slight droop.
    const dir = latest.current.sign
    anim.to("sr", dir * maxRef.current * 1.2, SETTLE)
    anim.to("sx", 0, SETTLE)
    anim.to("sy", 0, SETTLE)
    anim.to("mx", 0, SETTLE)
    anim.to("pull", 0, SETTLE)
    anim.to("curl", maxRef.current * 0.22, WHIP)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    // a key held down is one press
    if (e.repeat) return
    if (tornRef.current) putBack(true)
    else tearOff(true)
  }

  // Sizes from the design, at this width.
  const hole = 2.5
  const notch = 12
  const spacing = 11
  const showHolo = holo && !compact
  const holoWidth = 18 * scale
  const holoSpace = showHolo ? holoWidth + 24 * scale : 8
  const padY = 28 * scale
  const padX = 32 * scale
  const perfPad = 16 * scale + hole * 2 + holoSpace
  const mainEdge = sign === 1 ? "right" : "left"
  const stubEdge = sign === 1 ? "left" : "right"
  const stubPadX = Math.min(padX, 22 * scale)
  const stubWidth = Math.max(compact ? 132 : 96, 168 * Math.max(scale, 0.7))
  // Without a radius prop the corners follow the shared --cw-radius, else 14px.
  const corner = radius == null ? "var(--cw-radius,14px)" : `${radius}px`
  const roundLeft = `${corner} 0 0 ${corner}`
  const roundRight = `0 ${corner} ${corner} 0`
  const mainRadius = sign === 1 ? roundLeft : roundRight
  const stubRadius = sign === 1 ? roundRight : roundLeft
  // Small text shrinks less than the rest, so it stays readable.
  const labelScale = Math.max(scale, 0.9)
  const bodyScale = Math.max(scale, 0.86)

  const look: Record<string, string | number> = { "--_k": scale, "--_label-scale": labelScale, "--_body-scale": bodyScale, "--_tilt": tiltDegrees, "--_foil": FOILS[foil] ?? FOILS.silver }
  if (maxWidth != null) look["--_max-width"] = `${maxWidth}px`
  for (const [part, v] of Object.entries(colors ?? {})) if (v) look[`--cwl-${part}`] = v
  for (const [part, v] of Object.entries(darkColors ?? {})) if (v) look[`--cwd-${part}`] = v
  if (finish === "flat") Object.assign(look, { "--cw-sheen": 0, "--cw-depth": 0 })
  if (finish === "soft") Object.assign(look, { "--cw-sheen": 0.4, "--cw-depth": 0.45 })
  if (shadow != null) look["--cw-depth"] = shadow
  if (speed != null) look["--cw-time"] = speed > 0 ? 1 / speed : 0
  look["--_grain"] = grain
  if (logo) look["--_logo"] = `url("${logo}")`

  const foiled = (cls: string, children: ReactNode) => (
    <span className={`${k}-foil ${k}-${cls}`}>
      <span>{children}</span>
    </span>
  )

  // Everything on the stub. With a number it's that strip's copy, with the light the bend gives it.
  const stubPiece = (i?: number) => (
    <>
      <div className={`${k}-edge`} style={{ borderRadius: stubRadius, ...perf(stubEdge, notch + 2.5, hole + 0.75, spacing) }} />
      <div className={`${k}-face`} style={{ borderRadius: stubRadius, ...perf(stubEdge, notch, hole, spacing) }}>
        {grain > 0 ? <div className={`${k}-grain`} /> : null}
        <div className={`${k}-occ`} />
        {i === undefined ? null : <div className={`${k}-lit`} />}
      </div>
      {i ? null : <Fibres k={k} side={stubEdge} seed={29} inset={hole * 1.6} notch={notch} />}
      <div
        className={`${k}-sin`}
        style={{ gap: 14 * scale, padding: sign === 1 ? `${padY}px ${stubPadX}px ${padY}px ${stubPadX + hole * 2 + 4}px` : `${padY}px ${stubPadX + hole * 2 + 4}px ${padY}px ${stubPadX}px` }}
      >
        {admit ? <p className={`${k}-l`}>{admit}</p> : null}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 * scale }}>
          {entry ? (
            <div>
              {foiled("entry", entry)}
            </div>
          ) : null}
          {seat ? <p className={`${k}-v ${k}-seat`}>{seat}</p> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Barcode k={k} value={number || title} height={Math.round(22 * Math.max(scale, 0.75))} />
          {hint ? (
            <div className={`${k}-hint`}>
              <p className={`${k}-l`} style={{ whiteSpace: "nowrap" }}>
                {hint}
              </p>
              <svg width={12} height={10} viewBox="0 0 12 10" aria-hidden="true">
                <path d="M1 5h9.5M6.5 1.5 10.5 5l-4 3.5" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          ) : null}
        </div>
      </div>
    </>
  )
  // One strip and, hinged on its far edge, the rest of them.
  const strip = stubWidth / STRIPS
  const near = sign === 1 ? "left" : "right"
  const fold = (i: number): ReactNode => {
    const part = i / (STRIPS - 1)
    const cut = (first: boolean) => (first ? "-24px" : "0px")
    // half a pixel of overlap, so no light shows between two strips
    const inset = sign === 1 ? `-6px ${i === STRIPS - 1 ? "-6px" : "-.6px"} -6px ${cut(i === 0)}` : `-6px ${cut(i === 0)} -6px ${i === STRIPS - 1 ? "-6px" : "-.6px"}`
    const light = { "--_turn": `${-sign * (TURN[0] + (TURN[1] - TURN[0]) * part)}deg` }
    return (
      <div className={`${k}-fold`} style={{ width: strip, [near]: i ? strip : 0, ...light } as CSSProperties}>
        <div className={`${k}-slice`} style={{ clipPath: `inset(${inset})` }}>
          <div className={`${k}-copy`} style={{ width: stubWidth, [near]: -i * strip }}>
            {stubPiece(i)}
          </div>
        </div>
        {i < STRIPS - 1 ? fold(i + 1) : null}
      </div>
    )
  }

  const label = isTorn ? `${stamp || "Torn"}. Press Enter to put the stub back` : `${hint || "Tear"}: ${title}`

  return (
    <div
      ref={root}
      className={[k, className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-side={stubSide}
      data-torn={isTorn || undefined}
      data-drag={drag || undefined}
      data-bent={bent || undefined}
      data-tilt={(tiltOn && tiltDegrees > 0) || undefined}
      style={{ ...look, ...(font ? { fontFamily: font } : null), ...style } as CSSProperties}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <style {...{ href: `${k}-css`, precedence: "medium" }}>
        {CSS}
      </style>
      <div className={`${k}-tilt`}>
        <div className={`${k}-main`}>
          <div className={`${k}-edge`} style={{ borderRadius: mainRadius, ...perf(mainEdge, notch + 2.5, hole + 0.75, spacing) }} />
          <div className={`${k}-face`} style={{ borderRadius: mainRadius, ...perf(mainEdge, notch, hole, spacing) }}>
            {edition ? (
              <div className={`${k}-ed`} aria-hidden="true" style={{ [mainEdge]: hole * 2 + holoSpace + 4 * scale }}>
                {edition}
              </div>
            ) : null}
            {grain > 0 ? <div className={`${k}-grain`} /> : null}
            <div className={`${k}-occ`} />
            {showHolo ? (
              <div className={`${k}-holo`} aria-hidden="true" style={{ width: holoWidth, [mainEdge]: hole * 2 + 12 * scale }}>
                <div className={`${k}-micro`} data-t={Array(16).fill(number || "").join("  ·  ")} />
              </div>
            ) : null}
          </div>
          <Fibres k={k} side={mainEdge} seed={11} inset={hole * 1.6} notch={notch} />
          <div className={`${k}-in`} style={{ padding: sign === 1 ? `${padY}px ${perfPad}px ${padY}px ${padX}px` : `${padY}px ${padX}px ${padY}px ${perfPad}px` }}>
            <div className={`${k}-top`} style={{ gap: 12 * scale }}>
              {logo || kicker ? (
                <div className={`${k}-kick`} style={{ gap: 8 * scale }}>
                  {logo ? (
                    <span className={`${k}-logo`} aria-hidden="true">
                      <img src={logo} alt="" style={{ height: Math.round(16 * labelScale) }} />
                    </span>
                  ) : null}
                  {kicker ? <p className={`${k}-l`}>{kicker}</p> : null}
                </div>
              ) : null}
              {number && !compact ? (
                <p className={`${k}-l`} style={{ whiteSpace: "nowrap" }}>
                  {number}
                </p>
              ) : null}
            </div>
            {title ? (
              <div style={{ marginTop: 14 * scale }}>
                {foiled("title", title)}
              </div>
            ) : null}
            {tagline ? (
              <p className={`${k}-b ${k}-tag`} style={{ marginTop: 10 * scale }}>
                {tagline}
              </p>
            ) : null}
            {details.length ? (
              <div className={`${k}-meta`} style={{ gap: `${12 * scale}px ${28 * scale}px`, paddingTop: 20 * scale }}>
                {details
                  .filter((detail) => detail.value)
                  .map((detail, i) => (
                    <div key={i}>
                      {detail.label ? <p className={`${k}-l`}>{detail.label}</p> : null}
                      <p className={`${k}-v`}>{detail.value}</p>
                    </div>
                  ))}
              </div>
            ) : null}
          </div>
          {stamp ? (
            <div className={`${k}-stamp`} aria-hidden="true" style={{ [mainEdge]: hole * 2 + holoSpace + 10 * scale }}>
              <div style={{ padding: `${7 * scale}px ${13 * scale}px` }}>{stamp}</div>
            </div>
          ) : null}
        </div>

        <div
          className={`${k}-stub`}
          role="button"
          tabIndex={0}
          aria-label={label}
          aria-pressed={isTorn}
          onPointerDown={onDown}
          onPointerMove={onDragMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          style={{ width: stubWidth, borderRadius: stubRadius }}
        >
          <div className={`${k}-flat`}>{stubPiece()}</div>
          {bent ? <div className={`${k}-bend`}>{fold(0)}</div> : null}
        </div>
      </div>
    </div>
  )
}

export default TearTicket
