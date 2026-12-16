"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from "react"
import { Crumple, tickPaper, wakePaper, type Creases } from "../core/crumple"

// Icons: Radix Icons (MIT), radix-ui.com/icons
const CHEVRON_DOWN = "M3.13523 6.15803C3.3241 5.95657 3.64052 5.94637 3.84197 6.13523L7.5 9.56464L11.158 6.13523C11.3595 5.94637 11.6759 5.95657 11.8648 6.15803C12.0536 6.35949 12.0434 6.67591 11.842 6.86477L7.84197 10.6148C7.64964 10.7951 7.35036 10.7951 7.15803 10.6148L3.15803 6.86477C2.95657 6.67591 2.94637 6.35949 3.13523 6.15803Z"
const CHECK = "M11.4669 3.72684C11.7558 3.91574 11.8369 4.30308 11.648 4.59198L7.39799 11.092C7.29783 11.2452 7.13556 11.3467 6.95402 11.3699C6.77247 11.3931 6.58989 11.3355 6.45446 11.2124L3.70446 8.71241C3.44905 8.48022 3.43023 8.08494 3.66242 7.82953C3.89461 7.57412 4.28989 7.55529 4.5453 7.78749L6.75292 9.79441L10.6018 3.90792C10.7907 3.61902 11.178 3.53795 11.4669 3.72684Z"

// A cookie notice on a sheet of paper. It never blocks the page, and no is as easy as yes: two buttons, one size.
// Whichever is pressed, the note crumples into a ball, drops and rolls off the page. The choice is kept in
// localStorage with a version, so changing the version asks everyone again; readConsent() reads it back so a site
// can hold its scripts until then, and openConsent() brings the note back.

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
  /** The sheet of paper. The crumpled ball takes this colour too. */
  paper: string
  ink: string
  /** A button under the pointer and the one you press, and a ticked box. */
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
  /** The paper's hairline edge. */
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
  /** The note's width in px. It never gets wider than the screen allows. */
  width?: number
  /** Space in px between the note and the screen's edges, when fixed. */
  offset?: number
  /** Stacking order when fixed. The crumpling paper plays one step above it. */
  zIndex?: number
  /** Let people choose by category. */
  showSettings?: boolean
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<CookieNoteColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<CookieNoteColors>
  /** The paper's corner radius in px. Default 30 on smooth corners, 20 on round ones; 0 cuts it square. */
  radius?: number
  /** Corner radius in px of the buttons; the boxes follow it up to 7. Default 16 on smooth corners, 10 on round ones. */
  controlRadius?: number
  /** Space in px between the paper's edge and its words. */
  padding?: number
  /** Font family. Default: the page's font. */
  font?: string
  /** How far the paper lifts off the page: 0 flat on its hairline, 1 default, 2 higher. */
  shadow?: number
  /** A hairline around the paper. */
  edge?: boolean
  /** How it leaves: "crumple" into a ball that rolls off the page, "rise" back the way it came, or "fade". */
  motion?: "crumple" | "rise" | "fade"
  /** Quiet sounds: dry paper as it crumples, a soft tap as it lands, a pencil tick on the boxes. */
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
  { id: "necessary", label: "Necessary", description: "Keeps sign-in and your basket working.", required: true },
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
const PARTS = "title:_ink text:t1 buttonText:_ink label:_ink description:t1 alwaysOn:t1 link:t1 box:t2 edge:_hairc focus:_ink"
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
  --_keyInk:var(--cwd-keyInk,var(--cw-key-ink,#0B0B0B));
  --_button:var(--cwd-button,color-mix(in srgb,var(--_ink) 8%,transparent));
  --_shadow:0 0 0;--_kk:2.2;
  --_hairc:color-mix(in srgb,var(--_ink) 7%,transparent);
  ${parts("d")}`

const CSS = `
.cwcc{
  --_paper:var(--cwl-paper,var(--cw-surface,#FFFFFF));
  --_ink:var(--cwl-ink,var(--cw-ink,#0B0B0B));
  --_key:var(--cwl-key,var(--cw-key,var(--_ink)));
  --_keyInk:var(--cwl-keyInk,var(--cw-key-ink,#FFFFFF));
  --_button:var(--cwl-button,color-mix(in srgb,var(--_ink) 6%,transparent));
  --_shadow:var(--cw-shadow,16 18 40);--_kk:1;
  --_hairc:rgb(16 18 40 / .08);
  ${parts("l")}
}
.cwcc[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwcc[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwcc[data-theme=auto]{${DARK}}
.cwcc{
  --t1:color-mix(in oklab,var(--_ink) 66%,var(--_paper));
  --t2:color-mix(in oklab,var(--_ink) 52%,var(--_paper));
  --_k:calc(var(--cw-depth,1) * var(--_kk));
  --_off:var(--_offset,24px);
  --_s:var(--_p,24px);--_r:var(--_rr,var(--cw-radius,20px));--_c:var(--_rc,var(--cw-control-radius,10px));--_tick:min(calc(var(--_c) * .6),7px);
  box-sizing:border-box;width:var(--_width,372px);max-width:100%;display:grid;grid-template-rows:1fr;
  color:var(--_ink);text-align:start;font-family:inherit;-webkit-font-smoothing:antialiased}
@supports (corner-shape:squircle){.cwcc{--_r:var(--_rr,var(--cw-radius,30px));--_c:var(--_rc,var(--cw-control-radius,16px))}.cwcc-shade,.cwcc-card,.cwcc-btn,.cwcc .cwcc-box input{corner-shape:squircle}}
.cwcc *{box-sizing:border-box;min-width:0}
.cwcc:not([data-live]) *,.cwcc[data-instant] *,.cwcc-card[data-still] *{transition-duration:0s!important;transition-delay:0s!important}
.cwcc:not([data-position=inline]){position:fixed;z-index:var(--_z-index,1000);bottom:max(var(--_off),env(safe-area-inset-bottom));width:min(var(--_width,372px),calc(100% - 2 * var(--_off)))}
@media (max-width:480px){.cwcc{--_off:var(--_offset,16px)}}
.cwcc[data-position=bottom-left]{left:max(var(--_off),env(safe-area-inset-left))}
.cwcc[data-position=bottom-right]{right:max(var(--_off),env(safe-area-inset-right))}
.cwcc[data-position=bottom]{left:0;right:0;margin-inline:auto}

/* it rises from its own edge as it comes and sinks back the same way; with fade it only fades. While the crumpled
   paper plays, the note waits hidden in its place */
.cwcc-lay{position:relative;transform-origin:50% 100%;transition:opacity ${T(0.3)} ${HOVER},translate ${T(0.62)} ${LAND},scale ${T(0.62)} ${LAND}}
.cwcc[data-phase=enter] .cwcc-lay{opacity:0;translate:0 48px;scale:.96}
.cwcc[data-phase=leave] .cwcc-lay{opacity:0;translate:0 40px;scale:.97;transition:opacity ${T(0.24)} ${HOVER} ${T(0.06)},translate ${T(0.32)} ${GLIDE},scale ${T(0.32)} ${GLIDE}}
.cwcc[data-motion=fade] .cwcc-lay{translate:none!important;scale:none!important;transition:opacity ${T(0.42)} ${HOVER}}
.cwcc[data-motion=fade][data-phase=leave] .cwcc-lay{transition:opacity ${T(0.32)} ${HOVER}}
.cwcc[data-away] .cwcc-card{visibility:hidden}
.cwcc[data-away]:not([data-near]) .cwcc-shade{opacity:0}

/* the paper's hairline and shadow, on their own layer so they can go while the paper is still in the air */
.cwcc-shade{position:absolute;inset:0;pointer-events:none;border-radius:var(--_r);transition:opacity .08s;
  box-shadow:0 0 0 1px var(--_line,transparent),0 1px 2px -1px rgb(var(--_shadow) / calc(.12 * var(--_k))),0 14px 32px -16px rgb(var(--_shadow) / calc(.22 * var(--_k)))}
.cwcc[data-edge] .cwcc-shade{--_line:var(--_edge)}
.cwcc-card{position:relative;padding:var(--_s);border-radius:var(--_r);background-color:var(--_paper);background-repeat:no-repeat;outline:none}
.cwcc:not([data-position=inline]) .cwcc-card{max-height:calc(100dvh - 2 * var(--_off));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}

/* one space, the padding, between every part of the note and around all of them. It runs from letter to letter, not
   from line box to line box: the words are trimmed to their capitals and their baseline */
.cwcc .cwcc-title{margin:0;max-width:none;font-size:18px;font-weight:500;line-height:24px;letter-spacing:-.015em;color:var(--_title);text-wrap:balance;overflow-wrap:anywhere}
.cwcc .cwcc-text{margin:0;max-width:none;font-size:15px;line-height:22px;color:var(--_text);text-wrap:balance;overflow-wrap:anywhere}
.cwcc .cwcc-title+.cwcc-text{margin-top:16px}
.cwcc :is(.cwcc-title,.cwcc-text,.cwcc-foot :is(button,a)>span){text-box:trim-both cap alphabetic}
@supports not (text-box:trim-both cap alphabetic){
  .cwcc .cwcc-title{margin-block:-6px -5px}.cwcc .cwcc-text{margin-block:-6px -5px}.cwcc .cwcc-title+.cwcc-text{margin-top:10px}.cwcc .cwcc-foot :is(button,a)>span{margin-block:-5px}}

/* the categories open on a track that eases from nothing to their real height */
.cwcc-panel{display:grid;grid-template-rows:0fr;transition:grid-template-rows ${T(0.2)} ${GLIDE}}
.cwcc[data-settings] .cwcc-panel{grid-template-rows:1fr;transition-duration:${T(0.32)}}
.cwcc-in{min-height:0;overflow:hidden;margin:0 -6px;padding:0 6px}
.cwcc-list{display:grid;gap:16px;padding:var(--_s) 0 0;opacity:0;transition:opacity ${T(0.1)} ease}
.cwcc[data-settings] .cwcc-list{opacity:1;transition:opacity ${T(0.16)} ${OUT}}
/* each category rises into place just after the one above it; closing, they go together */
.cwcc-row{opacity:0;translate:0 10px;transition:opacity ${T(0.1)} ease,translate 0s ${T(0.2)}}
.cwcc[data-settings] .cwcc-row{opacity:1;translate:none;transition:opacity ${T(0.22)} ${OUT} var(--_d,0s),translate ${T(0.36)} ${OUT} var(--_d,0s)}
.cwcc-row:nth-child(1){--_d:${T(0.05)}}.cwcc-row:nth-child(2){--_d:${T(0.11)}}.cwcc-row:nth-child(3){--_d:${T(0.18)}}.cwcc-row:nth-child(n+4){--_d:${T(0.22)}}
.cwcc-row{position:relative;display:grid;grid-template-columns:20px 1fr;gap:0 12px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cwcc-row[data-required]{cursor:default}
.cwcc-row::before{content:"";position:absolute;inset:-8px -6px}
.cwcc-row:last-child::before{bottom:0}
.cwcc-tx{display:grid;gap:2px}
.cwcc-label{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 8px;font-size:15px;font-weight:500;line-height:20px;color:var(--_label)}
.cwcc-on{font-size:13px;font-weight:400;line-height:16px;color:var(--_alwaysOn)}
.cwcc-desc{font-size:13px;line-height:18px;color:var(--_description);text-wrap:pretty}
/* a box printed on the paper: an outline, then ink with a paper tick */
.cwcc-box{position:relative;width:20px;height:20px}
.cwcc .cwcc-box input{appearance:none;display:block;width:20px;height:20px;margin:0;border:1.5px solid var(--_box);border-radius:var(--_tick);background:transparent;cursor:inherit;
  outline:2px solid transparent;outline-offset:2px;transition:background-color ${T(0.16)} ${HOVER},border-color ${T(0.24)} ${HOVER}}
.cwcc .cwcc-box input:checked{border-color:var(--_key);background:var(--_key)}
@media (hover:hover) and (pointer:fine){.cwcc-row:not([data-required]):hover input:not(:checked){border-color:color-mix(in oklab,var(--_box),var(--_key) 22%)}}
.cwcc-box svg{position:absolute;inset:2px;width:16px;height:16px;color:var(--_keyInk);opacity:0;scale:.7;pointer-events:none;transition:opacity ${T(0.1)} ease,scale ${T(0.16)} ${OUT}}
.cwcc-box input:checked~svg{opacity:1;scale:1}
.cwcc .cwcc-row[data-required] input{opacity:.5}

/* no and yes, the same size and the same grey, a shade deeper under the pointer. Pressed, it turns to ink at once: a
   slow change from one to the other would pass through a grey the words can't be read on */
.cwcc-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,128px),1fr));gap:8px;margin-top:var(--_s)}
.cwcc-pair:first-child{margin-top:0}
.cwcc-btn{appearance:none;display:grid;place-items:center;min-height:46px;margin:0;padding:6px 12px;border:0;border-radius:var(--_c);background:var(--_button);color:var(--_buttonText);font:inherit;font-size:15px;font-weight:500;line-height:20px;cursor:pointer;-webkit-tap-highlight-color:transparent;
  outline:2px solid transparent;outline-offset:2px;transition:background-color ${T(0.32)} ${HOVER},scale ${T(0.24)} ${OUT}}
@media (hover:hover) and (pointer:fine){.cwcc .cwcc-btn:hover{background:color-mix(in oklab,var(--_button),var(--_key) 7%);transition-duration:${T(0.14)},${T(0.24)}}}
.cwcc .cwcc-btn:is(:active,[data-hit]){background:var(--_key);color:var(--_keyInk);scale:.97;transition-duration:0s,${T(0.12)}}
/* both labels share one cell, so the button keeps its size; the old words go before the new ones come */
.cwcc-btn>span{grid-area:1/1;transition:opacity ${T(0.18)} ${OUT} ${T(0.05)},filter ${T(0.18)} ${OUT} ${T(0.05)}}
.cwcc-btn>span[aria-hidden=true]{opacity:0;filter:blur(2px);transition:opacity ${T(0.1)} ease,filter ${T(0.1)} ease}

/* the foot of the note: choose by category, and the policy */
.cwcc-foot{display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;margin-top:var(--_s);font-size:13px;line-height:20px}
.cwcc .cwcc-foot :is(button,a){appearance:none;position:relative;display:inline-flex;align-items:center;gap:4px;margin:0;padding:0;border:0;border-radius:2px;background:none;font:inherit;color:var(--_link);text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent;
  outline:2px solid transparent;outline-offset:2px;transition:color ${T(0.32)} ${HOVER},scale ${T(0.24)} ${OUT}}
.cwcc .cwcc-foot :is(button,a):active{color:var(--_title);scale:.97}
.cwcc-foot :is(button,a)::after{content:"";position:absolute;inset:-12px -8px}
@media (hover:hover) and (pointer:fine){.cwcc .cwcc-foot :is(button,a):hover{color:var(--_title);transition-duration:${T(0.14)},${T(0.24)}}}
.cwcc .cwcc-foot [aria-expanded=true]{color:var(--_title)}
.cwcc-foot svg{width:15px;height:15px;margin-block:-3px;flex:none;transition:rotate ${T(0.2)} ${OUT}}
.cwcc-foot [aria-expanded=true] svg{rotate:180deg}

.cwcc :is(.cwcc-btn,.cwcc-box input,.cwcc-foot button,.cwcc-foot a):focus-visible{outline-color:var(--_focus)}
:root[data-cw-hand] .cwcc :is(.cwcc-btn,.cwcc-box input,.cwcc-foot button,.cwcc-foot a){outline-color:transparent}
@media (prefers-reduced-motion:reduce){.cwcc .cwcc-lay{translate:none!important;scale:none!important}.cwcc :is(.cwcc-btn,.cwcc-foot button,.cwcc-foot a){scale:none!important}.cwcc .cwcc-row{translate:none!important}.cwcc .cwcc-btn>span{filter:none}.cwcc-box svg{scale:1;transition:opacity ${T(0.1)} ease}.cwcc .cwcc-foot svg{transition:none}}
@media (forced-colors:active){.cwcc-card{border:1px solid CanvasText}.cwcc-btn{border:1px solid ButtonText}.cwcc .cwcc-box input:checked{background:Highlight;forced-color-adjust:none}}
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

// hidden: not on the page. enter: in its first pose. shown. leave: fading out. away: the crumpled paper is rolling
// off. back: hidden in its place while the ball rolls in and opens over it.
type Phase = "hidden" | "enter" | "shown" | "leave" | "away" | "back"

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect
const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches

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
  colors,
  darkColors,
  radius,
  controlRadius,
  padding,
  font,
  shadow,
  edge = true,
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
  const [settings, setSettings] = useState(defaultSettings)
  const [choices, setChoices] = useState<Consent>(fill)
  const [creases, setCreases] = useState<Creases | null>(null)
  // Transitions stay off until the first state has painted, so nothing eases in on load.
  const [live, setLive] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const settingsBtn = useRef<HTMLButtonElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const focusIn = useRef(false)
  const again = useRef(false)
  const rolled = useRef(false)
  const now = useRef<Phase>(phase)
  now.current = phase
  const paper = useRef<Crumple | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const id = useId()
  const time = speed == null ? 1 : speed > 0 ? 1 / speed : 0
  const crumples = motion === "crumple" && time > 0
  const optional = categories.some((cat) => !cat.required)
  const hasSettings = showSettings && optional
  const open = settings && hasSettings
  const play = { sound, speed: speed || 1, zIndex: (zIndex ?? 1000) + 1 }

  // Anything done from the keyboard happens at once; a press with the pointer gets the motion back.
  const instant = (on: boolean) => root.current?.toggleAttribute("data-instant", on)

  const gone = () => {
    setPhase("hidden")
    if (again.current) {
      again.current = false
      setTimeout(bring)
    }
  }

  /** Back on the page: the ball rolls in if it rolled off before, otherwise the note eases in with the categories open. */
  const bring = () => {
    const active = document.activeElement
    if (active instanceof HTMLElement && !root.current?.contains(active)) returnTo.current = active
    focusIn.current = true
    if (now.current === "shown") return setSettings(true)
    if (rolled.current && crumples && !still()) return setPhase("back")
    setSettings(true)
    setPhase(entrance && time > 0 ? "enter" : "shown")
  }
  const onBring = useRef(bring)
  onBring.current = bring

  useEffect(hand, [])
  useEffect(() => {
    const stored = load(storageKey)
    const fresh = stored && stored.v === version ? stored : null
    if (fresh) setChoices(fill(fresh.consent))
    if (!fresh && !defaultOpen) setPhase((p) => (p === "hidden" ? (entrance && time > 0 ? "enter" : "shown") : p))
    const frame = requestAnimationFrame(() => setLive(true))
    const onOpen = (e: Event) => {
      if ((e as CustomEvent).detail !== storageKey) return
      // asked for while it is still on its way out: it turns round once it has gone
      if (now.current === "leave" || now.current === "away") again.current = true
      else if (now.current !== "back") onBring.current()
    }
    addEventListener(OPEN, onOpen)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener(OPEN, onOpen)
      clearTimeout(timer.current)
    }
  }, [storageKey, version, defaultOpen])

  useEffect(
    () => () => {
      paper.current?.free()
      paper.current = null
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

  // While the note is being read, its crumple is worked out in idle moments, again whenever its size changes.
  useEffect(() => {
    const el = card.current
    if (phase !== "shown" || !crumples || !el || still()) return
    let wait: ReturnType<typeof setTimeout>
    const soon = () => {
      clearTimeout(wait)
      wait = setTimeout(() => (paper.current ??= new Crumple()).ahead(el), 180)
    }
    const watch = new ResizeObserver(soon)
    watch.observe(el)
    void document.fonts?.ready.then(soon)
    return () => {
      clearTimeout(wait)
      watch.disconnect()
    }
  }, [phase, crumples])

  // A leaving note and closed categories are inert: out of the tab order and hidden from screen readers.
  useLayout(() => {
    if (root.current) root.current.inert = phase === "leave" || phase === "away" || phase === "back"
    if (panel.current) panel.current.inert = !open
  }, [phase, open])

  // The ball rolls back in and opens over the note, then the categories open under it.
  useLayout(() => {
    if (phase !== "back") return
    const el = root.current, note = card.current
    const landed = (left: Creases | null) => {
      el?.removeAttribute("data-near")
      setCreases(left)
      setSettings(true)
      setPhase("shown")
    }
    if (!note || !paper.current?.back(note, { ...play, onCover: () => el?.setAttribute("data-near", ""), onDone: landed })) {
      setSettings(true)
      setPhase("enter")
    }
  }, [phase])

  // Opened from a link elsewhere on the page, focus moves into the note.
  useEffect(() => {
    if (phase !== "shown" || !focusIn.current) return
    focusIn.current = false
    const first = root.current?.querySelector<HTMLElement>(".cwcc-box input:not(:disabled)")
    ;(open && first ? first : card.current)?.focus({ preventScroll: true })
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
    const el = root.current, note = card.current
    let playing = false
    // the button you pressed stays in ink, so the note leaves with your answer on it
    button.setAttribute("data-hit", "")
    if (crumples && note && !still()) {
      playing = (paper.current ??= new Crumple()).leave(note, { ...play, onCover: () => el?.setAttribute("data-away", ""), onDone: gone })
    }
    rolled.current = playing
    setPhase(playing ? "away" : "leave")
    setChoices(next)
    // Focus goes back to where it was before it came into the note.
    const prev = returnTo.current
    if (el?.contains(document.activeElement) && prev?.isConnected) prev.focus({ preventScroll: true })
    returnTo.current = null
    onChange?.(next)
    if (playing) return
    const quick = !!el?.hasAttribute("data-instant")
    timer.current = setTimeout(
      () => {
        setSettings(defaultSettings)
        gone()
      },
      quick ? 0 : 330 * time,
    )
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") instant(true)
    if (e.key !== "Escape" || !open) return
    e.stopPropagation()
    instant(true)
    setSettings(false)
    settingsBtn.current?.focus({ preventScroll: true })
  }

  const onFocus = (e: FocusEvent) => {
    const from = e.relatedTarget
    if (from instanceof HTMLElement && !root.current?.contains(from)) returnTo.current = from
  }

  if (phase === "hidden") return null

  return (
    <div
      ref={root}
      className={["cwcc", className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-position={position}
      data-phase={phase}
      data-away={phase === "away" || phase === "back" ? "" : undefined}
      data-settings={open || undefined}
      data-live={live || undefined}
      data-edge={edge || undefined}
      data-motion={motion === "fade" ? "fade" : undefined}
      onPointerDown={(e) => {
        instant(false)
        if (sound && e.target instanceof Element && e.target.closest(".cwcc-btn")) wakePaper()
      }}
      onPointerEnter={() => instant(false)}
      style={lookStyle({ colors, darkColors, radius, controlRadius, padding, font, shadow, speed, width, offset, zIndex }, style)}
    >
      {/* The styles ship with the markup, so the note never shows one unstyled frame.
          React 19 lifts this into the head once; React 18 and Preact keep it inline. */}
      <style href="cwcc-css" precedence="medium">
        {CSS}
      </style>
      <div className="cwcc-lay">
        <div className="cwcc-shade" />
        <section
          ref={card}
          className="cwcc-card"
          aria-label={labels?.region ?? "Cookie consent"}
          tabIndex={-1}
          onKeyDown={onKey}
          onFocusCapture={onFocus}
          style={creases ? { backgroundImage: `url(${creases.url})`, backgroundSize: `${creases.width}px ${creases.height}px` } : undefined}
        >
          {title ? <div className="cwcc-title">{title}</div> : null}
          {text ? <div className="cwcc-text">{text}</div> : null}
          {hasSettings ? (
            <div className="cwcc-panel" id={`${id}-p`} ref={panel}>
              <div className="cwcc-in">
                <div className="cwcc-list" role="group" aria-label={labels?.categories ?? "Cookie categories"}>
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
                          <svg viewBox="0 0 15 15" fill="none" aria-hidden="true">
                            <path d={CHECK} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                          </svg>
                        </span>
                        <span className="cwcc-tx">
                          <span className="cwcc-label">
                            {cat.label}
                            {cat.required ? <span className="cwcc-on">{labels?.alwaysOn ?? "Always on"}</span> : null}
                          </span>
                          {cat.description ? (
                            <span className="cwcc-desc" id={`${box}-d`}>
                              {cat.description}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : null}
          <div className="cwcc-pair">
            <button type="button" className="cwcc-btn" onClick={(e) => decide(fill(null, false), e.currentTarget)}>
              {labels?.reject ?? "No, thanks"}
            </button>
            <button type="button" className="cwcc-btn" onClick={(e) => decide(open ? fill(choices) : fill(null, true), e.currentTarget)}>
              <span aria-hidden={open || undefined}>{labels?.accept ?? "Yes, that\u2019s fine"}</span>
              <span aria-hidden={!open || undefined}>{labels?.save ?? "Save my choice"}</span>
            </button>
          </div>
          {hasSettings || policyUrl ? (
            <div className="cwcc-foot">
              {hasSettings ? (
                <button ref={settingsBtn} type="button" aria-expanded={open} aria-controls={`${id}-p`} onClick={toggleSettings}>
                  <span>{open ? (labels?.hide ?? "Hide choices") : (labels?.settings ?? "Let me choose")}</span>
                  <svg viewBox="0 0 15 15" fill="none" aria-hidden="true">
                    <path d={CHEVRON_DOWN} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
                  </svg>
                </button>
              ) : null}
              {policyUrl ? <a href={policyUrl}><span>{labels?.policy ?? "Cookie policy"}</span></a> : null}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}

export default CookieNote
