"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { Ball, clamp, crinkle, ear, mix, scaleOf, smoothed, tap, tickPaper, tip, warm } from "../core/crumple"

// A cookie notice on a sheet of paper. It never blocks the page, and no is as easy as yes: two buttons, one size.
// Whichever is pressed, the note is squeezed into a ball with its own words on it, drops and rolls off the page. The
// choice is kept in localStorage with a version, so changing the version asks everyone again; readConsent() reads it
// back so a site can hold its scripts until then, and openConsent() rolls the ball back in and opens it.

export interface ConsentCategory {
  id: string
  label: string
  description?: string
  /** Always on and can't be switched off, like the cookies the site needs to work. */
  required?: boolean
}

export type Consent = Record<string, boolean>

/** Every colour the note paints. Any CSS colour; a part left out follows its base token. */
export interface CookieNoteColors {
  /** The sheet of paper. The ball it's squeezed into takes this colour too. */
  paper: string
  ink: string
  /** The button you press, and a ticked box. */
  key: string
  /** Text on a pressed button, and the tick. */
  keyInk: string
  title: string
  text: string
  /** Both buttons' face. */
  button: string
  buttonText: string
  /** Category names. */
  label: string
  /** The line under a category's name. */
  description: string
  /** The Always on note. */
  alwaysOn: string
  /** The outline of an empty box. */
  box: string
  /** The small links at the foot of the note. */
  link: string
  /** The underside of the paper, seen on the turned-up corner and inside the ball. */
  back: string
  /** The hairline round the paper, when edge is on. */
  edge: string
  /** The keyboard focus ring. */
  focus: string
}

export interface CookieNoteLabels {
  accept?: string
  reject?: string
  /** Opens the categories. */
  settings?: string
  /** The same link while they are open. */
  hide?: string
  save?: string
  policy?: string
  alwaysOn?: string
  /** The note's name for screen readers. */
  region?: string
  /** The categories' group name for screen readers. */
  categories?: string
  /** The small link that brings the note back. */
  again?: string
}

export interface CookieNoteProps {
  /** A short line at the top. Leave it empty to hide it. */
  title?: ReactNode
  text?: ReactNode
  /** The policy link at the foot of the note. Empty leaves it out. */
  policyUrl?: string
  categories?: ConsentCategory[]
  labels?: CookieNoteLabels
  position?: "inline" | "bottom-left" | "bottom-right" | "bottom"
  /** The widest the note gets, in px. Default 400. It never gets wider than its place allows. */
  width?: number
  /** Space in px between the note and the screen's edges, when fixed. */
  offset?: number
  /** Stacking order when fixed. The crumpling paper plays one step above it. */
  zIndex?: number
  /** Let people choose by category. */
  showSettings?: boolean
  /** Leaves one small link where the note stood, and pressing it brings the note back. Default: on for a note inline in the page, off for a fixed one. */
  keepLink?: boolean
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<CookieNoteColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<CookieNoteColors>
  /** The paper's corner radius in px. Default 30 on smooth corners, 20 on round ones; 0 cuts it square. */
  radius?: number
  /** Corner radius in px of the buttons; the boxes follow it up to 7. Default 16 on smooth corners, 12 on round ones. */
  controlRadius?: number
  /** Space in px between the paper's edge and its words. */
  padding?: number
  /** Font family. Default: the page's font. */
  font?: string
  /** How far the paper lifts off the page: 0 flat, 1 default, 2 higher. */
  shadow?: number
  /** A hairline round the paper, for a page as white as the note. */
  edge?: boolean
  /** How it leaves: "crumple" into a ball that rolls off the page, "rise" back the way it came, or "fade". */
  motion?: "crumple" | "rise" | "fade"
  /** Taps as the note is squeezed, one as it lands, and one for each box. Hover stays silent. */
  sound?: boolean
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  /** Where the choice is kept in localStorage. */
  storageKey?: string
  /** Change it to ask everyone again, e.g. after adding a new kind of cookie. */
  version?: string | number
  /** Show the note even when a choice is stored, e.g. for previews. It is there from the first frame. */
  defaultOpen?: boolean
  /** Start with the categories open. */
  defaultSettings?: boolean
  /** Ease in when the note first shows on a page. Off: it simply appears. */
  entrance?: boolean
  /** The choice, by category id, the moment someone answers. */
  onChange?: (consent: Consent) => void
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

const CATEGORIES: ConsentCategory[] = [
  { id: "necessary", label: "Necessary", description: "Keeps sign‑in and your basket working.", required: true },
  { id: "analytics", label: "Analytics", description: "Counts visits so we can see what helps." },
  { id: "marketing", label: "Marketing", description: "Measures our ads and keeps them relevant." },
]

const KEY = "cw-consent"
const OPEN = "cw-consent-open"

// One strong ease-out for everything that enters, leaves or answers a press; plain ease for colour.
const OUT = "cubic-bezier(.23,1,.32,1)"
// The drawer curve, for heights.
const GLIDE = "cubic-bezier(.32,.72,0,1)"
// Colour under the pointer: it answers quickly and lets go slowly, so nothing blinks as the pointer passes over.
const HOVER = "cubic-bezier(.25,.46,.45,.94)"
// Arriving: off at once, then a long soft landing.
const LAND = "cubic-bezier(.16,1,.3,1)"
// Durations scale with the speed prop through --cw-time.
const T = (s: number) => `calc(${s}s * var(--cw-time,1))`

// Focus rings are for keyboard users. Any press hides them page-wide until a real key comes in, so a click
// followed by a lone modifier (a screenshot shortcut) doesn't light one up.
const MOD = /^(Shift|Meta|Control|Alt|AltGraph|CapsLock|Fn|FnLock|Hyper|Super|OS)$/
const hand = () => {
  const g = globalThis as { cwHand?: boolean }
  if (g.cwHand || typeof document === "undefined") return
  g.cwHand = true
  const html = document.documentElement
  addEventListener("pointerdown", (e) => e.isTrusted && html.setAttribute("data-cw-hand", ""), true)
  addEventListener("keydown", (e) => e.isTrusted && !e.metaKey && !e.ctrlKey && !MOD.test(e.key) && html.removeAttribute("data-cw-hand"), true)
}

// Each part's colour key and what it follows by default. --cwl-* sets it in light, --cwd-* in dark.
const PARTS = "title:_ink text:t1 button:t2 buttonText:_ink label:_ink description:t1 alwaysOn:t1 link:t1 box:t3 back:t4 edge:_hairc focus:t5"
const parts = (m: string) =>
  PARTS.split(" ")
    .map((p) => {
      const [k, d] = p.split(":")
      return `--_${k}:var(--cw${m}-${k},var(--${d}))`
    })
    .join(";")

const DARK = `
  --_paper:var(--cwd-paper,var(--cw-surface,#262628));
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F2F2));
  --_key:var(--cwd-key,var(--cw-key,var(--_ink)));
  --_keyInk:var(--cwd-keyInk,var(--cw-key-ink,var(--_paper)));
  --_shadow:0 0 0;--_kk:2.2;--_lit:rgb(255 255 255 / .06);--_n:1;
  --_hairc:color-mix(in srgb,var(--_ink) 7%,transparent);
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

const CSS = `${guard("cwcc")}
.cwcc{
  --_paper:var(--cwl-paper,var(--cw-surface,#FFFFFF));
  --_ink:var(--cwl-ink,var(--cw-ink,#0B0B0B));
  --_key:var(--cwl-key,var(--cw-key,var(--_ink)));
  --_keyInk:var(--cwl-keyInk,var(--cw-key-ink,var(--_paper)));
  --_shadow:var(--cw-shadow,16 18 40);--_kk:1;--_lit:transparent;--_n:0;
  --_hairc:rgb(16 18 40 / .08);
  ${parts("l")}
}
.cwcc[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwcc[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwcc[data-theme=auto]{${DARK}}
.cwcc{
  --t1:color-mix(in oklab,var(--_ink) 66%,var(--_paper));
  --t2:var(--cw-sunk,color-mix(in oklab,var(--_ink) 6%,var(--_paper)));
  --t3:color-mix(in oklab,var(--_ink) 46%,var(--_paper));
  --t4:color-mix(in oklab,var(--_ink) calc(13% + 5% * var(--_n)),var(--_paper));
  --t5:color-mix(in oklab,var(--cw-accent,var(--_ink)) 50%,transparent);
  --_k:calc(var(--cw-depth,1) * var(--_kk));
  --_off:var(--_offset,24px);
  --_r:var(--_rr,var(--cw-radius,20px));--_c:var(--_rc,var(--cw-control-radius,12px));--_tick:min(calc(var(--_c) * .6),7px);
  box-sizing:border-box;position:relative;width:100%;min-width:0;max-width:var(--_width,400px);container-type:inline-size;contain-intrinsic-inline-size:min(var(--_width,400px),100vw - 32px);
  color:var(--_ink);text-align:start;font-family:inherit;font-size:16px;line-height:24px;-webkit-font-smoothing:antialiased}
@supports (corner-shape:squircle){.cwcc{--_r:var(--_rr,var(--cw-radius,30px));--_c:var(--_rc,var(--cw-control-radius,16px))}.cwcc :is(.cwcc-shade,.cwcc-card,.cwcc-btn){corner-shape:squircle}}
.cwcc *{box-sizing:border-box;min-width:0}
.cwcc:not([data-live]) *,.cwcc[data-instant] *,.cwcc[data-still] *{transition-duration:0s!important;transition-delay:0s!important}
.cwcc:not([data-position=inline]){position:fixed;z-index:var(--_z-index,1000);bottom:max(var(--_off),env(safe-area-inset-bottom));width:min(var(--_width,400px),calc(100% - 2 * var(--_off)))}
@media (max-width:480px){.cwcc{--_off:var(--_offset,16px)}}
.cwcc[data-position=bottom-left]{left:max(var(--_off),env(safe-area-inset-left))}
.cwcc[data-position=bottom-right]{right:max(var(--_off),env(safe-area-inset-right))}
.cwcc[data-position=bottom]{left:0;right:0;margin-inline:auto}

/* it rises from its own edge as it comes and sinks back the same way; with fade it only fades. While the ball is out, the
   note waits hidden in its place and lets every press through to the page */
.cwcc-lay{position:relative;transform-origin:50% 100%;transition:opacity ${T(0.3)} ${HOVER},translate ${T(0.62)} ${LAND},scale ${T(0.62)} ${LAND}}
.cwcc[data-phase=enter] .cwcc-lay{opacity:0;translate:0 48px;scale:.96}
.cwcc[data-phase=leave] .cwcc-lay{opacity:0;translate:0 40px;scale:.97;transition:opacity ${T(0.24)} ${HOVER} ${T(0.06)},translate ${T(0.32)} ${GLIDE},scale ${T(0.32)} ${GLIDE}}
.cwcc[data-motion=fade] .cwcc-lay{translate:none!important;scale:none!important;transition:opacity ${T(0.42)} ${HOVER}}
.cwcc[data-motion=fade][data-phase=leave] .cwcc-lay{transition:opacity ${T(0.32)} ${HOVER}}
.cwcc:is([data-away],[data-phase=gone],[data-phase=hidden]){pointer-events:none}
.cwcc:is([data-away],[data-phase=gone]):not([data-still]) .cwcc-lay{visibility:hidden}

.cwcc-shade{position:absolute;inset:0;pointer-events:none;border-radius:var(--_r);
  box-shadow:inset 0 1px 0 var(--_lit),0 0 0 1px var(--_line,transparent),0 1px 2px -1px rgb(var(--_shadow) / calc(.12 * var(--_k))),0 14px 32px -16px rgb(var(--_shadow) / calc(.22 * var(--_k)))}
.cwcc[data-edge] .cwcc-shade{--_line:var(--_edge)}
.cwcc-card{--_s:var(--_p,24px);position:relative;padding:var(--_s);border-radius:var(--_r);background:var(--_paper);outline:none}
.cwcc:not([data-position=inline]) .cwcc-card{max-height:calc(100dvh - 2 * var(--_off));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
/* the corner of the sheet turns up as the pointer comes near the answers */
.cwcc-ear{position:absolute;right:0;bottom:0;width:64px;height:64px;overflow:visible;fill:var(--_back);pointer-events:none}

.cwcc .cwcc-title{margin:0;max-width:none;font-size:24px;line-height:32px;font-weight:500;letter-spacing:-.025em;color:var(--_title);text-wrap:balance;overflow-wrap:anywhere}
.cwcc .cwcc-text{margin:0;max-width:none;color:var(--_text);text-wrap:balance;overflow-wrap:anywhere}
.cwcc .cwcc-title+.cwcc-text{margin-top:4px}

/* the categories open under the words: their height is on a spring, set from the script */
.cwcc-panel{overflow:hidden;overflow:clip;overflow-clip-margin:4px;height:0}
.cwcc[data-open]:not([data-live]) .cwcc-panel{height:auto}
.cwcc-list{display:grid;gap:16px;padding-top:calc(var(--_s) - 4px);opacity:0;transition:opacity ${T(0.12)} ease}
.cwcc[data-open] .cwcc-list{opacity:1;transition:opacity ${T(0.24)} ease ${T(0.08)}}
.cwcc-row{position:relative;display:grid;grid-template-columns:24px 1fr;gap:0 12px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cwcc-row[data-required]{cursor:default}
.cwcc-row::before{content:"";position:absolute;inset:-8px 0}
.cwcc-label{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 12px;font-weight:500;color:var(--_label);overflow-wrap:anywhere}
.cwcc-on{font-size:14px;font-weight:400;color:var(--_alwaysOn)}
.cwcc-desc{grid-column:2;font-size:14px;line-height:20px;color:var(--_description);text-wrap:pretty;overflow-wrap:anywhere}
.cwcc-box{position:relative;width:24px;height:24px}
.cwcc .cwcc-box input{appearance:none;display:block;width:24px;height:24px;margin:0;border:0;border-radius:var(--_tick);background:transparent;box-shadow:inset 0 0 0 1.5px var(--_box);cursor:inherit;
  outline:2px solid transparent;outline-offset:2px;transition:background-color ${T(0.16)} ${HOVER},box-shadow ${T(0.16)} ${HOVER},scale ${T(0.24)} ${OUT}}
.cwcc .cwcc-box input:checked{background:var(--_key);box-shadow:inset 0 0 0 1.5px var(--_key)}
@media (hover:hover) and (pointer:fine){.cwcc-row:not([data-required]):hover input:not(:checked){box-shadow:inset 0 0 0 1.5px color-mix(in oklab,var(--_box),var(--_key) 40%)}}
.cwcc .cwcc-row:not([data-required]):active input{scale:.92}
.cwcc .cwcc-row[data-required] input{background:var(--_button);box-shadow:none;opacity:1}
/* the tick is written, not faded in */
.cwcc-box svg{position:absolute;inset:4px;width:16px;height:16px;fill:none;stroke:var(--_keyInk);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.cwcc-row[data-required] svg{stroke:var(--_label)}
.cwcc-box path{stroke-dasharray:17;stroke-dashoffset:17;opacity:0;transition:stroke-dashoffset ${T(0.12)} ease,opacity 0s ${T(0.12)}}
.cwcc-box input:checked~svg path{stroke-dashoffset:0;opacity:1;transition:stroke-dashoffset ${T(0.24)} ${OUT},opacity 0s}

/* no and yes, the same size and the same grey. Pressed, it turns to ink at once: a slow change from one to the other would
   pass through a grey the words can't be read on */
.cwcc-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,116px),1fr));gap:8px;margin-top:calc(var(--_s) - 4px)}
.cwcc-pair:first-child{margin-top:0}
.cwcc .cwcc-btn{appearance:none;display:grid;place-items:center;min-height:52px;margin:0;padding:8px 12px;border:0;border-radius:var(--_c);background:var(--_button);color:var(--_buttonText);font:inherit;font-weight:500;line-height:20px;letter-spacing:inherit;text-align:center;text-wrap:balance;overflow-wrap:anywhere;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  outline:2px solid transparent;outline-offset:2px;transition:background-color ${T(0.32)} ${HOVER},color ${T(0.32)} ${HOVER},scale ${T(0.24)} ${OUT}}
@media (hover:hover) and (pointer:fine){.cwcc .cwcc-btn:hover{background:color-mix(in oklab,var(--_ink) 6%,var(--_button));transition-duration:${T(0.14)},${T(0.14)},${T(0.24)}}}
.cwcc .cwcc-btn:active{scale:.97;transition-duration:${T(0.14)},${T(0.14)},${T(0.12)}}
.cwcc .cwcc-btn[data-hit]{background:var(--_key);color:var(--_keyInk);scale:none;transition:none}
/* both labels share one cell, so the button keeps its size; the old words go before the new ones come */
:is(.cwcc-btn,.cwcc-foot button)>span{grid-area:1/1;transition:opacity ${T(0.2)} ease ${T(0.08)}}
:is(.cwcc-btn,.cwcc-foot button)>span[aria-hidden=true]{opacity:0;transition:opacity ${T(0.1)} ease}

/* the foot of the note: choose by category, and the policy. The right side stays clear for the corner that turns up */
.cwcc-foot{display:flex;flex-wrap:wrap;gap:4px 20px;margin:max(8px,calc(var(--_s) - 8px)) 0 -4px;padding-right:28px}
.cwcc :is(.cwcc-foot,.cwcc-again) :is(button,a){appearance:none;position:relative;display:inline-grid;justify-items:start;margin:0;padding:0;border:0;border-radius:4px;background:none;font:inherit;font-size:14px;line-height:24px;letter-spacing:inherit;text-align:start;color:var(--_link);cursor:pointer;-webkit-tap-highlight-color:transparent;
  text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 45%,transparent);text-decoration-thickness:1px;text-underline-offset:4px;outline:2px solid transparent;outline-offset:4px;transition:color ${T(0.32)} ${HOVER}}
.cwcc :is(.cwcc-foot,.cwcc-again) :is(button,a)::after{content:"";position:absolute;inset:-10px -8px}
@media (hover:hover) and (pointer:fine){.cwcc :is(.cwcc-foot,.cwcc-again) :is(button,a):hover{color:var(--_title);transition-duration:${T(0.14)}}}
.cwcc :is(.cwcc-foot,.cwcc-again) :is(button,a):active{color:var(--_title);transition-duration:0s}
.cwcc[data-phase=gone] .cwcc-again{position:absolute;inset:auto 0 0;animation:cwcc-again ${T(0.4)} ease}
.cwcc[data-position=inline][data-phase=gone] .cwcc-again{inset:auto auto calc(var(--_p,24px) - 4px) var(--_p,24px)}
.cwcc[data-position=bottom-right] .cwcc-again{text-align:end}.cwcc[data-position=bottom] .cwcc-again{text-align:center}
.cwcc-again button{pointer-events:auto}
@keyframes cwcc-again{from{opacity:0}}
@container (max-width:340px){.cwcc-card{--_s:var(--_p,20px)}.cwcc[data-position=inline][data-phase=gone] .cwcc-again{left:var(--_p,20px)}}

.cwcc :is(.cwcc-btn,.cwcc-box input,.cwcc-foot button,.cwcc-foot a,.cwcc-again button):focus-visible{outline-color:var(--_focus)}
.cwcc .cwcc-foot button:focus-visible{outline-color:transparent}:root:not([data-cw-hand]) .cwcc-foot button:focus-visible>span:not([aria-hidden=true]){border-radius:4px;outline:2px solid var(--_focus);outline-offset:4px}
:root[data-cw-hand] .cwcc :is(.cwcc-btn,.cwcc-box input,.cwcc-foot button,.cwcc-foot a,.cwcc-again button){outline-color:transparent}
@media (prefers-reduced-motion:reduce){.cwcc .cwcc-lay{translate:none!important;scale:none!important}.cwcc :is(.cwcc-btn,.cwcc-box input){scale:none!important}.cwcc-box path{transition:none!important}}
@media (forced-colors:active){.cwcc-card{border:1px solid CanvasText}.cwcc .cwcc-btn{border:1px solid ButtonText}.cwcc .cwcc-box input{border:1px solid ButtonText;box-shadow:none}.cwcc .cwcc-box input:checked{background:Highlight;forced-color-adjust:none}}
`

type Stored = { v: string | number; consent: Consent; at: number }

function load(key: string): Stored | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null")
    return stored && typeof stored.consent === "object" ? stored : null
  } catch {
    return null
  }
}

/** The stored choice ({ analytics: true, ... }), or null if the visitor hasn't chosen yet. Pass the version to ignore an older choice. */
export function readConsent(storageKey = KEY, version?: string | number): Consent | null {
  if (typeof window === "undefined") return null
  const stored = load(storageKey)
  return stored && (version === undefined || stored.v === version) ? stored.consent : null
}

/** Brings the note back with the categories open, e.g. from a "Cookie settings" link in the footer. */
export function openConsent(storageKey = KEY) {
  window.dispatchEvent(new CustomEvent(OPEN, { detail: storageKey }))
}

type Look = Pick<CookieNoteProps, "colors" | "darkColors" | "radius" | "controlRadius" | "padding" | "font" | "shadow" | "speed" | "width" | "offset" | "zIndex">

/** The look props as inline variables on the root; anything left out keeps the --cw-* tokens. */
function lookStyle(p: Look, style?: CSSProperties) {
  const s: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(p.colors ?? {})) if (v) s[`--cwl-${k}`] = v
  for (const [k, v] of Object.entries(p.darkColors ?? {})) if (v) s[`--cwd-${k}`] = v
  if (p.radius != null) s["--_rr"] = `${p.radius}px`
  if (p.controlRadius != null) s["--_rc"] = `${p.controlRadius}px`
  if (p.padding != null) s["--_p"] = `${p.padding}px`
  if (p.width != null) s["--_width"] = `${p.width}px`
  if (p.offset != null) s["--_offset"] = `${p.offset}px`
  if (p.zIndex != null) s["--_z-index"] = p.zIndex
  if (p.font) s.fontFamily = p.font
  if (p.shadow != null) s["--cw-depth"] = p.shadow
  if (p.speed != null) s["--cw-time"] = p.speed > 0 ? 1 / p.speed : 0
  return { ...s, ...style } as CSSProperties
}

/** A value on a spring: k pulls, c slows it down. */
type Spring = { x: number; v: number; to: number; k: number; c: number }
const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, to: x, k, c })
/** Moves on by dt seconds. True while it still moves. */
const move = (s: Spring, dt: number, eps: number) => {
  const n = Math.max(1, Math.ceil(dt / 0.004))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    s.v += ((s.to - s.x) * s.k - s.v * s.c) * h
    s.x += s.v * h
  }
  if (Math.abs(s.to - s.x) >= eps || Math.abs(s.v) >= eps * 20) return true
  s.x = s.to
  s.v = 0
  return false
}

// hidden: not on the page. enter: in its first pose. shown. leave: fading out. out: the ball is on its way. in: the ball
// is rolling back and opening. gone: only the small link is left, in the note's place.
type Phase = "hidden" | "enter" | "shown" | "leave" | "out" | "in" | "gone"

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect

/** How long everything takes, 1 being normal. 0 when nothing should travel. */
const pace = (e: Element | null) => {
  if (!e || matchMedia("(prefers-reduced-motion:reduce)").matches) return 0
  const t = parseFloat(getComputedStyle(e).getPropertyValue("--cw-time"))
  return Number.isFinite(t) ? Math.max(0, t) : 1
}

export function CookieNote({
  title = "We use cookies",
  text = "Some keep the site working, others show us how it\u2019s used. Are you happy with those too?",
  policyUrl = "#cookies",
  categories = CATEGORIES,
  labels,
  position = "bottom-left",
  width,
  offset,
  zIndex,
  showSettings = true,
  keepLink = position === "inline",
  colors,
  darkColors,
  radius,
  controlRadius,
  padding,
  font,
  shadow,
  edge = false,
  motion = "crumple",
  sound = true,
  speed,
  storageKey = KEY,
  version = 1,
  defaultOpen = false,
  defaultSettings = false,
  entrance = true,
  onChange,
  theme = "auto",
  className,
  style,
}: CookieNoteProps) {
  const fill = (from?: Consent | null, all?: boolean) =>
    Object.fromEntries(categories.map((cat) => [cat.id, !!cat.required || (all ?? !!from?.[cat.id])])) as Consent
  // A note asked for from the start is rendered on the server in its final state. Otherwise it waits for storage.
  const [phase, setPhase] = useState<Phase>(defaultOpen ? "shown" : "hidden")
  const [answered, setAnswered] = useState(false)
  const [settings, setSettings] = useState(defaultSettings)
  const [choices, setChoices] = useState<Consent>(fill)
  // Transitions stay off until the first state has painted, so nothing eases in on load.
  const [live, setLive] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const corner = useRef<SVGPathElement>(null)
  const settingsBtn = useRef<HTMLButtonElement>(null)
  const againBtn = useRef<HTMLButtonElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const asked = useRef(false)
  const focusIn = useRef<"" | "note" | "link">("")
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const id = useId()
  const time = speed == null ? 1 : speed > 0 ? 1 / speed : 0
  const optional = categories.some((cat) => !cat.required)
  const hasSettings = showSettings && optional
  const open = settings && hasSettings

  /* ---------- everything that moves by hand ---------- */

  const m = useRef({
    raf: 0,
    last: 0,
    ball: null as Ball | null,
    // "" the note stands still, "out" the ball leaves, "in" it comes back
    way: "" as "" | "out" | "in",
    /** Where it was squeezed on this page, so it can roll back from there. */
    rolled: false,
    dir: 1,
    squeeze: spring(0, 150, 19),
    x: spring(0, 26, 10.2),
    vx: 0,
    y: 0,
    vy: 0,
    /** On its way back in: how far it still is from its own path down, after being turned round. */
    slip: spring(0, 120, 22),
    tall: spring(0, 330, 33),
    ear: spring(0, 260, 26),
    tint: "transparent",
    hit: null as Element | null,
    phase,
  }).current
  m.phase = phase

  // Anything done from the keyboard happens at once; a press with the pointer gets the motion back.
  const instant = (on: boolean) => root.current?.toggleAttribute("data-instant", on)

  const cut = () => {
    const el = card.current
    if (!el) return { r: 0, smooth: false }
    const s = getComputedStyle(el)
    return { r: parseFloat(s.borderTopLeftRadius) || 0, smooth: smoothed(s) }
  }
  /** Turns the corner of the sheet up as far as it has come. */
  const trim = () => {
    const el = card.current
    const path = corner.current
    if (!el || !path) return
    const on = m.ear.x > 0.3
    if (!on) {
      if (el.style.clipPath) el.style.clipPath = ""
      if (path.hasAttribute("d")) path.removeAttribute("d")
      return
    }
    const { r, smooth } = cut()
    const f = tip(r, smooth) + m.ear.x
    el.style.clipPath = `polygon(0 0,100% 0,100% calc(100% - ${f.toFixed(2)}px),calc(100% - ${f.toFixed(2)}px) 100%,0 100%)`
    path.setAttribute("d", ear(r, smooth, f).map(([a, b], i) => `${i ? "L" : "M"}${(64 - a).toFixed(2)} ${(64 - b).toFixed(2)}`).join("") + "Z")
  }
  const setTall = () => {
    // at rest it's as tall as what's in it, so a page that gets narrower never cuts it
    if (panel.current) panel.current.style.height = m.tall.to && m.tall.x === m.tall.to ? "auto" : `${m.tall.x.toFixed(2)}px`
  }

  /** The middle of the note's place, in px on screen, and how far under it the ground is: the bottom of the window, wherever the note stands. */
  const spot = () => {
    const r = root.current!.getBoundingClientRect()
    const y = r.top + r.height / 2
    return { x: r.left + r.width / 2, y, ground: Math.max(r.height / 2, innerHeight - y) }
  }
  const place = () => {
    const ball = m.ball!
    const { x, y, ground } = spot()
    const k = m.squeeze.x
    ball.shape(k, m.x.x / (ball.size * 0.97))
    const floor = ground - ball.low
    if (m.way === "in") m.y = floor * clamp(k * 1.25 - 0.25) + m.slip.x
    ball.draw(k)
    const q = clamp(k)
    ball.el.style.filter = `drop-shadow(0 ${mix(7, 8, q).toFixed(1)}px ${mix(6, 10, q).toFixed(1)}px color-mix(in srgb,${m.tint} ${mix(40, 100, q).toFixed(0)}%,transparent))`
    ball.el.style.transform = `translate(${(x + m.x.x - ball.w / 2 - ball.room).toFixed(2)}px,${(y + m.y - ball.h / 2 - ball.room).toFixed(2)}px)`
    return { floor, x }
  }
  /** Takes a picture of the note as it stands, every fade in it already finished. */
  const paint = () => {
    const el = card.current!
    root.current!.setAttribute("data-still", "")
    for (const a of el.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish()
    const { r, smooth } = cut()
    const shade = getComputedStyle(root.current!.querySelector(".cwcc-shade")!).boxShadow
    // the colour of the widest shadow
    m.tint = shade.match(/\w+\([^)]*\)(?=[^)]*$)/)?.[0] ?? "transparent"
    m.ball ??= new Ball((zIndex ?? 1000) + 1)
    m.ball.take(el, m.ear.x > 0.3 ? tip(r, smooth) + m.ear.x : 0, getComputedStyle(corner.current!).fill)
    root.current!.removeAttribute("data-still")
  }

  const gone = () => {
    m.way = ""
    m.ball?.drop()
    m.ear.x = m.ear.to = m.ear.v = 0
    m.hit?.removeAttribute("data-hit")
    m.hit = null
    // with a link the note keeps its place, so the page under it stays where it is
    if (!keepLink) setSettings(defaultSettings)
    setPhase(keepLink ? "gone" : "hidden")
  }
  const landed = () => {
    m.way = ""
    m.squeeze.x = m.squeeze.v = m.x.x = m.x.v = m.y = m.slip.x = m.slip.v = 0
    m.rolled = false
    root.current?.removeAttribute("data-away")
    m.ball?.drop()
    // the answer it was pressed with lets go of its ink
    m.hit?.removeAttribute("data-hit")
    m.hit = null
    setSettings(true)
    setPhase("shown")
  }

  const run = (now: number) => {
    const p = pace(root.current)
    const dt = p ? clamp((now - m.last) / 1000, 0, 0.034) / p : 0
    m.last = now
    let on = false
    if (p) {
      on = move(m.tall, dt, 0.05)
      on = move(m.ear, dt, 0.05) || on
    } else {
      m.tall.x = m.tall.to
      m.ear.x = m.ear.to = m.tall.v = m.ear.v = 0
    }
    setTall()
    if (m.way && !root.current) m.way = ""
    else if (m.way && !p) (m.way === "out" ? gone : landed)()
    else if (m.way === "out") {
      on = true
      // two grips: the hand closes half way, then all the way
      if (m.squeeze.to < 1 && m.squeeze.x > 0.42) Object.assign(m.squeeze, { to: 1, k: 210, c: 24 })
      move(m.squeeze, dt, 0.0004)
      const { floor, x } = place()
      if (m.squeeze.x > 0.8) {
        m.vy += 3000 * dt
        m.y += m.vy * dt
        m.vx += (430 * m.dir - m.vx) * Math.min(1, dt * 3.4)
        m.x.x += m.vx * dt
        if (m.y >= floor) {
          if (sound && m.vy > 260) tap(clamp(m.vy / 1000))
          m.y = floor
          m.vy = m.vy > 260 ? -m.vy * 0.2 : 0
        }
      }
      const side = m.ball!.size * 1.4
      if (m.dir > 0 ? x + m.x.x - side > innerWidth : x + m.x.x + side < 0) {
        gone()
        on = false
      }
    } else if (m.way === "in") {
      on = true
      move(m.x, dt, 0.05)
      move(m.slip, dt, 0.05)
      // it starts to open while the last of the roll runs out
      if (m.squeeze.to && Math.abs(m.x.x) < 36) {
        Object.assign(m.squeeze, { to: 0, k: 90, c: 17 })
        if (sound) crinkle(0.45 * p, 0.7)
      }
      const flat = !move(m.squeeze, dt, 0.0004) && !m.squeeze.to
      place()
      if ((flat || (!m.squeeze.to && m.squeeze.x < 0.0004)) && Math.abs(m.x.x) < 0.25) landed()
    }
    trim()
    return on
  }
  // the loop always runs the newest code, so a setting changed half way counts from the next frame
  const step = useRef(run)
  step.current = run
  const wake = () => {
    if (m.raf) return
    m.last = performance.now()
    m.raf = requestAnimationFrame(function go(now) {
      m.raf = step.current(now) ? requestAnimationFrame(go) : 0
    })
  }

  /* ---------- coming and going ---------- */

  /** Back on the page: the ball rolls in if it rolled off before, otherwise the note eases in with the categories open. */
  const bring = () => {
    const active = document.activeElement
    if (active instanceof HTMLElement && !root.current?.contains(active) && active !== document.body) returnTo.current = active
    asked.current = !!returnTo.current && returnTo.current === active
    focusIn.current = "note"
    if (m.phase === "shown" || m.phase === "enter") return setSettings(true)
    if (m.phase === "leave") {
      // on its way out: it turns round
      clearTimeout(timer.current)
      m.hit?.removeAttribute("data-hit")
      setSettings(true)
      return setPhase("shown")
    }
    if (m.phase === "out") {
      // caught while it rolls or while it's being squeezed: the same ball comes back, and the choices open once it's flat
      const { floor } = place()
      m.way = "in"
      m.slip.x = m.y - floor * clamp(m.squeeze.x * 1.25 - 0.25)
      m.slip.v = m.vy
      m.slip.to = 0
      m.x.v = m.vx
      m.x.to = 0
      m.squeeze.to = 1
      return setPhase("in")
    }
    if (m.phase === "in") return
    setSettings(true)
    if (m.rolled && motion === "crumple" && pace(root.current ?? document.documentElement) && time) return setPhase("in")
    setPhase(entrance && time > 0 ? "enter" : "shown")
  }
  const onBring = useRef(bring)
  onBring.current = bring

  useEffect(hand, [])
  useEffect(() => {
    const stored = load(storageKey)
    const fresh = stored && stored.v === version ? stored : null
    if (fresh) setChoices(fill(fresh.consent))
    setAnswered(!!fresh)
    if (!fresh && !defaultOpen) setPhase((p) => (p === "hidden" ? (entrance && time > 0 ? "enter" : "shown") : p))
    const frame = requestAnimationFrame(() => setLive(true))
    const onOpen = (e: Event) => (e as CustomEvent).detail === storageKey && onBring.current()
    addEventListener(OPEN, onOpen)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener(OPEN, onOpen)
      clearTimeout(timer.current)
    }
  }, [storageKey, version, defaultOpen])

  useEffect(
    () => () => {
      cancelAnimationFrame(m.raf)
      m.raf = 0
      m.ball?.drop()
    },
    [],
  )

  // The hidden pose paints once with transitions on, then the note eases to its place.
  useEffect(() => {
    if (phase !== "enter" || !live) return
    void root.current?.offsetWidth
    const frame = requestAnimationFrame(() => setPhase("shown"))
    return () => cancelAnimationFrame(frame)
  }, [phase, live])

  // The categories open and close on their spring, and can be turned round half way. Without motion they are simply there.
  const mounted = phase !== "hidden"
  const was = useRef(false)
  useLayout(() => {
    if (!mounted || !panel.current || !list.current) {
      was.current = false
      return
    }
    const to = open ? list.current.offsetHeight : 0
    m.tall.to = to
    if (!was.current || phase === "in" || root.current?.hasAttribute("data-instant") || !pace(root.current)) {
      m.tall.x = to
      m.tall.v = 0
      setTall()
    } else if (m.tall.x !== to) wake()
    was.current = true
  }, [open, mounted, phase])
  useEffect(() => {
    if (!mounted || !list.current) return
    const watch = new ResizeObserver(() => {
      if (!m.tall.to || !list.current) return
      const rest = m.tall.x === m.tall.to
      m.tall.to = list.current.offsetHeight
      if (rest) m.tall.x = m.tall.to
    })
    watch.observe(list.current)
    return () => watch.disconnect()
  }, [mounted, hasSettings])

  // A leaving note and closed categories are inert: out of the tab order and hidden from screen readers.
  useLayout(() => {
    if (card.current) card.current.inert = phase !== "shown" && phase !== "enter"
    if (panel.current) panel.current.inert = !open
  }, [phase, open])

  // It rolled off the page, and rolls back in from the same side with the choices already on it.
  useLayout(() => {
    if (phase !== "in" || m.way) return
    m.ear.x = m.ear.to = 0
    trim()
    paint()
    const { x } = spot()
    const side = m.ball!.size * 1.4
    Object.assign(m.x, { x: m.dir > 0 ? innerWidth - x + side : -x - side, v: -300 * m.dir, to: 0 })
    Object.assign(m.squeeze, { x: 1, v: 0, to: 1 })
    m.slip.x = m.slip.v = 0
    m.way = "in"
    place()
    document.body.append(m.ball!.el)
    wake()
  }, [phase])

  // Opened from a link, focus moves into the note; answered, it goes to the link the note leaves behind.
  useEffect(() => {
    if (phase === "gone" && focusIn.current === "link") {
      focusIn.current = ""
      againBtn.current?.focus({ preventScroll: true })
    }
    if (phase !== "shown" || focusIn.current !== "note") return
    focusIn.current = ""
    const first = open ? root.current?.querySelector<HTMLElement>(".cwcc-box input:not(:disabled)") : null
    ;(first ?? card.current)?.focus({ preventScroll: true })
  }, [phase, open])

  const toggleSettings = () => {
    const next = !open
    setSettings(next)
    // The boxes sit above the buttons, so focus goes to the first one rather than past them.
    if (next) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(".cwcc-box input:not(:disabled)")?.focus({ preventScroll: true }))
  }

  const decide = (next: Consent, button: HTMLElement) => {
    if (phase !== "shown" && phase !== "enter") return
    try {
      localStorage.setItem(storageKey, JSON.stringify({ v: version, consent: next, at: Date.now() }))
    } catch {}
    const el = root.current!
    const inside = el.contains(document.activeElement)
    // the button you pressed stays in ink, so the note leaves with your answer on it
    button.setAttribute("data-hit", "")
    m.hit = button
    setAnswered(true)
    setChoices(next)
    const p = motion === "crumple" ? pace(el) : 0
    m.rolled = !!p
    if (p) {
      paint()
      m.dir = spot().x < innerWidth / 2 - 1 ? -1 : 1
      m.way = "out"
      Object.assign(m.squeeze, { x: 0, v: 0, to: 0.62, k: 150, c: 19 })
      Object.assign(m, { y: 0, vy: 0, vx: 60 * m.dir })
      m.x.x = m.x.v = m.ear.to = 0
      place()
      document.body.append(m.ball!.el)
      // hidden in the same frame the ball is there, before React gets round to it
      el.setAttribute("data-away", "")
      if (sound) crinkle(0.62 * p)
      wake()
      setPhase("out")
    } else {
      m.ear.to = 0
      wake()
      setPhase("leave")
      timer.current = setTimeout(gone, el.hasAttribute("data-instant") ? 0 : 330 * time)
    }
    // Focus goes back to where it was before it came into the note, or to the link the note leaves.
    const prev = returnTo.current
    if (inside) {
      if (prev?.isConnected && (asked.current || !keepLink)) prev.focus({ preventScroll: true })
      else if (keepLink) focusIn.current = "link"
    }
    returnTo.current = null
    onChange?.(next)
  }

  const onKey = (e: KeyboardEvent) => {
    if (sound && e.key !== "Escape") warm()
    if (e.key === "Enter" || e.key === " ") instant(true)
    if (e.key !== "Escape" || !open || phase !== "shown") return
    e.stopPropagation()
    instant(true)
    setSettings(false)
    settingsBtn.current?.focus({ preventScroll: true })
  }

  const onFocus = (e: FocusEvent) => {
    const from = e.relatedTarget
    if (from instanceof HTMLElement && !root.current?.contains(from)) returnTo.current = from
  }

  // the corner of the sheet turns up as the pointer comes near the answers
  const near = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || (phase !== "shown" && phase !== "enter") || !pace(root.current)) return
    const b = root.current!.querySelector(".cwcc-pair")!.getBoundingClientRect()
    const d = Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom))
    const to = 26 * clamp(1 - d / (64 * scaleOf(root.current!)))
    if (Math.abs(to - m.ear.to) < 0.3 && (to || !m.ear.to)) return
    m.ear.to = to
    wake()
  }
  const far = () => {
    m.ear.to = 0
    if (m.ear.x) wake()
  }

  const link = keepLink && (phase === "gone" || (phase === "hidden" && answered && live))
  if (!mounted && !link) return null

  return (
    <div
      ref={root}
      className={["cwcc", className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-position={position}
      data-phase={phase}
      data-away={phase === "out" || phase === "in" ? "" : undefined}
      data-open={open ? "" : undefined}
      data-live={live ? "" : undefined}
      data-edge={edge ? "" : undefined}
      data-motion={motion === "fade" ? "fade" : undefined}
      onPointerDown={(e) => {
        instant(false)
        if (sound && e.target instanceof Element && e.target.closest("button,label")) warm()
      }}
      onPointerEnter={() => instant(false)}
      onPointerMove={near}
      onPointerLeave={far}
      style={lookStyle({ colors, darkColors, radius, controlRadius, padding, font, shadow, speed, width, offset, zIndex }, style)}
    >
      {/* The styles ship with the markup, so the note never shows one unstyled frame.
          React 19 lifts this into the head once; React 18 and Preact keep it inline. */}
      <style {...{ href: "cwcc-css", precedence: "medium" }}>
        {CSS}
      </style>
      {mounted ? (
        <div className="cwcc-lay">
          <div className="cwcc-shade" />
          <section ref={card} className="cwcc-card" aria-label={labels?.region ?? "Cookie consent"} tabIndex={-1} onKeyDown={onKey} onFocusCapture={onFocus}>
            {title ? <div className="cwcc-title">{title}</div> : null}
            {text ? <div className="cwcc-text">{text}</div> : null}
            {hasSettings ? (
              <div className="cwcc-panel" id={`${id}-p`} ref={panel}>
                <div className="cwcc-list" ref={list} role="group" aria-label={labels?.categories ?? "Cookie categories"}>
                  {categories.map((cat) => {
                    const box = `${id}-${cat.id}`
                    return (
                      <label className="cwcc-row" data-required={cat.required || undefined} key={cat.id} htmlFor={box}>
                        <span className="cwcc-box">
                          <input
                            id={box}
                            type="checkbox"
                            aria-label={cat.label}
                            aria-describedby={cat.description ? `${box}-d` : undefined}
                            checked={!!choices[cat.id] || !!cat.required}
                            disabled={cat.required}
                            onChange={(e) => {
                              const on = e.currentTarget.checked
                              if (sound) tickPaper(on)
                              setChoices({ ...choices, [cat.id]: on })
                            }}
                          />
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M3 8.5 6.5 12 13 4.5" />
                          </svg>
                        </span>
                        <span className="cwcc-label">
                          {cat.label}
                          {cat.required ? <span className="cwcc-on">{labels?.alwaysOn ?? "Always on"}</span> : null}
                        </span>
                        {cat.description ? (
                          <span className="cwcc-desc" id={`${box}-d`}>
                            {cat.description}
                          </span>
                        ) : null}
                      </label>
                    )
                  })}
                </div>
              </div>
            ) : null}
            <div className="cwcc-pair">
              <button type="button" className="cwcc-btn" onClick={(e) => decide(fill(null, false), e.currentTarget)}>
                {labels?.reject ?? "No, thanks"}
              </button>
              <button type="button" className="cwcc-btn" onClick={(e) => decide(open ? fill(choices) : fill(null, true), e.currentTarget)}>
                <span aria-hidden={open}>{labels?.accept ?? "That\u2019s fine"}</span>
                <span aria-hidden={!open}>{labels?.save ?? "Save these"}</span>
              </button>
            </div>
            {hasSettings || policyUrl ? (
              <div className="cwcc-foot">
                {hasSettings ? (
                  <button ref={settingsBtn} type="button" aria-expanded={open} aria-controls={`${id}-p`} onClick={toggleSettings}>
                    <span aria-hidden={open}>{labels?.settings ?? "Let me choose"}</span>
                    <span aria-hidden={!open}>{labels?.hide ?? "Hide the choices"}</span>
                  </button>
                ) : null}
                {policyUrl ? <a href={policyUrl}>{labels?.policy ?? "Cookie policy"}</a> : null}
              </div>
            ) : null}
          </section>
          <svg className="cwcc-ear" viewBox="0 0 64 64" aria-hidden="true">
            <path ref={corner} />
          </svg>
        </div>
      ) : null}
      {link ? (
        <div className="cwcc-again">
          <button ref={againBtn} type="button" onClick={bring}>
            {labels?.again ?? "Cookie choices"}
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default CookieNote
