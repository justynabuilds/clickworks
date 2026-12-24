"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"

// A newsletter signup you post by hand: the address is written on a card, and Send (or dragging the card
// down) posts it through a letterbox slot. The motion is a few hand-rolled springs written straight to the
// card and flap, and the sounds are synthesised, so there are no dependencies or audio files.

export interface MailSlotColors {
  /** The page the plate sits on. */
  page: string
  /** The paper the plate follows. */
  surface: string
  ink: string
  /** The base of the satin rim's lower edge. */
  sunk: string
  /** The Send key's face. */
  key: string
  /** The Send key's label. */
  keyInk: string
  /** The lamp and the field's edge when something's wrong. */
  danger: string
  /** The plate the slot is set into. */
  plate: string
  /** The card you post. */
  card: string
  heading: string
  text: string
  field: string
  fieldText: string
  placeholder: string
  /** The hairline round the plate, the card and the field. */
  edge: string
  /** The flap over the opening. */
  flap: string
  /** The dark inside of the slot. */
  mouth: string
  /** The word on the flap. */
  engraving: string
  /** The lamp once the card is in. */
  lamp: string
  /** The line under the slot. */
  note: string
  focus: string
}

export interface MailSlotMessages {
  /** Under the slot while it sends. */
  posting: string
  /** Before the address, once it's in: "Added you@example.com". */
  added: string
  /** The link that brings a fresh card. */
  again: string
  empty: string
  invalid: string
  /** When onSubmit throws or action answers with an error, unless the error has its own message. */
  failed: string
  /** The big line where the card was. */
  thanksTitle: string
  thanksText: string
}

export interface MailSlotProps {
  /** The small line on the card. Empty hides it. */
  kicker?: string
  heading?: string
  placeholder?: string
  buttonText?: string
  /** The field's name for screen readers. */
  label?: string
  /** The field name the address is posted as. */
  name?: string
  /** A word engraved on the flap. Empty leaves it plain. */
  engraving?: string
  /** The line under the slot before anything happens. */
  note?: string
  messages?: Partial<MailSlotMessages>
  /** Runs with the address. Return a promise to hold the slot until it settles; throw to bounce the card back. */
  onSubmit?: (email: string) => Promise<unknown> | unknown
  /** Or POST the form here (your list's form endpoint). A non-2xx answer bounces the card back. */
  action?: string
  /** Drag the card into the slot to send. Off: Send and Enter only. */
  drag?: boolean
  /** Synthesised paper and flap sounds. Plays after the visitor's first press. */
  sound?: boolean
  /** Small vibrations on phones that have them. */
  haptics?: boolean
  /** The widest it gets, in px. Narrower containers scale it down. */
  width?: number
  /** Corner radius of the plate in px. */
  radius?: number
  colors?: Partial<MailSlotColors>
  darkColors?: Partial<MailSlotColors>
  font?: string
  /** How far the plate, the card and its controls lift off the page: 0 flat on their hairlines, 1 default, 2 higher. */
  shadow?: number
  /** The slot's material: "pearl" (default) a satin rim and a brushed flap with its sheen, "soft" a little of both, "flat" a hairline frame and a plain flap. */
  finish?: "pearl" | "soft" | "flat"
  /** Send is filled with ink. Off: a paper button like the field. */
  fill?: boolean
  /** The shape of the corners: "squircle" (default) or "round". */
  corners?: "squircle" | "round"
  /** Corner radius in px of the address field and the Send key. The card and the slot follow, 2px rounder. */
  controlRadius?: number
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

const MESSAGES: MailSlotMessages = {
  posting: "Posting…",
  added: "Added",
  again: "Send another",
  empty: "Add your email address first.",
  invalid: "That address is missing something. Try name@example.com.",
  failed: "The list didn’t answer. Your address is still on the card, try again.",
  thanksTitle: "It’s in the post.",
  thanksText: "Watch your inbox for one short confirmation email.",
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
// useLayoutEffect warns during server rendering, so fall back to useEffect there.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect
const MIN_WIDTH = 288

// A damped spring, stepped in four substeps so stiff ones stay stable. Returns true once it has settled.
type Spring = { x: number; v: number }
function step(s: Spring, to: number, k: number, c: number, dt: number) {
  const n = 4
  const h = dt / n
  for (let i = 0; i < n; i++) {
    s.v += (-k * (s.x - to) - c * s.v) * h
    s.x += s.v * h
  }
  return Math.abs(s.x - to) < 0.02 && Math.abs(s.v) < 0.02
}

// Sound. The audio context is created on the first press, as browsers require, with one shared buffer of
// white noise that every effect filters into its own sound.
let ac: AudioContext | null = null
let buf: AudioBuffer | null = null
function audio(on: boolean) {
  if (!on || typeof window === "undefined") return null
  try {
    if (!ac) {
      const AC = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ac = new AC()
      buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ac.state === "suspended") void ac.resume().catch(() => {})
    return ac
  } catch {
    return null
  }
}
function noise(a: AudioContext, { dur = 0.05, f = 2000, q = 1, gain = 0.2, attack = 0.002 }) {
  const s = a.createBufferSource()
  s.buffer = buf
  const bp = a.createBiquadFilter()
  bp.type = "bandpass"
  bp.frequency.value = f
  bp.Q.value = q
  const g = a.createGain()
  const t0 = a.currentTime
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  s.connect(bp).connect(g).connect(a.destination)
  s.start(t0, Math.random())
  s.stop(t0 + dur + 0.02)
}
function tone(a: AudioContext, { f = 1200, to = 0, dur = 0.04, gain = 0.04, type = "triangle" as OscillatorType }) {
  const o = a.createOscillator()
  o.type = type
  const g = a.createGain()
  const t0 = a.currentTime
  o.frequency.setValueAtTime(f, t0)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(a.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}
const sfx = {
  touch(on: boolean) {
    const a = audio(on)
    if (!a) return
    noise(a, { dur: 0.04, f: 1500, q: 1.6, gain: 0.07 })
    tone(a, { f: 900, dur: 0.03, gain: 0.015 })
  },
  clack(on: boolean, k: number) {
    const a = audio(on)
    if (!a) return
    const g = clamp(k, 0, 1)
    noise(a, { dur: 0.035, f: 3200, q: 2.2, gain: 0.3 * g })
    tone(a, { f: 1550, dur: 0.05, gain: 0.035 * g })
    tone(a, { f: 180, to: 85, dur: 0.09, gain: 0.13 * g, type: "sine" })
  },
  bounce(on: boolean) {
    const a = audio(on)
    if (!a) return
    tone(a, { f: 150, to: 70, dur: 0.12, gain: 0.14, type: "sine" })
    noise(a, { dur: 0.05, f: 900, q: 1, gain: 0.06 })
  },
  pop(on: boolean) {
    const a = audio(on)
    if (!a) return
    noise(a, { dur: 0.09, f: 1200, q: 0.8, gain: 0.09, attack: 0.01 })
    tone(a, { f: 260, to: 140, dur: 0.1, gain: 0.06, type: "sine" })
  },
}
// Paper friction: one looping noise whose level follows the card's speed through the slot.
function friction() {
  let src: AudioBufferSourceNode | null = null
  let g: GainNode | null = null
  let bp: BiquadFilterNode | null = null
  return {
    set(level: number, on: boolean) {
      if (!ac || !on) {
        if (g && ac) g.gain.setTargetAtTime(0, ac.currentTime, 0.03)
        return
      }
      if (!src && level > 0.002) {
        src = ac.createBufferSource()
        src.buffer = buf
        src.loop = true
        bp = ac.createBiquadFilter()
        bp.type = "bandpass"
        bp.frequency.value = 1800
        bp.Q.value = 0.7
        g = ac.createGain()
        g.gain.value = 0
        src.connect(bp).connect(g).connect(ac.destination)
        src.start()
      }
      if (g && bp) {
        g.gain.setTargetAtTime(Math.min(level, 0.09), ac.currentTime, 0.025)
        bp.frequency.setTargetAtTime(1500 + level * 9000, ac.currentTime, 0.05)
      }
    },
    stop() {
      if (src && g && ac) {
        const s = src
        g.gain.setTargetAtTime(0, ac.currentTime, 0.03)
        setTimeout(() => {
          try {
            s.stop()
          } catch {
            /* already stopped */
          }
        }, 200)
      }
      src = g = bp = null
    },
  }
}
function buzz(on: boolean, p: number | number[]) {
  if (!on) return
  try {
    navigator.vibrate?.(p)
  } catch {
    /* not every browser vibrates */
  }
}

/** POSTs the form to an endpoint; any network failure or non-2xx answer becomes an error. */
async function post(url: string, body: FormData) {
  const res = await fetch(url, { method: "POST", body, headers: { Accept: "application/json" } }).catch(() => null)
  if (!res || !res.ok) throw new Error("")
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

// The ease-out curve every Clickworks work shares; durations scale with the speed prop through --cw-time.
const OUT = "cubic-bezier(.23,1,.32,1)"
const T = (s: number) => `calc(${s}s * var(--cw-time,1))`

// One look with the other form fields: a plate of paper on the page with a hairline and a crisp, light shadow;
// the card is paper too, lifted on its own hairline, with a 40px field and Send as the one ink key. The slot is
// the only material: a thin satin rim, a dark mouth and a brushed flap hinged at its top edge.
// Each part's colour key and the token it follows by default. --cwl-* sets it in light, --cwd-* in dark.
const PARTS =
  "plate:_plate1 card:_paper heading:_cardink text:_cardt2 field:_cardfield fieldText:_cardink placeholder:_cardt3 edge:_hairc flap:_flapbase mouth:_mouthbase engraving:_engr lamp:_amber note:t2 focus:_ink"
const parts = (m: string) =>
  PARTS.split(" ")
    .map((p) => {
      const [k, d] = p.split(":")
      return `--_${k}:var(--cw${m}-${k},var(--${d}))`
    })
    .join(";")
const LIGHT = `
  --_off:#C4C5CB;--_bezel:rgb(0 0 0 / .1);
  --_page:var(--cwl-page,var(--cw-page,#FFFFFF));
  --_surface:var(--cwl-surface,var(--cw-surface,#FFFFFF));
  --_paper:#FFFFFF;
  --_sunk:var(--cwl-sunk,var(--cw-sunk,#E4E5E7));
  --_ink:var(--cwl-ink,var(--cw-ink,#0B0B0B));
  --_key:var(--cwl-key,var(--cw-key,#17171A));
  --_key-ink:var(--cwl-keyInk,var(--cw-key-ink,#FFFFFF));
  --_cardlow:#FBFBFC;
  --_engr:rgb(0 0 0 / .36);
  --_danger:var(--cwl-danger,var(--cw-danger,var(--_ink)));--_wrong:var(--cwl-danger,var(--cw-danger,var(--_cardink)));
  --_shadow:var(--cw-shadow,20 22 30);
  --_hairc:rgb(0 0 0 / .09);
  --_litc:transparent;
  --_plate1:#FAFAFA;
  --_plate2:#F1F1F3;
  --_glow:rgb(255 255 255 / .7);
  --_rim:rgb(255 255 255 / .9);
  --_pe:rgb(var(--_shadow) / .2);
  --_ps:.55;
  --_amber:var(--cw-accent,#17171A);
  --_metal1:#FBFCFD;
  --_metal2:color-mix(in oklab,var(--_sunk),#000 8%);
  --_rimline:rgb(0 0 0 / .07);
  --_flapbase:#F2F2F4;
  --_mouthbase:#85858C;
  --_fb:.05;
  --_fe:.05;
  --_gap:.22;
  --_deep:color-mix(in oklab,var(--_mouth),#000 12%);
  --_low:color-mix(in oklab,var(--_mouth),#FFF 48%);
  --_dimc:rgb(64 68 76 / .5);
  --_fs:.45;
  --_cardedge:rgb(0 0 0 / .07);
  --_plsh:0 0 0 1px rgb(0 0 0 / .05),0 1px 2px rgb(var(--_shadow) / calc(.06 * var(--_k))),0 6px 14px -4px rgb(var(--_shadow) / calc(.08 * var(--_k))),0 22px 44px -14px rgb(var(--_shadow) / calc(.16 * var(--_k)));
  --_hi:.8;
  --_br:.04;
  --_cardfield:#F0F0F2;
  ${parts("l")}`
const DARK = `
  --_off:#3E3E43;--_bezel:rgb(0 0 0 / .28);
  --_page:var(--cwd-page,var(--cw-page,#0B0B0B));
  --_surface:var(--cwd-surface,var(--cw-surface,#1C1C1C));
  --_paper:#FFFFFF;
  --_sunk:var(--cwd-sunk,var(--cw-sunk,#2A2A2C));
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F2F2));
  --_key:var(--cwd-key,var(--cw-key,#17171A));
  --_key-ink:var(--cwd-keyInk,var(--cw-key-ink,#FFFFFF));
  --_cardlow:#EDEDF0;
  --_engr:rgb(0 0 0 / .6);
  --_danger:var(--cwd-danger,var(--cw-danger,var(--_ink)));--_wrong:var(--cwd-danger,var(--cw-danger,var(--_cardink)));
  --_shadow:0 0 0;
  --_hairc:rgb(255 255 255 / .09);
  --_litc:rgb(255 255 255 / .05);
  --_plate1:#1E1E20;
  --_plate2:#1A1A1C;
  --_glow:rgb(255 255 255 / .035);
  --_rim:rgb(255 255 255 / .07);
  --_pe:rgb(0 0 0 / .6);
  --_ps:1;
  --_amber:var(--cw-accent,#FFFFFF);
  --_metal1:#303033;
  --_metal2:#232326;
  --_rimline:rgb(0 0 0 / .6);
  --_flapbase:#38383C;
  --_mouthbase:#030303;
  --_fb:.25;
  --_fe:.4;
  --_gap:.9;
  --_deep:color-mix(in oklab,var(--_mouth),#000 55%);
  --_low:color-mix(in oklab,var(--_mouth),white 12%);
  --_dimc:#000;
  --_cardedge:rgb(0 0 0 / .12);
  --_plsh:0 0 0 1px var(--_pe),0 1px 1px rgb(var(--_shadow) / calc(.3 * var(--_ps) * var(--_k))),0 2px 2px rgb(var(--_shadow) / calc(.28 * var(--_ps) * var(--_k))),0 4px 4px rgb(var(--_shadow) / calc(.24 * var(--_ps) * var(--_k))),0 8px 8px rgb(var(--_shadow) / calc(.2 * var(--_ps) * var(--_k))),0 16px 16px rgb(var(--_shadow) / calc(.16 * var(--_ps) * var(--_k))),0 32px 32px rgb(var(--_shadow) / calc(.12 * var(--_ps) * var(--_k)));
  --_hi:.12;
  --_br:.018;
  --_cardfield:#E6E6EA;
  ${parts("d")}`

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

const CSS = `${guard("cwms")}
.cwms{${LIGHT}}
.cwms[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwms[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwms[data-theme=auto]{${DARK}}
.cwms{
  --t1:color-mix(in oklab,var(--_ink) 74%,var(--_plate));
  --t2:color-mix(in oklab,var(--_ink) 58%,var(--_plate));
  --t3:color-mix(in oklab,var(--_ink) 36%,var(--_plate));
  --_k:var(--cw-depth,1);
  --_sheen:var(--cw-sheen,1);
  --_pr:var(--_radius,var(--cw-radius,22px));
  --_rc:var(--cw-control-radius,8px);
  --_r2:calc(var(--_rc) + 2px);
  --_lift:0 1px 2px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 4px 12px -2px rgb(var(--_shadow) / calc(.05 * var(--_k)));
  --_cardink:#17171A;
  --_cardt2:rgb(23 23 26 / .58);
  --_cardt3:rgb(23 23 26 / .42);
  --_ffe:rgb(0 0 0 / .06);
  position:relative;box-sizing:border-box;width:100%;max-width:var(--_w,440px);color:var(--_ink);text-align:start;font-family:inherit;font-size:14px;line-height:1.45;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
.cwms *{box-sizing:border-box}
.cwms p{margin:0;max-width:none}
:where(.cwms) button{appearance:none;font:inherit;border:0;margin:0;-webkit-tap-highlight-color:transparent}
/* from 400px down to 320 the sides close up, so a whole address still fits beside Send */
.cwms-plate{display:grid;grid-template-columns:minmax(0,1fr);padding:28px clamp(10px,calc(10px + (100% - 320px) * .225),28px) 8px;border-radius:var(--_pr);
  background:radial-gradient(120% 55% at 50% 0%,var(--_glow),transparent 70%),linear-gradient(var(--_plate),color-mix(in oklab,var(--_plate),var(--_plate2)));
  box-shadow:inset 0 1px 0 var(--_rim),var(--_plsh)}
/* the card lives in a window that ends at the slot's top edge, so it disappears into the slot */
.cwms-clip{position:relative;overflow:hidden;padding:28px 16px 0;margin:-28px -16px 0;perspective:700px}
.cwms-card{position:relative;overflow:hidden;margin:0 clamp(8px,calc(8px + (100% - 300px) * .3182),22px);padding:clamp(16px,calc(16px + (100% - 300px) * .0909),20px) clamp(12px,calc(12px + (100% - 300px) * .1819),20px) clamp(14px,calc(14px + (100% - 300px) * .0909),18px);border-radius:var(--_r2);transform-origin:50% 100%;will-change:transform;user-select:none;-webkit-user-select:none;
  background:linear-gradient(180deg,var(--_card),color-mix(in oklab,var(--_card),var(--_cardlow) 85%));
  box-shadow:inset 0 1px 0 rgb(255 255 255 / .9),0 0 0 1px var(--_cardedge),0 1px 1px rgb(0 0 0 / calc(.1 * var(--_k))),0 -1px 12px -6px rgb(0 0 0 / calc(.12 * var(--_k))),0 8px 14px -10px rgb(0 0 0 / calc(.25 * var(--_k)))}
.cwms-card[data-drag]{cursor:grab;touch-action:pan-y}
.cwms[data-grab] .cwms-card{cursor:grabbing}
/* the part already in the slot goes into shadow */
.cwms-shade{position:absolute;left:0;right:0;top:0;height:26px;pointer-events:none;opacity:0;background:linear-gradient(rgb(0 0 0 / 0),rgb(0 0 0 / .32))}
.cwms .cwms-kick{font-size:13px;line-height:18px;color:var(--_text)}
.cwms .cwms-h{margin:4px 0 16px;font-size:18px;font-weight:400;line-height:24px;letter-spacing:-.01em;color:var(--_heading);text-wrap:balance;overflow-wrap:anywhere}
.cwms-form{margin:0}
.cwms-row{display:flex;align-items:center;gap:clamp(4px,calc(4px + (100% - 250px) * .2),8px);padding:4px;border-radius:calc(var(--_rc) + 4px);cursor:auto;background:var(--_field);
  box-shadow:inset 0 1px 2px rgb(0 0 0 / .16),inset 0 0 0 1px var(--_ffe),0 1px 0 rgb(255 255 255 / .9);transition:box-shadow ${T(0.24)} cubic-bezier(.25,.46,.45,.94)}
@media (hover:hover) and (pointer:fine){.cwms-row:hover{--_ffe:rgb(0 0 0 / .12)}}
.cwms-row:focus-within{--_ffe:rgb(23 23 26 / .3)}
.cwms-row:has([aria-invalid=true]){--_ffe:color-mix(in oklab,var(--_wrong) 80%,transparent)}
/* the field: paper on its hairline; pointing darkens the hairline a touch, typing in it darkens it more */
.cwms-in{flex:1;display:block;min-width:0;width:0;height:38px;margin:0;padding:0 clamp(5px,calc(5px + (100% - 250px) * .15),8px);appearance:none;border:0;border-radius:var(--_rc);outline:none;
  font:inherit;font-size:14px;line-height:20px;color:var(--_fieldText);background-color:transparent;caret-color:var(--_fieldText);user-select:text;-webkit-user-select:text;
  box-shadow:none}
.cwms-in::placeholder{color:var(--_placeholder);opacity:1}
.cwms-in:-webkit-autofill{-webkit-text-fill-color:var(--_fieldText);box-shadow:inset 0 0 0 60px var(--_field)}
/* Send: the one ink key; it gives a little under the press */
.cwms .cwms-key{position:relative;flex:none;display:grid;place-items:center;height:38px;padding:0 clamp(10px,calc(10px + (100% - 250px) * .3),16px);border-radius:var(--_rc);
  font-size:14px;font-weight:500;line-height:1;letter-spacing:-.005em;color:var(--_key-ink);cursor:pointer;white-space:nowrap;
  background:linear-gradient(color-mix(in oklab,var(--_key),#FFF 7%),color-mix(in oklab,var(--_key),#000 8%));
  box-shadow:inset 0 1px 0 rgb(255 255 255 / .14),0 0 0 1px rgb(0 0 0 / .7),0 1px 1px rgb(0 0 0 / .3),0 2px 3px rgb(0 0 0 / .25);outline:2px solid transparent;outline-offset:2px;
  transition:filter ${T(0.32)} cubic-bezier(.25,.46,.45,.94),box-shadow ${T(0.32)} cubic-bezier(.25,.46,.45,.94),scale ${T(0.16)} ${OUT},outline-color ${T(0.12)} ease}
@media (hover:hover) and (pointer:fine){.cwms .cwms-key:hover{filter:brightness(1.18);transition-duration:${T(0.14)},${T(0.14)},${T(0.16)},${T(0.12)}}}
.cwms .cwms-key:active{scale:.97}
.cwms[data-fill=paper] .cwms-key{--_ffe:var(--_edge);color:var(--_ink);background:var(--_field);box-shadow:inset 0 1px 0 var(--_litc),0 0 0 1px var(--_ffe),var(--_lift)}
@media (hover:hover) and (pointer:fine){.cwms[data-fill=paper] .cwms-key:hover{--_ffe:color-mix(in oklab,var(--_ink) 17%,transparent);filter:none}}
.cwms .cwms-key:focus-visible{outline-color:var(--_cardink)}
:root[data-cw-hand] .cwms :is(.cwms-key,.cwms-again):focus-visible{outline-color:transparent}
.cwms-thanks{position:absolute;inset:28px 16px 0;display:grid;place-content:center;gap:6px;padding:0 24px;text-align:center;pointer-events:none;opacity:0;transform:translateY(6px);
  transition:opacity ${T(0.3)} ${OUT},transform ${T(0.3)} ${OUT}}
.cwms[data-thanks] .cwms-thanks{opacity:1;transform:none;transition-delay:${T(0.15)}}
.cwms .cwms-tt{font-size:20px;font-weight:500;line-height:26px;letter-spacing:-.015em;color:var(--_ink);text-wrap:balance}
.cwms .cwms-tx{max-width:260px;margin-inline:auto;font-size:14px;line-height:20px;color:var(--t1);text-wrap:balance}
/* the slot: a long narrow opening in a thin satin rim, and a brushed flap hinged at its top edge */
.cwms-slot{position:relative;height:54px;margin:0 2px}
.cwms-frame{position:absolute;inset:-5px 0 0;padding:5px;border-radius:var(--_r2);
  background:linear-gradient(180deg,color-mix(in oklab,var(--_metal1) calc(var(--_sheen) * 100%),var(--_plate)),color-mix(in oklab,var(--_metal2) calc(var(--_sheen) * 100%),var(--_plate)));
  box-shadow:inset 0 1px 0 rgb(255 255 255 / calc(var(--_hi) * var(--_sheen))),inset 0 -1px 0 rgb(0 0 0 / calc(.06 * var(--_sheen))),0 0 0 1px var(--_rimline),0 1px 1px rgb(var(--_shadow) / calc(.3 * var(--_ps) * var(--_fs,1) * var(--_k))),0 3px 4px rgb(var(--_shadow) / calc(.22 * var(--_ps) * var(--_fs,1) * var(--_k))),0 8px 12px rgb(var(--_shadow) / calc(.16 * var(--_ps) * var(--_fs,1) * var(--_k)))}
.cwms-mouth{position:relative;height:100%;border-radius:calc(var(--_r2) - 3px);overflow:hidden;perspective:260px;background:var(--_mouth);box-shadow:inset 0 3px 8px rgb(0 0 0 / var(--_gap)),inset 0 0 0 1px rgb(0 0 0 / calc(var(--_gap) * .6))}
/* the inside of the slot: black at the top, a little light falling in at the bottom */
.cwms-inside{position:absolute;inset:0;background:linear-gradient(var(--_deep) 0 30%,var(--_low) 100%)}
/* the flap hangs a hair inside the opening, so a thin dark gap shows round it. Its face is brushed along its
   length and curves a little: lit under the hinge, a touch darker towards the lip it's pushed by. Its edges are
   shaded dark, never light, so its corners stay clean as it swings. */
.cwms-flap{position:absolute;inset:0 .5px .5px;display:grid;place-items:center;border-radius:calc(var(--_r2) - 4px);transform-origin:50% 0;will-change:transform;
  background:
    linear-gradient(180deg,rgb(0 0 0 / calc(.12 * var(--_sheen))),transparent 3px),
    linear-gradient(0deg,transparent 4px,rgb(0 0 0 / calc(.07 * var(--_sheen))) 4px 5px,rgb(255 255 255 / calc(var(--_hi) * .5 * var(--_sheen))) 5px 6px,transparent 6px),
    repeating-linear-gradient(90deg,rgb(255 255 255 / calc(.03 * var(--_sheen))) 0 1px,transparent 1px 3px),
    linear-gradient(180deg,color-mix(in oklab,var(--_flap),#FFF calc(28% * var(--_sheen))),color-mix(in oklab,var(--_flap),#FFF calc(12% * var(--_sheen))) 35%,var(--_flap) 70%,color-mix(in oklab,var(--_flap),#000 calc(8% * var(--_sheen))));
  box-shadow:inset 0 1px 0 rgb(255 255 255 / calc(var(--_hi) * var(--_sheen))),inset 0 -1px 0 rgb(0 0 0 / var(--_fb)),inset 0 0 0 .5px rgb(0 0 0 / var(--_fe))}
.cwms-eng{font-size:12px;font-weight:500;letter-spacing:.1em;color:var(--_engraving);text-shadow:0 1px 0 var(--_rim);white-space:nowrap}
.cwms-spec,.cwms-dim{position:absolute;inset:0;border-radius:inherit;opacity:0}
.cwms-spec{background:linear-gradient(90deg,rgb(255 255 255 / 0) 8%,rgb(255 255 255 / calc(.34 * var(--_sheen))) 50%,rgb(255 255 255 / 0) 92%)}
.cwms-dim{background:var(--_dimc)}
/* flat: the rim is a hairline on the plate and the flap a plain soft grey; the thin dark gap round it stays */
.cwms[data-finish=flat] .cwms-frame{background:var(--_plate);box-shadow:inset 0 0 0 1px var(--_edge)}
.cwms[data-finish=flat] .cwms-flap{background:color-mix(in oklab,var(--_flap) 55%,var(--_plate));box-shadow:none}
.cwms[data-finish=flat] .cwms-eng{text-shadow:none}
.cwms[data-finish=flat] .cwms-spec{display:none}
/* under the slot: a lamp that says what's happening, and the line that says it in words */
.cwms-foot{display:flex;align-items:center;gap:12px;min-height:44px;margin-top:2px;padding:0 4px}
.cwms-lamp{flex:none;width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 40% 35%,rgb(255 255 255 / .25),rgb(0 0 0 / .35) 70%),var(--_off);
  box-shadow:0 0 0 2px var(--_bezel),0 1px 0 2px rgb(255 255 255 / .06);
  transition:background-color ${T(0.3)} ${OUT},box-shadow ${T(0.3)} ${OUT}}
.cwms-lamp[data-lamp=on]{background-color:var(--_lamp);box-shadow:0 0 0 2px var(--_bezel),0 0 10px 1px color-mix(in oklab,var(--_lamp) 65%,transparent)}
/* something's wrong: the lamp gives its place to a mark, so it never rests on a colour */
.cwms-lamp[data-lamp=bad]{position:relative;background:none;box-shadow:none}
.cwms-lamp[data-lamp=bad]::after{content:"";position:absolute;inset:-3px;background:var(--_danger);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath fill-rule='evenodd' d='M7 0a7 7 0 1 0 0 14A7 7 0 0 0 7 0ZM6.25 3.25h1.5V7.9h-1.5ZM6.1 9.2h1.8V11H6.1Z'/%3E%3C/svg%3E") center/100% no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath fill-rule='evenodd' d='M7 0a7 7 0 1 0 0 14A7 7 0 0 0 7 0ZM6.25 3.25h1.5V7.9h-1.5ZM6.1 9.2h1.8V11H6.1Z'/%3E%3C/svg%3E") center/100% no-repeat}
.cwms-lamp[data-lamp=wait]{animation:cwms-pulse calc(1.1s * var(--cw-time,1)) ease-in-out infinite}
@keyframes cwms-pulse{50%{background-color:var(--_lamp);box-shadow:0 0 0 2px var(--_bezel),0 0 10px 1px color-mix(in oklab,var(--_lamp) 65%,transparent)}}
.cwms .cwms-note{min-width:0;font-size:13px;line-height:18px;color:var(--_note);overflow-wrap:anywhere;text-wrap:pretty;transition:opacity ${T(0.15)} ${OUT}}
.cwms .cwms-note[data-kind=added]{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cwms .cwms-note:is([data-kind=empty],[data-kind=invalid],[data-kind=failed]){font-weight:500;color:var(--_danger)}
.cwms-note[data-out]{opacity:0;transition-duration:${T(0.1)}}
.cwms-again{position:relative;flex:none;margin:0 0 0 auto;padding:0;background:none;cursor:pointer;white-space:nowrap;font-size:13px;font-weight:500;line-height:18px;color:var(--_ink);
  text-decoration:none;border-radius:2px;
  background:linear-gradient(currentColor 0 0) no-repeat 100% 100% / 0 1px;
  outline:2px solid transparent;outline-offset:2px;transition:background-size ${T(0.36)} ${OUT},outline-color ${T(0.12)} ease,scale ${T(0.16)} ${OUT};animation:cwms-rise ${T(0.3)} ${OUT} both}
@media (hover:hover) and (pointer:fine){.cwms-again:hover{background-position:0 100%;background-size:100% 1px}}
.cwms-again:active{scale:.97}
.cwms-again[data-gone]{opacity:0;pointer-events:none;animation:none;transition:opacity ${T(0.15)} ${OUT}}
.cwms-again:focus-visible{outline-color:var(--_focus)}
@keyframes cwms-rise{from{opacity:0;transform:translateY(3px)}}
.cwms-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.cwms:not([data-live]) *{transition:none!important;animation:none!important}
.cwms[data-corners=squircle] :is(.cwms-plate,.cwms-card,.cwms-row,.cwms-key,.cwms-frame,.cwms-mouth,.cwms-flap){corner-shape:squircle}
@media (pointer:coarse){.cwms-in,.cwms .cwms-key{height:44px}.cwms-in{font-size:16px}.cwms-again::after{content:"";position:absolute;inset:-13px -8px}}
@media (forced-colors:active){.cwms-plate,.cwms-card,.cwms-in,.cwms .cwms-key{border:1px solid CanvasText}}
@media (prefers-reduced-motion:reduce){.cwms-lamp[data-lamp=wait]{animation:none;background:var(--_lamp)}.cwms-thanks{transform:none}.cwms :is(.cwms-key,.cwms-again):active{scale:1}.cwms-again{animation:none}}
`

type Kind = "idle" | "posting" | "empty" | "invalid" | "failed" | "added"

const k = "cwms"

export function MailSlot({
  kicker = "Letters from the shop",
  heading = "One letter a month, with the best book we read.",
  placeholder = "you@example.com",
  buttonText = "Send",
  label = "Email address",
  name = "email",
  engraving = "Letters",
  note = "Twelve letters a year. Leave any time.",
  messages,
  onSubmit,
  action,
  drag = true,
  sound = true,
  haptics = true,
  width,
  radius,
  controlRadius,
  colors,
  darkColors,
  font,
  shadow,
  finish = "pearl",
  fill = true,
  corners = "squircle",
  speed,
  theme = "auto",
  className,
  style,
}: MailSlotProps) {
  const m = { ...MESSAGES, ...messages }
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "")
  const root = useRef<HTMLDivElement>(null)
  const scaler = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const key = useRef<HTMLButtonElement>(null)
  const flap = useRef<HTMLDivElement>(null)
  const spec = useRef<HTMLElement>(null)
  const dim = useRef<HTMLElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const again = useRef<HTMLButtonElement>(null)
  const [live, setLive] = useState(false)
  const [fit, setFit] = useState<{ s: number; h: number } | null>(null)
  const [status, setStatus] = useState<{ kind: Kind; email?: string; text?: string }>({ kind: "idle" })
  const [shown, setShown] = useState(status)
  const [fading, setFading] = useState(false)
  const [thanks, setThanks] = useState(false)
  const [showAgain, setShowAgain] = useState<boolean | "gone">(false)
  const [bad, setBad] = useState(false)
  const [grab, setGrab] = useState(false)
  const engine = useRef<{ submit: () => void; again: () => void } | null>(null)
  const latest = useRef({ onSubmit, action, drag, sound, haptics, speed })
  latest.current = { onSubmit, action, drag, sound, haptics, speed }

  useEffect(hand, [])
  useEffect(() => setLive(true), [])

  // The status line cross-fades: the old line out, swap, the new one in.
  useEffect(() => {
    if (status.kind === shown.kind && status.email === shown.email && status.text === shown.text) return
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || speed === 0
    if (still) return setShown(status)
    setFading(true)
    const t = setTimeout(() => {
      setShown(status)
      setFading(false)
    }, 180 / Math.max(0.25, speed ?? 1))
    return () => clearTimeout(t)
  }, [status])

  // Narrower than 288px, it keeps its layout and scales down as a whole.
  useIsoLayoutEffect(() => {
    const o = root.current
    const i = scaler.current
    if (!o || !i || typeof ResizeObserver === "undefined") return
    const measure = () => {
      const w = o.clientWidth
      const s = w > 0 && w < MIN_WIDTH ? w / MIN_WIDTH : 1
      const next = s < 1 ? { s, h: i.offsetHeight * s } : null
      setFit((p) => (!p && !next ? p : p && next && Math.abs(p.s - next.s) < 0.001 && Math.abs(p.h - next.h) < 0.5 ? p : next))
    }
    const ro = new ResizeObserver(measure)
    ro.observe(o)
    ro.observe(i)
    measure()
    return () => ro.disconnect()
  }, [])

  // The engine: springs for the card (y, x, tilt) and the flap, written straight to the elements each frame.
  useEffect(() => {
    const cardEl = card.current
    const field = input.current
    const flapEl = flap.current
    const shineEl = spec.current!
    const dimEl = dim.current!
    const shadeEl = shade.current!
    if (!cardEl || !field || !flapEl) return
    const opts = () => latest.current
    const mq = matchMedia("(prefers-reduced-motion: reduce)")
    const still = () => mq.matches || opts().speed === 0
    const rate = () => Math.max(0.25, opts().speed || 1)
    const y: Spring = { x: 0, v: 0 } // the card's travel down into the slot
    const x: Spring = { x: 0, v: 0 } // its sideways shake
    const rz: Spring = { x: 0, v: 0 } // its tilt
    const fl: Spring = { x: 0, v: 0 } // the flap's angle
    // y's target, stiffness and damping; drive() changes them for each move
    let ty = 0
    let yk = 220
    let yc = 26
    // where a hand has pulled it sideways, and tilted it
    let tx = 0
    let tr = 0
    let H = cardEl.offsetHeight
    let dragging = false
    let busy = false
    let raf = 0
    let last = 0
    let touched = false
    let viaKeys = false
    let postedAt = 0
    let alive = true
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(
        () => {
          timers.delete(t)
          if (alive) fn()
        },
        still() ? Math.min(ms, 50) : ms / rate(),
      )
      timers.add(t)
    }
    const rustle = friction()
    const ro = new ResizeObserver(() => (H = cardEl.offsetHeight))
    ro.observe(cardEl)

    const render = () => {
      const prog = clamp(y.x / H, 0, 1)
      cardEl.style.transform = `translate3d(${x.x.toFixed(2)}px,${y.x.toFixed(2)}px,0) rotate(${rz.x.toFixed(3)}deg) rotateX(${(-11 * prog).toFixed(2)}deg)`
      shadeEl.style.transform = `translate3d(0,${(H - y.x - 26).toFixed(2)}px,0)`
      shadeEl.style.opacity = String(clamp(y.x / 8, 0, 1))
      const a = Math.max(0, fl.x)
      flapEl.style.transform = `rotateX(${(-a).toFixed(2)}deg)`
      shineEl.style.opacity = (Math.sin((a * Math.PI) / 90) * 0.85).toFixed(3)
      dimEl.style.opacity = ((a / 90) * 0.7).toFixed(3)
    }
    const tick = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.032) * rate()
      last = t
      let rest = true
      if (!dragging) rest = step(y, ty, yk, yc, dt) && rest
      rest = step(x, tx, dragging ? 900 : 260, dragging ? 60 : 30, dt) && rest
      rest = step(rz, tr, dragging ? 900 : 260, dragging ? 60 : 30, dt) && rest
      // The flap is pushed by the card's edge, rides on its face, and snaps shut once the top edge is through.
      const inSlot = y.x > 0 && y.x < H + 4
      rest = step(fl, inSlot ? Math.min(72, y.x * 3.2) : 0, inSlot ? 900 : 1700, inSlot ? 40 : 15, dt) && rest
      if (fl.x < 0) {
        const hit = -fl.v
        fl.x = 0
        fl.v = hit * 0.32
        if (hit > 60) {
          sfx.clack(opts().sound, clamp(hit / 900, 0.25, 1))
          if (hit > 300) buzz(opts().haptics, 12)
        }
      }
      if (inSlot && !touched) {
        touched = true
        sfx.touch(opts().sound)
      }
      if (!inSlot && y.x <= 0) touched = false
      rustle.set(inSlot ? (Math.abs(y.v) / 1800) * 0.09 : 0, opts().sound)
      render()
      if (rest && !dragging) {
        raf = 0
        rustle.stop()
      } else raf = requestAnimationFrame(tick)
    }
    const kick = () => {
      if (still()) {
        y.x = ty
        x.x = rz.x = fl.x = 0
        render()
        return
      }
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    const drive = (to: number, kk: number, cc: number) => {
      ty = to
      yk = kk
      yc = cc
      kick()
    }
    const refocus = () => {
      if (viaKeys) field.focus({ preventScroll: true })
    }
    const bounce = (kind: "empty" | "invalid") => {
      setBad(true)
      setStatus({ kind })
      drive(0, 320, 13)
      if (y.x > 6) sfx.pop(opts().sound)
      else sfx.bounce(opts().sound)
      if (!still()) {
        x.v = -900
        rz.v = -40
        kick()
      }
      buzz(opts().haptics, [10, 40, 10])
      refocus()
    }
    const finish = (ok: boolean, text?: string) => {
      // Let the card finish going in before the answer shows.
      later(
        () => {
          if (ok) {
            setStatus({ kind: "added", email: field.value.trim() })
            setThanks(true)
            setShowAgain(true)
            if (viaKeys) later(() => again.current?.focus({ preventScroll: true }), 500)
          } else {
            setStatus({ kind: "failed", text })
            field.readOnly = false
            busy = false
            drive(0, 300, 14)
            sfx.pop(opts().sound)
            buzz(opts().haptics, [8, 30, 8])
            later(refocus, 700)
          }
        },
        Math.max(0, 1300 / rate() - (performance.now() - postedAt)) * rate(),
      )
    }
    const submit = async () => {
      if (busy) return
      audio(opts().sound)
      const value = field.value.trim()
      if (!value || !field.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return bounce(value ? "invalid" : "empty")
      busy = true
      setBad(false)
      setShowAgain(false)
      field.readOnly = true
      if (!viaKeys) field.blur()
      setStatus({ kind: "posting" })
      drive(H + 44, 46, 13.5)
      postedAt = performance.now()
      const { onSubmit: send, action: url } = opts()
      try {
        if (send) await send(value)
        if (url && field.form) await post(url, new FormData(field.form))
        if (!send && !url) await new Promise((r) => setTimeout(r, 900))
        finish(true)
      } catch (err) {
        finish(false, err instanceof Error && err.message ? err.message : undefined)
      }
    }
    const fresh = () => {
      setShowAgain("gone")
      later(() => setShowAgain((now) => now === "gone" ? false : now), 180)
      busy = false
      setThanks(false)
      field.value = ""
      field.readOnly = false
      setStatus({ kind: "idle" })
      drive(0, 120, 20)
      later(() => !busy && field.focus({ preventScroll: true }), 700)
    }
    engine.current = { submit, again: fresh }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") viaKeys = true
    }
    // Typing again clears the problem: the field's edge, the mark and the words go back to the note.
    const onInput = () => {
      setBad(false)
      setStatus((prev) => (prev.kind === "empty" || prev.kind === "invalid" || prev.kind === "failed" ? { kind: "idle" } : prev))
    }
    field.addEventListener("input", onInput)
    root.current?.addEventListener("keydown", onKeyDown, true)

    // Drag to post.
    let grip: { sx: number; sy: number; y0: number; ly: number; lt: number; vy: number; ours: boolean } | null = null
    const onDown = (e: PointerEvent) => {
      viaKeys = false
      if (!opts().drag || busy || e.button > 0) return
      if ((e.target as HTMLElement).closest("input, button, a")) return
      audio(opts().sound)
      // taken wherever it is, also on its way back
      grip = { sx: e.clientX, sy: e.clientY, y0: y.x < 0 ? y.x / 0.22 : y.x / 0.92, ly: y.x, lt: performance.now(), vy: 0, ours: y.x > 2 }
      dragging = true
      try {
        cardEl.setPointerCapture(e.pointerId)
      } catch {
        /* capture is best effort */
      }
      setGrab(true)
      y.v = 0
      kick()
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging || !grip) return
      const s = cardEl.getBoundingClientRect().width / cardEl.offsetWidth || 1 // any scale the page puts on it
      const dx = (e.clientX - grip.sx) / s
      const dy = (e.clientY - grip.sy) / s
      const raw = grip.y0 + dy
      const ny = raw < 0 ? raw * 0.22 : raw * 0.92
      const now = performance.now()
      const dt = Math.max(1, now - grip.lt)
      grip.vy = grip.vy * 0.6 + ((ny - grip.ly) / dt) * 1000 * 0.4
      grip.ly = ny
      grip.lt = now
      y.x = ny
      y.v = grip.vy
      tx = clamp(dx * 0.12, -6, 6)
      tr = clamp(dx * 0.025, -2.5, 2.5)
      if (still()) render()
    }
    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      setGrab(false)
      // held still before letting go, it has no speed left
      if (grip && performance.now() - grip.lt > 80) grip.vy = y.v = 0
      const fast = !!grip && grip.vy > 650
      grip = null
      tx = tr = 0
      const at = y.x
      drive(0, 320, 18) // springs back unless the post goes through
      if (e.type === "pointerup" && (at > H * 0.38 || (fast && at > 12))) void submit()
    }
    // A finger going down takes the card; going up, it scrolls the page as it would anywhere else.
    const onTouch = (e: TouchEvent) => {
      if (!grip) return
      if (!grip.ours) {
        const dx = Math.abs(e.touches[0].clientX - grip.sx)
        const dy = e.touches[0].clientY - grip.sy
        if (dy <= 0 && -dy >= dx) return
        grip.ours = true
      }
      if (e.cancelable) e.preventDefault()
    }
    cardEl.addEventListener("pointerdown", onDown)
    cardEl.addEventListener("pointermove", onMove)
    cardEl.addEventListener("pointerup", onUp)
    cardEl.addEventListener("pointercancel", onUp)
    cardEl.addEventListener("touchmove", onTouch, { passive: false })
    render()

    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      rustle.stop()
      ro.disconnect()
      timers.forEach((t) => clearTimeout(t))
      field.removeEventListener("input", onInput)
      root.current?.removeEventListener("keydown", onKeyDown, true)
      cardEl.removeEventListener("pointerdown", onDown)
      cardEl.removeEventListener("pointermove", onMove)
      cardEl.removeEventListener("pointerup", onUp)
      cardEl.removeEventListener("pointercancel", onUp)
      cardEl.removeEventListener("touchmove", onTouch)
      engine.current = null
    }
  }, [])

  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    void engine.current?.submit()
  }

  const line = (() => {
    switch (shown.kind) {
      case "posting":
        return m.posting
      case "empty":
        return m.empty
      case "invalid":
        return m.invalid
      case "failed":
        return shown.text || m.failed
      case "added":
        return `${m.added} ${shown.email || ""}`.trim()
      default:
        return note
    }
  })()
  const lamp = shown.kind === "posting" ? "wait" : shown.kind === "added" ? "on" : shown.kind === "idle" ? "off" : "bad"

  const look: Record<string, string | number> = {}
  if (width != null) look["--_w"] = `${width}px`
  if (radius != null) look["--_radius"] = `${radius}px`
  if (controlRadius != null) look["--cw-control-radius"] = `${controlRadius}px`
  if (finish === "flat") Object.assign(look, { "--cw-sheen": 0, "--cw-depth": 0 })
  if (finish === "soft") Object.assign(look, { "--cw-sheen": 0.4, "--cw-depth": 0.5 })
  for (const [part, v] of Object.entries(colors ?? {})) if (v) look[`--cwl-${part}`] = v
  for (const [part, v] of Object.entries(darkColors ?? {})) if (v) look[`--cwd-${part}`] = v
  if (shadow != null) look["--cw-depth"] = shadow
  if (speed != null) look["--cw-time"] = speed > 0 ? 1 / speed : 0
  if (font) look.fontFamily = font

  return (
    <div
      ref={root}
      className={[k, className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-live={live || undefined}
      data-thanks={thanks || undefined}
      data-bad={bad || undefined}
      data-grab={grab || undefined}
      data-finish={finish === "flat" ? "flat" : undefined}
      data-fill={fill ? undefined : "paper"}
      data-corners={corners === "round" ? undefined : "squircle"}
      style={{ ...look, ...style, ...(fit ? { height: fit.h } : null) } as CSSProperties}
    >
      {/* The styles ship with the markup, so a server-rendered page never shows one unstyled frame.
          React 19 lifts this into the head once; React 18 and Preact keep it inline. */}
      <style href="cwms-css" precedence="medium">
        {CSS}
      </style>
      <div ref={scaler} style={fit ? { position: "absolute", left: 0, top: 0, width: MIN_WIDTH, transform: `scale(${fit.s})`, transformOrigin: "0 0" } : undefined}>
        <div className={`${k}-plate`}>
          <div className={`${k}-clip`}>
            <div className={`${k}-thanks`} aria-hidden="true">
              <p className={`${k}-tt`}>{m.thanksTitle}</p>
              <p className={`${k}-tx`}>{m.thanksText}</p>
            </div>
            <div ref={card} className={`${k}-card`} data-drag={drag || undefined}>
              {kicker ? <p className={`${k}-kick`}>{kicker}</p> : null}
              {heading ? (
                <p className={`${k}-h`} id={`${id}-h`}>
                  {heading}
                </p>
              ) : null}
              <form className={`${k}-form`} action={action} method="post" noValidate onSubmit={onFormSubmit} aria-labelledby={heading ? `${id}-h` : undefined}>
                <div className={`${k}-row`}>
                  <input
                    ref={input}
                    className={`${k}-in`}
                    type="email"
                    name={name}
                    required
                    autoComplete="email"
                    inputMode="email"
                    spellCheck={false}
                    placeholder={placeholder}
                    aria-label={label}
                    aria-invalid={bad || undefined}
                    aria-describedby={`${id}-s`}
                  />
                  <button ref={key} className={`${k}-key`} type="submit">
                    {buttonText}
                  </button>
                </div>
              </form>
              <div ref={shade} className={`${k}-shade`} />
            </div>
          </div>
          <div className={`${k}-slot`} aria-hidden="true">
            <div className={`${k}-frame`}>
              <div className={`${k}-mouth`}>
                <div className={`${k}-inside`} />
                <div ref={flap} className={`${k}-flap`}>
                  {engraving ? <span className={`${k}-eng`}>{engraving}</span> : null}
                  <i ref={spec} className={`${k}-spec`} />
                  <i ref={dim} className={`${k}-dim`} />
                </div>
              </div>
            </div>
          </div>
          <div className={`${k}-foot`}>
            <span className={`${k}-lamp`} data-lamp={lamp} aria-hidden="true" />
            <span id={`${id}-s`} className={`${k}-note`} role="status" data-kind={shown.kind} data-out={fading || undefined}>
              {line}
            </span>
            {showAgain ? (
              <button ref={again} type="button" className={`${k}-again`} data-gone={showAgain === "gone" || undefined} onClick={() => engine.current?.again()}>
                {m.again}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

export default MailSlot
