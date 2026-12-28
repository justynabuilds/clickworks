"use client"

import { useEffect, useRef, useState, type AnchorHTMLAttributes, type CSSProperties, type MouseEvent } from "react"

// A text link whose letters squash on hover: from the letter under the pointer a ripple runs out both ways,
// each letter pressing onto the font's measured baseline and springing back, while a band of light runs through
// them and leaves the hover colour behind it. The link's name is its label,
// so screen readers read the words, not the letters.

export interface SquashLinkColors {
  ink: string
  surface: string
  /** The link at rest. */
  text: string
  /** The link under the pointer or the keyboard. */
  hover: string
  /** The light that glides through the letters. */
  shine: string
  /** The keyboard focus ring. */
  focus: string
}

export interface SquashLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "onClick" | "style" | "color"> {
  /** The label. Plain text: each letter is drawn on its own. */
  children?: string
  /** The label when there are no children, handy for the HTML element. */
  label?: string
  href?: string
  /** Treat it as a link to another site: a new tab, safely. Default: any absolute URL to another host. */
  external?: boolean
  /** Read out after the label of a link that opens a new tab. */
  newTabLabel?: string
  /** Where the ripple starts: the letter under the pointer, or the first letter. */
  from?: "pointer" | "start"
  /** How far the letters press down: 0 none, 1 flat. */
  depth?: number
  /** The time in ms between one letter and the next. */
  stagger?: number
  /** How much the letters spring back past their height: 0 none, 1 a lot. */
  bounce?: number
  /** Light that runs through the letters as you point at them, and leaves the hover colour behind it. */
  shine?: boolean
  /** 12, 16 or 20px text, your own size in px (e.g. 24), or the size of the text around it. */
  size?: "sm" | "md" | "lg" | "inherit" | number
  /** Font weight. Default: the page's own. */
  weight?: number
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<SquashLinkColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<SquashLinkColors>
  /** Font family. Default: the page's font. */
  font?: string
  /** Corner radius in px of the focus halo. Default: follows the controls' corners, else 12 on squircle corners, 8 on round ones. */
  controlRadius?: number
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

// Durations scale with the speed prop through --cw-time.
const T = (s: string) => `calc(${s} * var(--cw-time,1))`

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

type Tune = { depth: number; stagger: number; bounce: number; speed: number; shine: boolean }

// the light reaches this far ahead of the letter that is going down, in em, and trails off behind it for this long, in ms:
// about as long as a letter needs to stand up again
const LEAD = 0.5
const TRAIL = 260

// Each letter is a damped spring stepped by the frame's real duration, so it moves the same at 60 or 120 Hz,
// and one animation frame loop runs only while letters move.
function ripple(link: HTMLAnchorElement) {
  const tune: Tune = { depth: 0.94, stagger: 32, bounce: 0.38, speed: 1, shine: true }
  let letters: HTMLElement[] = []
  let scaleY = new Float64Array(0)
  let velocity = new Float64Array(0)
  let due = new Float64Array(0)
  // the light: where each letter starts along the whole label in px, and when it comes in
  let lefts = new Float64Array(0)
  let long = 0
  let em = 16
  let lit = -1
  // the letter it starts from
  let heart = 0
  let raf = 0
  let last = 0
  let dead = false
  const still = () => tune.speed <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches

  // The letters, and the font's baseline inside a letter's box, for the squash to sit on.
  function measure() {
    letters = [...link.querySelectorAll<HTMLElement>("[data-cwsq-c]")]
    if (scaleY.length !== letters.length) {
      scaleY = new Float64Array(letters.length).fill(1)
      velocity = new Float64Array(letters.length)
      due = new Float64Array(letters.length).fill(-1)
    }
    em = parseFloat(getComputedStyle(link).fontSize) || 16
    lefts = new Float64Array(letters.length)
    long = 0
    letters.forEach((letter, i) => {
      lefts[i] = long
      long += letter.offsetWidth + (letter.parentElement !== letters[i + 1]?.parentElement && letters[i + 1] ? em * 0.25 : 0)
    })
    const baseline = link.querySelector<HTMLElement>("[data-cwsq-b]")
    if (baseline && letters[0]) {
      const y = baseline.getBoundingClientRect().top - letters[letters.length - 1].getBoundingClientRect().top
      const h = letters[letters.length - 1].offsetHeight
      if (h > 0 && y > 0 && y <= h) link.style.setProperty("--_origin", `${((y / h) * 100).toFixed(2)}%`)
    }
  }

  function frame(t: number) {
    raf = 0
    if (dead) return
    const dt = Math.max(0, Math.min(1 / 30, (t - last) / 1000))
    last = Math.max(last, t)
    const omega = 2 * Math.PI * 2.1 * tune.speed
    const damping = Math.min(0.98, Math.max(0.2, 1 - tune.bounce))
    // The push that presses an undisturbed letter down to 1 - depth, then lets it spring back.
    const kick = tune.depth * omega * Math.exp((damping / Math.sqrt(1 - damping * damping)) * Math.atan(Math.sqrt(1 - damping * damping) / damping))
    let busy = false
    for (let i = 0; i < letters.length; i++) {
      if (due[i] >= 0) {
        if (t >= due[i]) {
          velocity[i] = Math.min(velocity[i], 0) - kick
          due[i] = -1
        }
        busy = true
      }
      velocity[i] += (omega * omega * (1 - scaleY[i]) - 2 * damping * omega * velocity[i]) * dt
      scaleY[i] += velocity[i] * dt
      if (scaleY[i] < 0.04) {
        scaleY[i] = 0.04
        if (velocity[i] < 0) velocity[i] = 0
      }
      if (Math.abs(scaleY[i] - 1) > 0.002 || Math.abs(velocity[i]) > 0.02) busy = true
      else {
        scaleY[i] = 1
        velocity[i] = 0
      }
      // A pressed letter widens a touch, like something soft.
      letters[i].style.transform = scaleY[i] === 1 ? "" : `scale(${(1 + (1 - scaleY[i]) * 0.1).toFixed(4)},${scaleY[i].toFixed(4)})`
    }
    if (lit >= 0 && shine(t)) busy = true
    if (busy) raf = requestAnimationFrame(frame)
  }
  // The light rides the ripple: it leaves the same letter at the same moment, runs out both ways at the same pace, and is
  // over each letter as it goes down. Behind it the letters have the hover colour, ahead of it still their own.
  function shine(t: number) {
    const n = letters.length
    const step = tune.stagger / Math.max(tune.speed, 0.01)
    const pace = long / Math.max(1, n * Math.max(step, 4))
    const trail = Math.max(1.4 * em, (pace * TRAIL) / Math.max(tune.speed, 0.01))
    const steps = (t - lit) / Math.max(step, 4)
    // where its front is, each way: at the next letter's near edge just when that letter starts to go down
    const edge = (k: number) => (k < n ? lefts[k] : long + (k - n) * (long / n))
    const k = Math.floor(steps)
    const right = edge(heart + k) + (edge(heart + k + 1) - edge(heart + k)) * (steps - k)
    const back = (m: number) => (m >= 0 ? (m < n ? lefts[m] : long) : m * (long / n))
    const left = steps < 1 ? Infinity : back(heart - k + 1) + (back(heart - k) - back(heart - k + 1)) * (steps - k)
    let busy = false
    letters.forEach((letter, i) => {
      const w = letter.offsetWidth
      const at = i >= heart ? right - lefts[i] : lefts[i] + w - left
      const ahead = at <= -LEAD * em
      const on = !ahead && at < w + trail
      if (ahead || on) busy = true
      letter.toggleAttribute("data-ahead", ahead)
      if (on) letter.style.setProperty("--_at", `${at.toFixed(1)}px`)
      else letter.style.removeProperty("--_at")
      letter.toggleAttribute("data-back", i < heart)
    })
    link.style.setProperty("--_trail", `${trail.toFixed(1)}px`)
    link.toggleAttribute("data-lit", busy)
    if (!busy) lit = -1
    return busy
  }
  const run = () => {
    if (raf || dead) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  // From one letter, out both ways.
  function play(at: number) {
    if (still()) return
    measure()
    const now = performance.now()
    if (tune.shine && lit < 0) {
      lit = now
      heart = at
      // in place before the next frame is drawn, so the hover colour never shows first
      shine(now)
    }
    const step = tune.stagger / Math.max(tune.speed, 0.01)
    for (let i = 0; i < letters.length; i++) due[i] = now + Math.abs(i - at) * step
    run()
  }
  const nearest = (x: number, y: number) => {
    let best = 0
    let bestDist = Infinity
    letters.forEach((letter, i) => {
      const rect = letter.getBoundingClientRect()
      const dx = x - (rect.left + rect.width / 2)
      const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0
      const d = dx * dx + dy * dy * 16
      if (d < bestDist) {
        bestDist = d
        best = i
      }
    })
    return best
  }

  const ro = new ResizeObserver(measure)
  ro.observe(link)
  document.fonts?.ready.then(() => !dead && measure())
  measure()

  return {
    configure(next: Partial<Tune>) {
      Object.assign(tune, next)
    },
    enter(e: PointerEvent, start: boolean) {
      if (e.pointerType === "touch") return
      measure()
      play(start ? 0 : nearest(e.clientX, e.clientY))
    },
    focus() {
      play(0)
    },
    reset() {
      measure()
      scaleY.fill(1)
      velocity.fill(0)
      due.fill(-1)
      lit = -1
      link.removeAttribute("data-lit")
      letters.forEach((letter) => {
        letter.style.transform = ""
        letter.style.removeProperty("--_at")
        letter.removeAttribute("data-ahead")
      })
    },
    destroy() {
      dead = true
      cancelAnimationFrame(raf)
      ro.disconnect()
    },
  }
}

// Each part takes its own colour for the theme if one is set, else the shared token.
const PARTS = (t: string) => `
  --_text:var(--${t}-text,color-mix(in oklab,var(--_ink) 74%,var(--_surface)));
  --_hover:var(--${t}-hover,var(--cw-accent,var(--_ink)));
  --_shine:var(--${t}-shine,${t === "cwd" ? "#FFFFFF" : "color-mix(in oklab,var(--_hover) 20%,var(--_surface))"});
  --_edge:color-mix(in oklab,var(--_hover) ${t === "cwd" ? 34 : 52}%,var(--_surface));
  --_focus:var(--${t}-focus,var(--_ink));`
const DARK = `
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F2F2));
  --_surface:var(--cwd-page,var(--cwd-surface,var(--cw-page,#0B0B0B)));
  ${PARTS("cwd")}`

const CSS = `
/* A text link: plain type, no box. At rest it is 74% ink, the house's resting text; pointed at, full ink. Of the
   house materials it takes only the soft focus halo, on a squircle a little wider than the words, so nothing moves. */
.cwsq{
  --_ink:var(--cwl-ink,var(--cw-ink,#0B0B0B));
  --_surface:var(--cwl-page,var(--cwl-surface,var(--cw-page,#FFFFFF)));
  ${PARTS("cwl")}}
.cwsq[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwsq[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwsq[data-theme=auto]{${DARK}}
.cwsq{--_font-size:16px;position:relative;display:inline;padding:2px 6px;margin:-2px -6px;font:inherit;font-size:var(--_font-size);line-height:inherit;letter-spacing:-.005em;
  color:var(--_text);text-decoration:none;cursor:pointer;border-radius:var(--cw-control-radius,8px);-webkit-box-decoration-break:clone;box-decoration-break:clone;-webkit-tap-highlight-color:transparent;-webkit-font-smoothing:antialiased;
  outline:0;box-shadow:0 0 0 0 transparent,0 0 0 0 transparent;transition:color ${T(".32s")} cubic-bezier(.25,.46,.45,.94),opacity ${T(".12s")} ease,box-shadow ${T(".12s")} ease}
@supports (corner-shape:squircle){.cwsq{border-radius:var(--cw-control-radius,12px);corner-shape:squircle}}
a.cwsq{background:none;text-decoration:none}
.cwsq[data-size=sm]{--_font-size:12px}
.cwsq[data-size=lg]{--_font-size:20px}
.cwsq[data-size=inherit]{--_font-size:inherit;letter-spacing:inherit}
a.cwsq,a.cwsq:hover,a.cwsq:visited{color:var(--_text);text-decoration:none}
a.cwsq[data-on],a.cwsq:focus-visible{color:var(--_hover);transition-duration:${T(".14s")},${T(".12s")},${T(".12s")}}
/* the light brings the hover colour with it, so nothing fades under it */
a.cwsq[data-lit]:is([data-on],:focus-visible){transition-duration:0s}
.cwsq-c[data-ahead]{color:var(--_text)}
a.cwsq:active{opacity:.64}
.cwsq:focus-visible{box-shadow:0 0 0 1px color-mix(in oklab,var(--_focus) 42%,transparent),0 0 0 4px color-mix(in oklab,var(--_focus) 9%,transparent)}
:root[data-cw-hand] .cwsq:focus-visible{box-shadow:0 0 0 0 transparent,0 0 0 0 transparent}
.cwsq-w{white-space:nowrap}
.cwsq-c{position:relative;display:inline-block;transform-origin:50% var(--_origin,78%);will-change:transform}
/* the light: while the slanted band crosses a letter, the letter is drawn again filled with it, and the plain one under
   it is clear, so no dark rim shows round the lit part */
.cwsq-c[style*="--_at"]{color:transparent}
.cwsq-c[style*="--_at"]::after{content:attr(data-cwsq-c);position:absolute;inset:0;color:transparent;pointer-events:none;-webkit-background-clip:text;background-clip:text;
  background-image:linear-gradient(var(--_slant,105deg),var(--_hover) calc(var(--_at) - var(--_trail)),var(--_edge) calc(var(--_at) - var(--_trail) * .5),var(--_shine) calc(var(--_at) - .55em),var(--_shine) calc(var(--_at) - .1em),var(--_text) calc(var(--_at) + .5em))}
.cwsq-c[data-back]{--_slant:255deg}
.cwsq-b{display:inline-block;width:0;height:0}
@media (pointer:coarse){.cwsq{padding-block:6px}}
@media (prefers-reduced-motion:reduce){.cwsq{transition:none}}
@media (forced-colors:active){.cwsq-c[style]{color:LinkText}.cwsq-c::after{display:none}.cwsq:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
`

function lookStyle(p: Pick<SquashLinkProps, "colors" | "darkColors" | "font" | "controlRadius" | "weight" | "speed" | "size">, style?: CSSProperties) {
  const s: Record<string, string | number> = {}
  for (const [part, v] of Object.entries(p.colors ?? {})) if (v) s[`--cwl-${part}`] = v
  for (const [part, v] of Object.entries(p.darkColors ?? {})) if (v) s[`--cwd-${part}`] = v
  if (p.font) s.fontFamily = p.font
  if (p.controlRadius != null) s["--cw-control-radius"] = `${p.controlRadius}px`
  if (typeof p.size === "number") s["--_font-size"] = `${p.size}px`
  if (p.weight != null) s.fontWeight = p.weight
  if (p.speed != null) s["--cw-time"] = p.speed > 0 ? 1 / p.speed : 0
  return { ...s, ...style } as CSSProperties
}

const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:)?\/\//i

// The label as words of letters. Spaces stay real spaces, so the link wraps between words.
function Letters({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, w) =>
        /^\s+$/.test(part) || !part ? (
          part
        ) : (
          <span key={w} className="cwsq-w">
            {[...part].map((ch, i) => (
              <span key={i} className="cwsq-c" data-cwsq-c={ch}>
                {ch}
              </span>
            ))}
          </span>
        ),
      )}
      <span className="cwsq-b" data-cwsq-b="" aria-hidden="true" />
    </>
  )
}

export function SquashLink({
  children,
  label = "Order a book",
  href = "#",
  external,
  newTabLabel = "(opens in a new tab)",
  from = "pointer",
  depth = 0.94,
  stagger = 32,
  bounce = 0.38,
  shine = true,
  size = "md",
  weight,
  colors,
  darkColors,
  font,
  controlRadius,
  speed = 1,
  onClick,
  target,
  rel,
  theme = "auto",
  className,
  style,
  ...rest
}: SquashLinkProps) {
  const text = String(children ?? label)
  // An absolute link is taken as another site's until, once mounted, one to this same site is put right.
  const absolute = ABSOLUTE.test(href)
  const [sameHost, setSameHost] = useState(false)
  useEffect(() => {
    if (!absolute) return
    try {
      setSameHost(new URL(href, location.href).host === location.host)
    } catch {
      setSameHost(false)
    }
  }, [href, absolute])
  const away = external ?? (target === "_blank" || (absolute && !sameHost))
  const linkTarget = target ?? (away ? "_blank" : undefined)
  const rels = new Set((rel ?? "").split(/\s+/).filter(Boolean))
  if (linkTarget === "_blank") ["noopener", "noreferrer"].forEach((r) => rels.add(r))

  const ref = useRef<HTMLAnchorElement>(null)
  const squash = useRef<ReturnType<typeof ripple> | null>(null)
  const watch = useRef<((e: PointerEvent) => void) | null>(null)
  useEffect(hand, [])
  useEffect(() => {
    if (!ref.current) return
    const instance = ripple(ref.current)
    squash.current = instance
    return () => {
      instance.destroy()
      squash.current = null
    }
  }, [])
  useEffect(() => {
    squash.current?.configure({ depth, stagger, bounce, speed, shine })
  }, [depth, stagger, bounce, speed, shine])
  useEffect(() => {
    squash.current?.reset()
  }, [text])

  // Pointing lights the link. It ends on pointerleave, or on any move that lands outside the link,
  // so a pointer that never sends a leave (a drawn demo cursor) still lets it go.
  const leave = () => {
    const link = ref.current
    if (watch.current) document.removeEventListener("pointermove", watch.current)
    watch.current = null
    if (link) delete link.dataset.on
  }
  useEffect(() => leave, [])
  const enter = (e: PointerEvent) => {
    const link = ref.current
    if (!link || "on" in link.dataset) return
    link.dataset.on = ""
    squash.current?.enter(e, from === "start")
    watch.current = (move: PointerEvent) => {
      const r = link.getBoundingClientRect()
      if (move.clientX < r.left - 1 || move.clientX > r.right + 1 || move.clientY < r.top - 1 || move.clientY > r.bottom + 1) leave()
    }
    document.addEventListener("pointermove", watch.current)
  }

  return (
    <a
      {...rest}
      ref={ref}
      href={href}
      target={linkTarget}
      rel={rels.size ? [...rels].join(" ") : undefined}
      className={["cwsq", className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-size={typeof size === "number" ? "px" : size}
      aria-label={linkTarget === "_blank" ? `${text} ${newTabLabel}` : text}
      style={lookStyle({ colors, darkColors, font, controlRadius, weight, speed, size }, style)}
      onPointerEnter={(e) => enter(e.nativeEvent)}
      onPointerLeave={leave}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && squash.current?.focus()}
      onClick={onClick}
    >
      <style {...{ href: "cwsq-css", precedence: "medium" }}>
        {CSS}
      </style>
      <Letters text={text} />
    </a>
  )
}

export default SquashLink
