"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"

// A site search that rests as a short field and pulls out like a spyglass: the long tube slides out
// first, then the collars follow and settle on their stop. Each piece runs on its own small spring, so a
// change of mind halfway turns the motion round from where it is.

// Icons: Radix Icons (MIT), radix-ui.com/icons
const SEARCH =
  "M10 6.5C10 8.433 8.433 10 6.5 10C4.567 10 3 8.433 3 6.5C3 4.567 4.567 3 6.5 3C8.433 3 10 4.567 10 6.5ZM9.30884 10.0159C8.53901 10.6318 7.56251 11 6.5 11C4.01472 11 2 8.98528 2 6.5C2 4.01472 4.01472 2 6.5 2C8.98528 2 11 4.01472 11 6.5C11 7.56251 10.6318 8.53901 10.0159 9.30884L12.8536 12.1464C13.0488 12.3417 13.0488 12.6583 12.8536 12.8536C12.6583 13.0488 12.3417 13.0488 12.1464 12.8536L9.30884 10.0159Z"
// The return icon is drawn to match Radix Icons.
const RETURN = "M11.5 3.5V6.5A2 2 0 0 1 9.5 8.5H3.5M6.5 5.5L3.5 8.5L6.5 11.5"

export interface TelescopeSearchItem {
  label: string
  href?: string
  /** A short line under the label. */
  description?: string
  /** Words that also find this page but never show. */
  keywords?: string
  /** A small title the result sits under. */
  group?: string
  /** "_blank" opens the page in a new tab. */
  target?: string
  /** A stable id, for onSelect and keys. Defaults to the label. */
  id?: string
}

/** Every colour the search paints. Any CSS colour; a part left out follows its base token. */
export interface TelescopeSearchColors {
  surface: string
  sunk: string
  ink: string
  /** The long tube that holds the field. */
  tube: string
  /** The two collars between the tube and the eyepiece. */
  collar: string
  /** The satin lip at the mouth of each collar and the eyepiece. */
  ring: string
  /** The eyepiece button. */
  eyepiece: string
  /** The search icon on the eyepiece. */
  icon: string
  /** Behind the text in the tube. Clear by default, so the text sits on the tube. */
  well: string
  /** "Search" at rest, and the placeholder. */
  label: string
  /** What the visitor types. */
  text: string
  /** The face of the / keycap and the return keycap. */
  keycap: string
  /** The symbol on a keycap. */
  keycapText: string
  /** The result count in the field. */
  count: string
  /** The results sheet's face. */
  sheet: string
  /** A result's title. */
  item: string
  /** The letters that match the query. */
  match: string
  /** The line under a result's title. */
  description: string
  /** The tint under the active result. */
  hover: string
  /** Group titles in the sheet. */
  groupTitle: string
  /** The keyboard focus ring, and the edge and halo on the focused field. */
  focus: string
}

const LABELS = {
  /** The eyepiece's name for screen readers while the search is open. */
  close: "Close search",
  /** The count in the field, and what screen readers hear: one|many|none. {n} is the number. Leave a part empty to hide it. */
  count: "{n} result|{n} results|",
  /** The line when nothing matches. {q} is the query. */
  empty: "No page matches “{q}”",
  /** The softer line under it. Leave it empty to hide it. */
  emptyHint: "Try a shorter word",
  /** The results list's name for screen readers. */
  results: "Results",
}

export type TelescopeSearchLabels = typeof LABELS

export interface TelescopeSearchProps {
  /** The pages people can find. */
  items?: TelescopeSearchItem[]
  /** The word on the resting field, and the eyepiece's name. */
  label?: string
  /** The placeholder once it is open. */
  placeholder?: string
  /** The keycap at rest. Leave it empty to hide it. */
  hint?: string
  /** The small words: close, count, empty, emptyHint, results. */
  labels?: Partial<TelescopeSearchLabels>
  /** The eyepiece's icon. Leave it out for the search icon, or pass your own. */
  icon?: ReactNode
  /** Show the line under each result's title. */
  showDescriptions?: boolean
  /** Which way it pulls out. Left suits a field on the right of the nav. */
  side?: "left" | "right"
  /** Open length in px, eyepiece included. It shortens itself when the screen has less room. */
  length?: number
  /** The most results shown at once. */
  maxResults?: number
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<TelescopeSearchColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<TelescopeSearchColors>
  /** The results sheet's corner radius in px. Rows, the tube, the well and the keycaps follow, so the corners stay concentric. */
  radius?: number
  /** Space in px between the sheet's edge and its rows. */
  padding?: number
  /** Font family. Default: the page's font. */
  font?: string
  /** Depth of the shadows: 0 flat, 1 default, 2 deeper. */
  shadow?: number
  /** The finish: "pearl" (default) has the sheen and soft shadows, "soft" keeps a little of both, "flat" has neither, for flat sites. */
  finish?: "pearl" | "soft" | "flat"
  /** Corner radius in px of the field: the tube, the eyepiece, the well and the keycaps. Default: follows the corners. 999 makes them round. */
  controlRadius?: number
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  /** A light tap as the tube pulls out and a firm one as the collars catch, then softer ones on the way home. */
  sound?: boolean
  /** Keys that open it from anywhere on the page: "/", "mod+k" (Cmd on a Mac, Ctrl elsewhere), "ctrl+k"... An empty list turns them off. */
  shortcuts?: string[]
  open?: boolean
  defaultOpen?: boolean
  /** Words already in the field when it starts open, e.g. to show results in a preview. */
  defaultQuery?: string
  onOpenChange?: (open: boolean) => void
  /** A result was picked. Return false to stop the link, e.g. to route on the client. */
  onSelect?: (item: TelescopeSearchItem, index: number) => void | boolean
  /** The query changed. Return results (or a promise of them) to replace the built-in matching, e.g. from a search API. */
  onSearch?: (query: string) => void | TelescopeSearchItem[] | Promise<TelescopeSearchItem[]>
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

// The motion curves every Clickworks work shares.
const OUT = "cubic-bezier(.23,1,.32,1)" // Enter, exit, fades, presses, feedback (a strong ease-out).
const GLIDE = "cubic-bezier(.32,.72,0,1)" // On-screen travel: knobs, highlights, sheets, heights, widths.
const HOVER = "cubic-bezier(.25,.46,.45,.94)" // Colour, light and shadow under the pointer.
// The results sheet's height is one critically damped spring (no bounce), so a query typed fast retargets it
// mid-drop and it keeps its speed instead of stalling. It opens at SHEET_OUT and lifts away quicker at SHEET_IN.
const SHEET_OUT = 500
const SHEET_IN = 900
// Fewer answers draw the sheet in at SHEET_FIT, and only once the typing has paused for REST ms: while the words are
// still coming it never goes back on itself.
const SHEET_FIT = 190
const REST = 420
/** Seconds until a sheet dropping from rest has shown y (0 to 1) of its height. Rows fade in as its edge gets to them. */
function edgeAt(y: number, tf: number) {
  let lo = 0
  let hi = 12
  for (let i = 0; i < 24; i++) {
    const u = (lo + hi) / 2
    if (1 - (1 + u) * Math.exp(-u) < y) lo = u
    else hi = u
  }
  return (lo * tf) / Math.sqrt(SHEET_OUT)
}
/** A duration or delay that follows the speed prop. */
const T = (s: number) => `calc(${s}s * var(--cw-time,1))`

// Focus rings are for keyboard users. Any press hides them page-wide until a real key comes in, so a click
// followed by a lone modifier (a screenshot shortcut) or focus handed back in code shows none.
const MOD = /^(Shift|Meta|Control|Alt|AltGraph|CapsLock|Fn|FnLock|Hyper|Super|OS)$/
const hand = () => {
  const g = globalThis as { cwHand?: boolean }
  if (g.cwHand || typeof document === "undefined") return
  g.cwHand = true
  const html = document.documentElement
  addEventListener("pointerdown", (e) => e.isTrusted && html.setAttribute("data-cw-hand", ""), true)
  addEventListener("keydown", (e) => e.isTrusted && !e.metaKey && !e.ctrlKey && !MOD.test(e.key) && html.removeAttribute("data-cw-hand"), true)
}

// Each part's colour key and the token it follows by default. --cwl-* sets it in light, --cwd-* in dark.
const PARTS = "tube:_surface collar:_surface ring:_satin eyepiece:_surface icon:_ink well:_clear label:t2 text:_ink keycap:_surface keycapText:t2 count:t3 sheet:_surface item:_ink match:_found description:t2 hover:_hov groupTitle:t3 focus:_ink"
const parts = (mode: string) =>
  PARTS.split(" ")
    .map((part) => {
      const [key, token] = part.split(":")
      return `--_${key}:var(--cw${mode}-${key},var(--${token}))`
    })
    .join(";")

const DARK = `
  --_surface:var(--cwd-surface,var(--cw-surface,#27282C));
  --_sunk:var(--cwd-sunk,var(--cw-sunk,#17181B));
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F3F5));
  --_lift:color-mix(in oklab,var(--cw-lift,#4A4B52) calc(var(--_sheen) * 100%),var(--_surface));
  --_rim:color-mix(in oklab,var(--cw-rim,rgb(255 255 255 / .1)) calc(var(--_sheen) * 100%),transparent);
  --_edge:var(--cw-edge,rgb(255 255 255 / .1));
  --_shadow:var(--cw-shadow,0 0 0);
  --_k:calc(var(--cw-k,2.6) * var(--cw-depth,1));
  --_shade:#000;--_glow:7%;
  --_satin:color-mix(in oklab,var(--_surface) 78%,#fff);
  --_hov:color-mix(in oklab,var(--_ink) 7%,var(--_surface));
  ${parts("d")};`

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

// Geometry, for side=left (side=right mirrors it): the eyepiece is 48px tall, the outer collar 44, the inner
// collar 40 and the tube 36, each centred on the one before, and each collar shows a 5px satin lip.
// --_tube-out and --_collar-out run 0 to 1 and are written per frame by the springs. 100% in the tube's left
// is the resting width, so the open length needs no measuring: the tube pulls out by whatever is left of
// --_length after the collars' travel.
const CSS = `${guard("cwtl")}
.cwtl{
  --_surface:var(--cwl-surface,var(--cw-surface,#FFFFFF));
  --_sunk:var(--cwl-sunk,var(--cw-sunk,#E9EBEF));
  --_ink:var(--cwl-ink,var(--cw-ink,#111214));
  --_sheen:var(--cw-sheen,1);
  --_lift:color-mix(in oklab,var(--cw-lift,#FFFFFF) calc(var(--_sheen) * 100%),var(--_surface));
  --_rim:color-mix(in oklab,var(--cw-rim,rgb(255 255 255 / .95)) calc(var(--_sheen) * 100%),transparent);
  --_edge:var(--cw-edge,rgb(17 18 20 / .12));
  --_radius:var(--cw-radius,18px);
  --_pad:var(--cw-pad,6px);
  --_shadow:var(--cw-shadow,16 18 40);
  --_k:calc(var(--cw-k,1) * var(--cw-depth,1));
  --_shade:#3C3C50;--_glow:0%;
  --_satin:color-mix(in oklab,var(--_surface) 86%,var(--_shade));
  --_hov:color-mix(in oklab,var(--_ink) 4.5%,var(--_surface));
  --_clear:transparent;--_found:var(--cw-accent,var(--_ink));
  ${parts("l")}}
.cwtl[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwtl[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwtl[data-theme=auto]{${DARK}}
.cwtl{--_fr:color-mix(in oklab,var(--_focus) 28%,transparent);
  --_tube-out:0;--_collar-out:0;--_give:0px;--l1:5px;--l2:5px;--_travel:15px;--_tuck:12px;--_joint-x:-2px;--_eye-w:56px;
  --_row-radius:clamp(0px,calc(var(--_radius) - var(--_pad)),16px);
  --_pill:var(--cw-control-radius,999px);--_key-radius:min(6px,var(--_pill));
  --t2:color-mix(in oklab,var(--_ink) 62%,var(--_surface));--t3:color-mix(in oklab,var(--_ink) 50%,var(--_surface));
  --_cyl-shadow:inset 0 1px 0 var(--_rim),inset 0 -1px 0 rgb(var(--_shadow) / calc(.05 * var(--_k))),0 0 0 .5px rgb(var(--_shadow) / calc(.17 * var(--_k))),var(--_joint-x) 0 3px -1px rgb(var(--_shadow) / calc(.13 * var(--_k))),0 1px 1px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 8px 18px -12px rgb(var(--_shadow) / calc(.3 * var(--_k)));
  --_eye-shadow:inset 0 1px 0 var(--_rim),inset 0 -1px 0 rgb(var(--_shadow) / calc(.06 * var(--_k))),0 0 0 .5px rgb(var(--_shadow) / calc(.18 * var(--_k))),var(--_joint-x) 0 3px -1px rgb(var(--_shadow) / calc(.15 * var(--_k))),0 1px 2px rgb(var(--_shadow) / calc(.06 * var(--_k))),0 12px 24px -14px rgb(var(--_shadow) / calc(.36 * var(--_k)));
  --_key-shadow:inset 0 0 0 .5px rgb(var(--_shadow) / calc(.15 * var(--_k))),inset 0 1px 1px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 1px 0 var(--_rim);
  --_sheet-shadow:inset 0 1px 0 var(--_rim),0 0 0 .5px rgb(var(--_shadow) / calc(.15 * var(--_k))),0 1px 2px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 14px 30px -16px rgb(var(--_shadow) / calc(.3 * var(--_k)));
  position:relative;display:inline-flex;align-items:center;height:48px;max-width:100%;vertical-align:middle;color:var(--_ink);text-align:start;font-family:inherit;font-size:14px;line-height:20px;letter-spacing:-.006em;-webkit-font-smoothing:antialiased}
.cwtl[data-side=right]{flex-direction:row-reverse;--_joint-x:2px}
.cwtl[data-init]{--_tube-out:1;--_collar-out:1}
.cwtl:not([data-phase=closed]){z-index:30}
.cwtl *{box-sizing:border-box}
.cwtl:not([data-ready]) *{transition:none!important}
/* Every tube is a cylinder lit from above: a soft top edge, a bright band, then a falloff underneath. */
.cwtl-tube,.cwtl-col,.cwtl-c2,.cwtl .cwtl-eye{--_s:var(--_sheen);
  background:linear-gradient(180deg,color-mix(in oklab,var(--_face),var(--_shade) calc(5% * var(--_s))) 0%,color-mix(in oklab,var(--_face),#fff calc(var(--_glow) * var(--_s))) 17%,color-mix(in oklab,var(--_face),var(--_shade) calc(1% * var(--_s))) 38%,color-mix(in oklab,var(--_face),var(--_shade) calc(5% * var(--_s))) 72%,color-mix(in oklab,var(--_face),var(--_shade) calc(10% * var(--_s))) 100%);
  box-shadow:var(--_cyl-shadow);transition:filter ${T(0.32)} ${HOVER}}
/* Satin rings: the lip at the mouth of every tube a smaller one slides out of. */
.cwtl-col::before,.cwtl-c2::before,.cwtl .cwtl-eye::before{content:"";position:absolute;top:0;bottom:0;left:0;width:5px;pointer-events:none;
  background:linear-gradient(180deg,var(--_ring) 0%,color-mix(in oklab,var(--_ring) 22%,var(--_lift)) 20%,color-mix(in oklab,var(--_ring) 62%,var(--_lift)) 48%,color-mix(in oklab,var(--_ring) 94%,var(--_shade)) 78%,color-mix(in oklab,var(--_ring) 84%,var(--_shade)) 100%);
  box-shadow:inset 1px 0 0 var(--_rim),inset -.5px 0 0 rgb(var(--_shadow) / calc(.16 * var(--_k))),inset 0 1px 0 var(--_rim)}
.cwtl[data-side=right] :is(.cwtl-col,.cwtl-c2,.cwtl-eye)::before{left:auto;right:0;box-shadow:inset -1px 0 0 var(--_rim),inset .5px 0 0 rgb(var(--_shadow) / calc(.16 * var(--_k))),inset 0 1px 0 var(--_rim)}
.cwtl-tube{position:absolute;z-index:1;top:6px;height:36px;--_face:var(--_tube);border-radius:min(var(--_pill),18px);
  left:calc(-1 * (var(--_tube-out) * max(0px,var(--_length) - 2 * var(--_travel) - 100%) + 2 * var(--_collar-out) * var(--_travel) + var(--_give)));right:calc(var(--_eye-w) + var(--l1) + var(--l2) + 2 * var(--_collar-out) * var(--_travel) - var(--_tuck))}
.cwtl[data-side=right] .cwtl-tube{left:calc(var(--_eye-w) + var(--l1) + var(--l2) + 2 * var(--_collar-out) * var(--_travel) - var(--_tuck));right:calc(-1 * (var(--_tube-out) * max(0px,var(--_length) - 2 * var(--_travel) - 100%) + 2 * var(--_collar-out) * var(--_travel) + var(--_give)))}
.cwtl-well{position:absolute;inset:0 var(--_tuck) 0 0;display:flex;align-items:center;border-radius:inherit;background-color:var(--_well)}
.cwtl[data-side=right] .cwtl-well{inset:0 0 0 var(--_tuck)}
.cwtl-col{position:absolute;z-index:3;top:2px;height:44px;--_face:var(--_collar);right:calc(var(--_eye-w) - var(--_tuck));width:calc(var(--_tuck) + var(--l1) + var(--_collar-out) * var(--_travel));
  border-radius:3.5px min(var(--_pill),22px) min(var(--_pill),22px) 3.5px}
.cwtl-c2{position:absolute;z-index:2;top:4px;height:40px;--_face:var(--_collar);right:calc(var(--_eye-w) + var(--l1) + var(--_collar-out) * var(--_travel) - var(--_tuck));width:calc(var(--_tuck) + var(--l2) + var(--_collar-out) * var(--_travel));
  border-radius:2.5px min(var(--_pill),20px) min(var(--_pill),20px) 2.5px}
.cwtl[data-side=right] .cwtl-col{right:auto;left:calc(var(--_eye-w) - var(--_tuck));border-radius:min(var(--_pill),22px) 3.5px 3.5px min(var(--_pill),22px)}
.cwtl[data-side=right] .cwtl-c2{right:auto;left:calc(var(--_eye-w) + var(--l1) + var(--_collar-out) * var(--_travel) - var(--_tuck));border-radius:min(var(--_pill),20px) 2.5px 2.5px min(var(--_pill),20px)}
.cwtl-col::before{border-radius:3.5px 0 0 3.5px}
.cwtl-c2::before{border-radius:2.5px 0 0 2.5px}
.cwtl .cwtl-eye::before{border-radius:5px 0 0 5px}
.cwtl[data-side=right] .cwtl-col::before{border-radius:0 3.5px 3.5px 0}
.cwtl[data-side=right] .cwtl-c2::before{border-radius:0 2.5px 2.5px 0}
.cwtl[data-side=right] .cwtl-eye::before{border-radius:0 5px 5px 0}
.cwtl-peek{position:relative;z-index:1;display:flex;align-items:center;gap:10px;height:36px;min-width:0;padding:0 10px 0 18px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cwtl[data-side=right] .cwtl-peek{padding:0 18px 0 10px}
/* a finger has 48px to hit; the tube keeps its height */
@media (pointer:coarse){.cwtl[data-phase=closed] .cwtl-peek::after{content:"";position:absolute;inset:-6px 0}}
.cwtl:not([data-phase=closed]) .cwtl-peek{pointer-events:none}
.cwtl-lip{flex:none;width:calc(var(--l1) + var(--l2))}
.cwtl .cwtl-lab{flex:1;min-width:0;max-width:none;margin:0;color:var(--_label);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cwtl .cwtl-kc{flex:none;display:grid;place-items:center;min-width:20px;height:18px;margin:0;padding:0 5px;border-radius:var(--_key-radius);
  font:inherit;font-size:11px;font-weight:400;line-height:18px;letter-spacing:0;color:var(--_keycapText);--_face:var(--_keycap);
  background:linear-gradient(180deg,color-mix(in oklab,var(--_face),var(--_shade) 5%),color-mix(in oklab,var(--_face),var(--_shade) 1.5%));box-shadow:var(--_key-shadow)}
.cwtl-lab,.cwtl-kc{translate:calc(-1 * var(--_give)) 0;transition:opacity ${T(0.1)} ${OUT}}
.cwtl[data-side=right] :is(.cwtl-lab,.cwtl-kc){translate:var(--_give) 0}
.cwtl:not([data-phase=closed]) :is(.cwtl-lab,.cwtl-kc){opacity:0}
.cwtl[data-phase=closed] :is(.cwtl-lab,.cwtl-kc){transition-duration:${T(0.18)}}
.cwtl .cwtl-eye{position:relative;z-index:4;flex:none;appearance:none;border:0;margin:0;padding:0 15px;display:grid;place-items:center end;width:var(--_eye-w);height:48px;
  --_face:var(--_eyepiece);border-radius:5px min(var(--_pill),24px) min(var(--_pill),24px) 5px;box-shadow:var(--_eye-shadow);color:var(--_icon);cursor:pointer;-webkit-tap-highlight-color:transparent;
  outline:3px solid transparent;outline-offset:2px;transition:filter ${T(0.32)} ${HOVER},transform ${T(0.2)} ${OUT},outline-color ${T(0.12)} ${OUT}}
.cwtl[data-side=right] .cwtl-eye{place-items:center start;border-radius:min(var(--_pill),24px) 5px 5px min(var(--_pill),24px)}
.cwtl .cwtl-eye:focus-visible{outline-color:var(--_fr)}
:root[data-cw-hand] .cwtl{--_fr:transparent}
.cwtl .cwtl-eye svg{position:relative;width:17px;height:17px}
@media (hover:hover) and (pointer:fine){
  .cwtl[data-phase=closed]:hover :is(.cwtl-tube,.cwtl-col,.cwtl-c2,.cwtl-eye),.cwtl .cwtl-eye:hover{filter:brightness(1.03);transition-duration:${T(0.15)}}
}
.cwtl[data-phase] .cwtl-eye:active{transform:translateY(1px);transition-duration:${T(0.15)},${T(0.1)},${T(0.12)}}
.cwtl-in{flex:1;min-width:0;height:100%;appearance:none;border:0;outline:0;background:none;margin:0;padding:0 8px 0 18px;border-radius:inherit;
  font:inherit;font-size:14px;font-weight:400;letter-spacing:inherit;color:var(--_text);caret-color:var(--_text);opacity:0;pointer-events:none;transition:opacity ${T(0.1)} ${OUT}}
.cwtl-in::placeholder{color:var(--_label);opacity:1}
.cwtl-in::selection{background:color-mix(in oklab,var(--_ink) 16%,transparent)}
.cwtl-in::-webkit-search-cancel-button{display:none}
.cwtl .cwtl-n{flex:none;margin:0;padding:0 14px 0 4px;font-size:12px;color:var(--_count);font-variant-numeric:tabular-nums;white-space:nowrap;opacity:0;transition:opacity ${T(0.1)} ${OUT}}
.cwtl .cwtl-n:empty{display:none}
.cwtl[data-phase=open] :is(.cwtl-in,.cwtl-n){opacity:1;transition-duration:${T(0.18)}}
.cwtl[data-phase=open] .cwtl-in{pointer-events:auto}
.cwtl-sheet{position:absolute;z-index:4;top:calc(100% + 8px);right:0;width:max(100%,var(--_length));height:0;overflow:hidden;border-radius:var(--_radius);
  --_face:var(--_sheet);background:linear-gradient(180deg,var(--_face),color-mix(in oklab,var(--_face),var(--_shade) 1.5%));box-shadow:var(--_sheet-shadow);opacity:0;visibility:hidden;
  transition:opacity ${T(0.14)} ${OUT} ${T(0.06)},visibility 0s linear ${T(0.2)}}
.cwtl[data-side=right] .cwtl-sheet{right:auto;left:0}
.cwtl-sheet[data-shown]{opacity:1;visibility:visible;transition:opacity ${T(0.12)} ${OUT}}
.cwtl .cwtl-list{position:relative;display:grid;gap:2px;max-width:none;margin:0;padding:var(--_pad);list-style:none}
.cwtl .cwtl-list>li{max-width:none;margin:0;padding:0;list-style:none;color:var(--_item)}
.cwtl .cwtl-row{position:relative;z-index:1;display:grid;gap:2px;min-height:40px;padding:9px 48px 9px 12px;border-radius:var(--_row-radius);color:inherit;text-decoration:none;cursor:pointer;outline:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.cwtl-t,.cwtl-d{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cwtl .cwtl-t mark{background:none;color:var(--_match);font-weight:500}
.cwtl-d{font-size:12px;line-height:18px;color:var(--_description)}
.cwtl .cwtl-list>.cwtl-gt{padding:8px 12px 4px;font-size:12px;font-weight:500;line-height:16px;color:var(--_groupTitle)}
.cwtl .cwtl-list>.cwtl-gt:not(:nth-child(2)){margin-top:8px}
.cwtl .cwtl-list>.cwtl-empty{display:grid;padding:8px 12px;min-height:40px}
.cwtl .cwtl-list>.cwtl-hl{position:absolute;left:0;top:0;border-radius:var(--_row-radius);background:var(--_hover);box-shadow:inset 0 0 0 .5px rgb(var(--_shadow) / calc(.06 * var(--_k)));opacity:0;pointer-events:none;
  transition:opacity ${T(0.2)} ${HOVER},translate ${T(0.2)} ${GLIDE},width ${T(0.2)} ${GLIDE},height ${T(0.2)} ${GLIDE}}
.cwtl .cwtl-list>.cwtl-hl[data-on]{opacity:1;transition-duration:${T(0.15)},${T(0.2)}}
.cwtl .cwtl-list>.cwtl-hl[data-kb]{transition-duration:${T(0.15)},${T(0.28)}}
.cwtl .cwtl-list>.cwtl-hl{will-change:translate,opacity}
.cwtl .cwtl-row{will-change:opacity;transition:scale ${T(0.12)} ${OUT}}
.cwtl .cwtl-row:active{scale:.985}
.cwtl-ret{position:absolute;right:12px;top:50%;translate:0 -50%;display:grid;place-items:center;width:22px;height:20px;border-radius:var(--_key-radius);color:var(--_keycapText);--_face:var(--_keycap);
  background:linear-gradient(180deg,color-mix(in oklab,var(--_face),var(--_shade) 5%),color-mix(in oklab,var(--_face),var(--_shade) 1.5%));box-shadow:var(--_key-shadow)}
.cwtl-ret svg{width:13px;height:13px}
.cwtl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@supports (corner-shape:squircle){.cwtl-sheet,.cwtl .cwtl-row,.cwtl .cwtl-list>.cwtl-hl{corner-shape:squircle}}
@media (prefers-reduced-motion:reduce){.cwtl *{transition-property:opacity!important}.cwtl .cwtl-eye:active{transform:none}.cwtl .cwtl-row:active{scale:none}}
`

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

const TS_SOUNDS = {
  out: { w: 0.3 },
  catch: { w: 0.66 },
  in: { w: 0.34, out: true },
  seat: { w: 0.5 },
}
// A search opened from code before any press stays quiet.
const tsPlay = (name: keyof typeof TS_SOUNDS, at = 0) => {
  if (!navigator.userActivation?.hasBeenActive) return
  warm()
  bead({ ...TS_SOUNDS[name], at })
}

// The sample is a docs site's pages in two groups, as the work page shows.
const ITEMS: TelescopeSearchItem[] = [
  { label: "Winter on the Quay", href: "#winter-on-the-quay", description: "Novel by Ines Halden, €14", keywords: "fiction amsterdam", group: "Books" },
  { label: "Windows in August", href: "#windows-in-august", description: "Short stories by Tom Vey, €12", keywords: "fiction summer", group: "Books" },
  { label: "A Map of Small Rivers", href: "#small-rivers", description: "Essays by Noor Aldam, €16", keywords: "nature walking", group: "Books" },
  { label: "The Bread Year", href: "#the-bread-year", description: "Fifty-two loaves, €24", keywords: "cooking baking cookbook", group: "Books" },
  { label: "Wine and a chapter", href: "#wine-and-a-chapter", description: "Last Friday of the month, 19:30", keywords: "evening event reading", group: "The shop" },
  { label: "Winter opening hours", href: "#hours", description: "10:00 to 18:00, Thursdays to 21:00", keywords: "times open closed visit", group: "The shop" },
  { label: "Gift cards", href: "#gift-cards", description: "From €10, by email or in the post", keywords: "present voucher", group: "The shop" },
  { label: "Order a book", href: "#order", description: "Here in two days if it isn’t on the shelf", keywords: "buy request delivery", group: "The shop" },
]

const Search = () => (
  <svg className="cwtl-i" width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
    <path d={SEARCH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
  </svg>
)
const Return = () => (
  <svg className="cwtl-i" width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
    <path d={RETURN} stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
)

type Look = { colors?: object; darkColors?: object; radius?: number; controlRadius?: number; padding?: number; font?: string; shadow?: number; finish?: "pearl" | "soft" | "flat"; speed?: number }

/** The look props as inline variables on the root. Anything left out keeps the --cw-* tokens. */
function lookStyle(look: Look, style?: CSSProperties) {
  const vars: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(look.colors ?? {})) if (value) vars[`--cwl-${key}`] = value as string
  for (const [key, value] of Object.entries(look.darkColors ?? {})) if (value) vars[`--cwd-${key}`] = value as string
  if (look.radius != null) vars["--cw-radius"] = `${look.radius}px`
  if (look.controlRadius != null) vars["--cw-control-radius"] = `${look.controlRadius}px`
  if (look.finish === "flat") Object.assign(vars, { "--cw-sheen": 0, "--cw-depth": 0 })
  if (look.finish === "soft") Object.assign(vars, { "--cw-sheen": 0.4, "--cw-depth": 0.45 })
  if (look.padding != null) vars["--cw-pad"] = `${look.padding}px`
  if (look.font) vars.fontFamily = look.font
  if (look.shadow != null) vars["--cw-depth"] = look.shadow
  if (look.speed != null) vars["--cw-time"] = look.speed > 0 ? 1 / look.speed : 0
  return { ...vars, ...style } as CSSProperties
}

const MARKS = /[̀-ͯ]/g
const EXTRA: Record<string, string> = { ł: "l", ø: "o", đ: "d", ß: "s", æ: "a", œ: "o", ı: "i" }
/** Lower case without accents, one character for one, so a match in the folded text maps straight back. */
function fold(text: string) {
  let out = ""
  for (const ch of text) {
    const low = ch.toLowerCase()
    const plain = EXTRA[low] ?? low.normalize("NFD").replace(MARKS, "")
    out += plain.length === ch.length ? plain : plain.length > ch.length ? plain.slice(0, ch.length) : plain.padEnd(ch.length, " ")
  }
  return out
}
/** Best first: the title starts with it, a word in it does, the title holds it, then description or keywords. */
function match(items: TelescopeSearchItem[], query: string, max: number) {
  const q = fold(query.trim())
  if (!q) return []
  // one letter finds only the words that begin with it: anything else would be gone again with the second letter
  const first = /^[a-z0-9]$/.test(q)
  const rank = (it: TelescopeSearchItem) => {
    const title = fold(it.label)
    if (title.startsWith(q)) return 0
    if (title.includes(" " + q)) return 1
    if (first) return -1
    if (title.includes(q)) return 2
    return fold(`${it.description ?? ""} ${it.keywords ?? ""}`).includes(q) ? 3 : -1
  }
  return items
    .map((it, i) => ({ it, i, r: rank(it) }))
    .filter((ranked) => ranked.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, max)
    .map((ranked) => ranked.it)
}
/** Results with groups keep each group together, in the order its best result came. */
function grouped(hits: TelescopeSearchItem[]) {
  if (!hits.some((hit) => hit.group)) return hits
  const groups: string[] = []
  for (const hit of hits) if (!groups.includes(hit.group ?? "")) groups.push(hit.group ?? "")
  return groups.flatMap((group) => hits.filter((hit) => (hit.group ?? "") === group))
}
function Marked({ text, q }: { text: string; q: string }) {
  const needle = fold(q.trim())
  const at = needle ? fold(text).indexOf(needle) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  )
}
const plural = (pattern: string, n: number) => {
  const [one = "", many = one, none = ""] = pattern.split("|")
  return (n === 0 ? none : n === 1 ? one : many).replace("{n}", String(n))
}

// Shortcuts use one listener for the page. The first visible search that takes a key gets it.
type ShortcutOwner = { el: () => HTMLElement | null; keys: () => string[]; fire: () => void }
const owners = new Set<ShortcutOwner>()
function pressed(shortcut: string, e: globalThis.KeyboardEvent, typing: boolean) {
  const bits = shortcut.toLowerCase().split("+")
  const key = bits.pop()
  if (!key || (e.key || "").toLowerCase() !== key) return false
  const mod = bits.includes("mod")
  const meta = bits.includes("meta") || bits.includes("cmd")
  const ctrl = bits.includes("ctrl") || bits.includes("control")
  if (e.altKey !== bits.includes("alt")) return false
  if (mod) return e.metaKey || e.ctrlKey
  if (e.metaKey !== meta || e.ctrlKey !== ctrl) return false
  // A plain key never fires while someone is typing.
  return meta || ctrl || !typing
}
function onPageKey(e: globalThis.KeyboardEvent) {
  if (e.defaultPrevented || e.repeat) return
  const target = e.composedPath()[0] as HTMLElement | undefined
  const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  for (const owner of owners) {
    const el = owner.el()
    if (!el || !el.getClientRects().length || !owner.keys().some((shortcut) => pressed(shortcut, e, typing))) continue
    e.preventDefault()
    owner.fire()
    return
  }
}
const ariaKeys = (keys: string[]) =>
  keys
    .map((shortcut) => {
      const bits = shortcut.split("+")
      const key = bits.pop()!.toUpperCase()
      if (bits.some((b) => b.toLowerCase() === "mod")) return `Control+${key} Meta+${key}`
      return [...bits.map((b) => b[0].toUpperCase() + b.slice(1).toLowerCase()), key].join("+")
    })
    .join(" ")

// Closed, the tube comes out this far under the pointer, and goes in this far under a press before the pull, px.
const TEASE = 10
const PRESS = -7

// useLayoutEffect warns during server rendering, so fall back to useEffect there.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect
type Phase = "closed" | "opening" | "open" | "closing"

export function TelescopeSearch({
  items = ITEMS,
  label = "Search",
  placeholder = "Search books and pages",
  hint = "/",
  labels,
  icon,
  showDescriptions = true,
  side = "left",
  length = 380,
  maxResults = 5,
  colors,
  darkColors,
  radius,
  padding,
  font,
  shadow,
  finish,
  controlRadius,
  speed,
  sound = true,
  shortcuts = ["/", "mod+k"],
  open,
  defaultOpen = false,
  defaultQuery = "",
  onOpenChange,
  onSelect,
  onSearch,
  theme = "auto",
  className,
  style,
}: TelescopeSearchProps) {
  const words = { ...LABELS, ...labels }
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const isOpen = open ?? ownOpen
  const [init] = useState(isOpen)
  const [phase, setPhaseState] = useState<Phase>(isOpen ? "open" : "closed")
  const [query, setQuery] = useState(isOpen ? defaultQuery : "")
  const [remote, setRemote] = useState<TelescopeSearchItem[] | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [active, setActive] = useState(0)
  const [fit, setFit] = useState<number | null>(null)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const eye = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const highlight = useRef<HTMLLIElement>(null)
  const rows = useRef<(HTMLElement | null)[]>([])
  const phaseNow = useRef(phase)
  const before = useRef<HTMLElement | null>(null)
  const token = useRef(0)
  const seen = useRef(0)
  const wasShown = useRef(false)
  const viaKeys = useRef(false)
  const drop = useRef({ h: 0, v: 0, to: 0, raf: 0, t: 0, next: -1, wait: 0 })
  const last = useRef<{ hits: TelescopeSearchItem[]; q: string }>({ hits: [], q: "" })
  const motion = useRef({ a: init ? 1 : 0, va: 0, b: init ? 1 : 0, vb: 0, to: init ? 1 : 0, hold: 0, tf: 1, loose: true, raf: 0, t: 0, heard: true, g: 0, vg: 0, over: false, down: false })
  const latest = useRef({ onSelect, onSearch, shortcuts, sound, open: (_: "shortcut") => {} })

  const setPhase = (p: Phase) => {
    if (phaseNow.current === p) return
    phaseNow.current = p
    setPhaseState(p)
  }

  const hits = grouped(remote ? remote.slice(0, maxResults) : match(items, query, maxResults))
  const typed = query.trim() !== ""
  const shown = isOpen && phase === "open" && typed && !(waiting && !remote)
  if (shown) last.current = { hits, q: query }
  // While the sheet lifts away it keeps showing what it showed.
  const view = shown ? { hits, q: query } : last.current
  const at = Math.min(active, hits.length - 1)
  const count = typed && phase === "open" ? plural(words.count, hits.length) : ""

  const setOpen = (next: boolean) => {
    if (next === isOpen) return
    if (open === undefined) setOwnOpen(next)
    onOpenChange?.(next)
  }

  // The open length is what was asked, or what the screen has room for on the side it pulls out to.
  const measure = () => {
    const el = root.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    const scale = rect.width / (el.offsetWidth || 1) || 1
    // The screen, or the nearest box that clips (a card, a scroller), whichever is tighter.
    let lo = 0
    let hi = innerWidth
    for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflowX === "visible") continue
      const clip = box.getBoundingClientRect()
      lo = Math.max(lo, clip.left)
      hi = Math.min(hi, clip.right)
    }
    const room = ((side === "left" ? rect.right - lo : hi - rect.left) - 8) / scale
    return Math.max(el.offsetWidth + 64, Math.min(length, Math.floor(room)))
  }

  const openNow = (how: "pointer" | "keyboard" | "shortcut") => {
    if (isOpen) {
      input.current?.focus({ preventScroll: true })
      return
    }
    const focused = document.activeElement as HTMLElement | null
    before.current = how === "shortcut" && focused && focused !== document.body && !root.current?.contains(focused) ? focused : null
    setFit(measure())
    setOpen(true)
    // Focus inside the gesture, so a phone raises its keyboard.
    input.current?.focus({ preventScroll: true })
  }

  /** With refocus, focus goes back to where the search was opened from (the eyepiece, or what had it before a shortcut). */
  const closeNow = (refocus: boolean) => {
    if (!isOpen) return
    setOpen(false)
    const focused = document.activeElement as HTMLElement | null
    if (!focused || !root.current?.contains(focused)) return
    if (refocus && before.current?.isConnected) before.current.focus({ preventScroll: true })
    else if (refocus) eye.current?.focus({ preventScroll: true })
    else focused.blur()
  }

  latest.current = { onSelect, onSearch, shortcuts, sound, open: openNow }

  const choose = (i: number, how: { metaKey?: boolean; ctrlKey?: boolean } = {}, follow = true) => {
    const item = hits[i]
    if (!item) return false
    const go = latest.current.onSelect?.(item, items.indexOf(item)) !== false
    closeNow(true)
    if (go && follow && item.href) {
      if (item.target === "_blank" || how.metaKey || how.ctrlKey) window.open(item.href, "_blank", "noopener")
      else location.assign(item.href)
    }
    return go
  }

  const type = (value: string) => {
    setQuery(value)
    setActive(0)
    const ticket = ++token.current
    const result = latest.current.onSearch?.(value)
    if (Array.isArray(result)) {
      setRemote(result)
      setWaiting(false)
    } else if (result && typeof (result as Promise<TelescopeSearchItem[]>).then === "function") {
      setWaiting(true)
      ;(result as Promise<TelescopeSearchItem[]>).then(
        (found) => {
          if (ticket !== token.current) return
          setRemote(Array.isArray(found) ? found : null)
          setWaiting(false)
        },
        () => ticket === token.current && setWaiting(false),
      )
    } else {
      setRemote(null)
      setWaiting(false)
    }
  }

  // The springs: the tube first, then the collar while the tube is still moving. Both slow down into their stop: neither
  // can go past it, so nothing jumps back.
  const write = () => {
    const el = root.current
    const m = motion.current
    if (!el) return
    el.style.setProperty("--_tube-out", m.a.toFixed(4))
    el.style.setProperty("--_collar-out", m.b.toFixed(4))
    el.style.setProperty("--_give", `${m.g.toFixed(2)}px`)
  }
  const tick = (now: number) => {
    const m = motion.current
    let dt = Math.min(0.032, Math.max(0, (now - m.t) / 1000))
    m.t = now
    if (m.hold > 0) {
      m.hold -= dt * 1000
      dt = 0
    }
    // Home is a little quicker than out.
    const k1 = (m.to ? 150 : 230) / (m.tf * m.tf)
    const c1 = 2 * Math.sqrt(k1)
    const k2 = (m.to ? 190 : 260) / (m.tf * m.tf)
    const c2 = 2 * Math.sqrt(k2)
    const h = dt / 4
    const give = m.to ? 0 : (m.over ? TEASE : 0) + (m.down ? PRESS : 0)
    const kg = 170 / (m.tf * m.tf)
    const cg = 2 * Math.sqrt(kg)
    for (let i = 0; i < 4 && h > 0; i++) {
      m.vg += (kg * (give - m.g) - cg * m.vg) * h
      m.g += m.vg * h
      // The tube aims a hair past its stop, so it seats instead of creeping the last pixels.
      m.va += (k1 * ((m.to ? 1.006 : -0.006) - m.a) - c1 * m.va) * h
      m.a += m.va * h
      if (m.a > 1 || m.a < 0) {
        m.a = m.a > 1 ? 1 : 0
        m.va = 0
        // Home, the tube seats with a soft click.
        if (!m.to && !m.heard) {
          m.heard = true
          if (latest.current.sound) tsPlay("seat")
        }
      }
      if (!m.loose && (m.to ? m.a > 0.5 : m.a < 0.5)) m.loose = true
      if (!m.loose) continue
      m.vb += (k2 * ((m.to ? 1.006 : -0.006) - m.b) - c2 * m.vb) * h
      m.b += m.vb * h
      if (m.b > 1 || m.b < 0) {
        m.b = m.b > 1 ? 1 : 0
        m.vb = 0
        // Out, the collar reaches its stop with a click.
        if (m.to && !m.heard) {
          m.heard = true
          if (latest.current.sound) tsPlay("catch")
        }
      }
    }
    const aDone = m.a === m.to
    const bDone = m.loose && Math.abs(m.b - m.to) < 0.002 && Math.abs(m.vb) < 2
    if (bDone) {
      m.b = m.to
      m.vb = 0
    }
    const gDone = Math.abs(give - m.g) < 0.05 && Math.abs(m.vg) < 1
    if (gDone) {
      m.g = give
      m.vg = 0
    }
    write()
    // The words come in over the last few pixels, as the tube settles, so the field is ready without a wait.
    if (m.to && m.a > 0.97 && m.b > 0.9) setPhase("open")
    if (aDone && bDone && !m.to) setPhase("closed")
    if (aDone && bDone && gDone) {
      m.raf = 0
      setPhase(m.to ? "open" : "closed")
      return
    }
    m.raf = requestAnimationFrame(tick)
  }

  const run = () => {
    const m = motion.current
    if (m.raf) return
    m.t = performance.now()
    m.raf = requestAnimationFrame(tick)
  }
  const speedOf = (el: HTMLElement) => {
    const time = parseFloat(getComputedStyle(el).getPropertyValue("--cw-time"))
    return Number.isFinite(time) ? time : 1
  }
  /** Pointing at the closed search pulls the tube out a touch, and a press pushes it in before the pull. */
  const touch = (part: "over" | "down", on: boolean) => {
    const el = root.current
    const m = motion.current
    if (!el || m[part] === on) return
    if (on) {
      if (isOpen || phaseNow.current !== "closed" || matchMedia("(prefers-reduced-motion: reduce)").matches) return
      m.tf = speedOf(el)
      if (m.tf <= 0) return
    }
    m[part] = on
    if (!m.to) run()
  }
  const held = (target: EventTarget) => (target as Element).closest?.(".cwtl-peek,.cwtl-eye")

  // Only a real change of open runs the motion. A remount, or React's double effect in dev, must not.
  const wasOpen = useRef(isOpen)
  useIsoLayoutEffect(() => {
    if (wasOpen.current === isOpen) return
    wasOpen.current = isOpen
    const el = root.current
    const m = motion.current
    if (!el) return
    m.tf = speedOf(el)
    m.to = isOpen ? 1 : 0
    m.over = m.down = false
    if (m.tf <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cancelAnimationFrame(m.raf)
      m.raf = 0
      m.a = m.b = m.to
      m.va = m.vb = m.g = m.vg = 0
      write()
      setPhase(isOpen ? "open" : "closed")
      if (latest.current.sound) tsPlay(isOpen ? "catch" : "seat")
      return
    }
    // When closing, the words go and the sheet lifts before the tube moves. Shut half way out it has no words yet, and turns at once.
    m.hold = isOpen || phaseNow.current !== "open" ? 0 : (wasShown.current ? 150 : 100) * m.tf
    setPhase(isOpen ? "opening" : "closing")
    m.heard = false
    // The slide starts when the tube does, after the words have gone.
    if (latest.current.sound) tsPlay(isOpen ? "out" : "in", m.hold / 1000)
    m.loose = isOpen ? m.a > 0.5 : m.a < 0.5
    run()
  }, [isOpen])

  useEffect(hand, [])
  // A closed search starts empty next time.
  useEffect(() => {
    if (phase !== "closed") return
    setQuery("")
    setRemote(null)
    setWaiting(false)
    setActive(0)
    token.current++
  }, [phase])

  /** Sends the sheet's bottom edge to a height (or puts it there at once), keeping its speed if it is moving. */
  const sheetTo = (to: number, jump = false) => {
    const el = sheet.current
    const d = drop.current
    d.to = to
    if (!el) return
    if (jump) {
      cancelAnimationFrame(d.raf)
      d.raf = 0
      d.h = to
      d.v = 0
      el.style.height = `${to}px`
      return
    }
    if (d.raf) return
    d.t = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0, (now - d.t) / 1000))
      d.t = now
      const tf = motion.current.tf || 1
      const k = (d.to <= 0 ? SHEET_IN : d.to < d.h ? SHEET_FIT : SHEET_OUT) / (tf * tf)
      const c = 2 * Math.sqrt(k)
      const h = dt / 4
      for (let i = 0; i < 4; i++) {
        d.v += (k * (d.to - d.h) - c * d.v) * h
        d.h += d.v * h
      }
      const done = Math.abs(d.to - d.h) < 0.2 && Math.abs(d.v) < 4
      if (done) {
        d.h = d.to
        d.v = 0
      }
      el.style.height = `${d.h.toFixed(2)}px`
      d.raf = done ? 0 : requestAnimationFrame(step)
    }
    d.raf = requestAnimationFrame(step)
  }

  /** Sends the sheet to its rows' height: at once to more of them, after a pause to fewer. */
  const follow = (height: number, jump = false) => {
    const d = drop.current
    if (!jump && height > 0 && d.to > height) {
      if (d.next === height) return
      clearTimeout(d.wait)
      d.next = height
      d.wait = window.setTimeout(() => {
        d.next = -1
        sheetTo(height)
      }, REST)
      return
    }
    clearTimeout(d.wait)
    d.next = -1
    sheetTo(height, jump)
  }

  // The sheet's height follows the rows, rows fade in as its bottom edge reaches them, and one highlight
  // glides between them.
  useIsoLayoutEffect(() => {
    const sheetEl = sheet.current
    const listEl = list.current
    if (!sheetEl || !listEl) return
    const fresh = shown && !wasShown.current
    wasShown.current = shown
    const listHeight = listEl.offsetHeight
    const still = root.current?.dataset.ready === undefined || matchMedia("(prefers-reduced-motion: reduce)").matches || motion.current.tf <= 0
    follow(shown ? listHeight : 0, still)
    // Rows are slots: as the query changes their words swap in place, and only new slots fade in.
    const n = view.hits.length
    rows.current.forEach((rowEl, i) => {
      if (!rowEl || i >= n || !shown || still || (!fresh && i < seen.current)) return
      const tf = motion.current.tf
      const delay = fresh ? edgeAt(Math.min(0.999, (rowEl.offsetTop + rowEl.offsetHeight / 3) / Math.max(1, listHeight)), tf) * 1000 : 0
      rowEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 * tf, delay, easing: OUT, fill: "backwards" })
    })
    if (shown) seen.current = n
    const glide = highlight.current
    const el = shown && at >= 0 ? rows.current[at] : null
    if (!glide) return
    if (!el) {
      if (shown) delete glide.dataset.on
      return
    }
    // A key press glides a touch longer than the pointer, which the highlight has to keep up with.
    glide.toggleAttribute("data-kb", viaKeys.current)
    const jump = fresh || +getComputedStyle(glide).opacity < 0.02
    if (jump) glide.style.transition = "none"
    glide.style.width = `${el.offsetWidth}px`
    glide.style.height = `${el.offsetHeight}px`
    glide.style.translate = `${el.offsetLeft}px ${el.offsetTop}px`
    if (jump) {
      // Reading the width forces a layout, so the jump lands before the transition comes back.
      void glide.offsetWidth
      glide.style.transition = ""
    }
    glide.dataset.on = ""
  })

  // Late fonts or a resize change the rows' height, and the sheet follows.
  useEffect(() => {
    const listEl = list.current
    if (!listEl || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      if (wasShown.current) follow(listEl.offsetHeight)
    })
    ro.observe(listEl)
    return () => ro.disconnect()
  }, [])

  // Transitions start only after the first frame, so nothing eases in on load or on a theme change.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const frame = requestAnimationFrame(() => (el.dataset.ready = ""))
    const owner: ShortcutOwner = { el: () => root.current, keys: () => latest.current.shortcuts, fire: () => latest.current.open("shortcut") }
    owners.add(owner)
    if (owners.size === 1) document.addEventListener("keydown", onPageKey)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(motion.current.raf)
      cancelAnimationFrame(drop.current.raf)
      clearTimeout(drop.current.wait)
      motion.current.raf = 0
      owners.delete(owner)
      if (!owners.size) document.removeEventListener("keydown", onPageKey)
    }
  }, [])

  // A press anywhere else closes it.
  useEffect(() => {
    if (!isOpen) return
    const away = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) closeNow(false)
    }
    document.addEventListener("pointerdown", away, true)
    return () => document.removeEventListener("pointerdown", away, true)
  })

  const onKey = (e: KeyboardEvent) => {
    const key = e.key
    if (key === "Escape") {
      if (!isOpen) return
      e.stopPropagation()
      // Escape clears the query and its sheet first, then closes the tube.
      if (typed && e.target === input.current) type("")
      else closeNow(true)
    } else if (e.target !== input.current) return
    else if ((key === "ArrowDown" || key === "ArrowUp") && hits.length) {
      viaKeys.current = true
      setActive(((at < 0 ? 0 : at) + (key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length)
    } else if (key === "Enter" && shown && at >= 0) choose(at, e)
    else return
    e.preventDefault()
  }

  const rootStyle = lookStyle({ colors, darkColors, radius, controlRadius, padding, font, shadow, finish, speed }, { "--_length": `${fit ?? length}px`, ...style } as CSSProperties)
  const keys = shortcuts.length ? ariaKeys(shortcuts) : undefined
  const live = shown ? (hits.length ? plural(words.count, hits.length) : words.empty.replace("{q}", query.trim())) : ""

  return (
    <div
      ref={root}
      className={["cwtl", className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-side={side}
      data-phase={phase}
      data-init={init || undefined}
      style={rootStyle}
      onKeyDown={onKey}
      onBlur={(e) => {
        if (isOpen && e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) closeNow(false)
      }}
      onPointerOver={(e) => e.pointerType === "mouse" && touch("over", !!held(e.target))}
      onPointerLeave={() => {
        touch("over", false)
        touch("down", false)
      }}
      onPointerUp={() => touch("down", false)}
      onPointerCancel={() => touch("down", false)}
      onPointerDown={(e) => {
        if (!isOpen && e.button === 0 && held(e.target)) touch("down", true)
        // A press on the open tube (not the field itself, not the eyepiece) keeps the field focused.
        const target = e.target as Element
        if (isOpen && target.closest(".cwtl-tube") && target !== input.current) {
          e.preventDefault()
          input.current?.focus({ preventScroll: true })
        }
      }}
    >
      <style {...{ href: "cwtl-css", precedence: "medium" }}>
        {CSS}
      </style>
      <div className="cwtl-tube">
        <div className="cwtl-well">
          <input
            ref={input}
            className="cwtl-in"
            type="text"
            role="combobox"
            aria-label={placeholder || label}
            aria-expanded={shown}
            aria-controls={`${id}-l`}
            aria-autocomplete="list"
            aria-activedescendant={shown && at >= 0 && hits[at] ? `${id}-${at}` : undefined}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={placeholder}
            tabIndex={isOpen ? 0 : -1}
            value={query}
            onChange={(e) => type(e.target.value)}
          />
          <span className="cwtl-n" aria-hidden="true">
            {count}
          </span>
        </div>
      </div>
      <div className="cwtl-peek" aria-hidden="true" onClick={() => openNow("pointer")}>
        <span className="cwtl-lab">{label}</span>
        {hint ? <kbd className="cwtl-kc">{hint}</kbd> : null}
      </div>
      <span className="cwtl-lip" />
      <span className="cwtl-c2" aria-hidden="true" />
      <span className="cwtl-col" aria-hidden="true" />
      <button
        ref={eye}
        type="button"
        className="cwtl-eye"
        aria-label={isOpen ? words.close : label}
        aria-expanded={isOpen}
        aria-controls={`${id}-l`}
        aria-keyshortcuts={keys}
        onClick={(e) => (isOpen ? closeNow(e.detail === 0) : openNow(e.detail === 0 ? "keyboard" : "pointer"))}
      >
        {icon ?? <Search />}
      </button>
      <div ref={sheet} className="cwtl-sheet" data-shown={shown || undefined} onPointerDown={(e) => e.preventDefault()}>
        <ul ref={list} id={`${id}-l`} className="cwtl-list" role="listbox" aria-label={words.results}>
          <li ref={highlight} className="cwtl-hl" role="none" aria-hidden="true">
            <span className="cwtl-ret">
              <Return />
            </span>
          </li>
          {view.hits.length ? (
            view.hits.map((it, i) => {
              const head = it.group && it.group !== view.hits[i - 1]?.group ? it.group : null
              const body = (
                <>
                  <span className="cwtl-t">
                    <Marked text={it.label} q={view.q} />
                  </span>
                  {showDescriptions && it.description ? <span className="cwtl-d">{it.description}</span> : null}
                </>
              )
              const row = {
                ref: (el: HTMLElement | null) => {
                  rows.current[i] = el
                },
                className: "cwtl-row",
                tabIndex: -1,
                onPointerMove: () => {
                  viaKeys.current = false
                  if (at !== i) setActive(i)
                },
              }
              return [
                head ? (
                  <li key={`g-${head}`} className="cwtl-gt" role="presentation">
                    {head}
                  </li>
                ) : null,
                <li key={`r${i}`} id={`${id}-${i}`} role="option" aria-selected={i === at}>
                  {it.href ? (
                    <a
                      {...row}
                      href={it.href}
                      target={it.target}
                      rel={it.target === "_blank" ? "noopener" : undefined}
                      onClick={(e) => {
                        if (!choose(i, e, false)) e.preventDefault()
                      }}
                    >
                      {body}
                    </a>
                  ) : (
                    <div {...row} onClick={() => choose(i)}>
                      {body}
                    </div>
                  )}
                </li>,
              ]
            })
          ) : (
            <li className="cwtl-empty" role="presentation">
              <span className="cwtl-t">{words.empty.replace("{q}", view.q.trim())}</span>
              {words.emptyHint ? <span className="cwtl-d">{words.emptyHint}</span> : null}
            </li>
          )}
        </ul>
      </div>
      <span className="cwtl-sr" role="status" aria-live="polite">
        {live}
      </span>
    </div>
  )
}

export default TelescopeSearch
