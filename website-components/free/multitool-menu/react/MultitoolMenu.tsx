"use client"

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react"

// A nav menu on one key whose links swing out from its rivet as a fan of plates, like the blades of a
// pocket tool. One spring writes a single variable, --p, and the plates' geometry is worked out from it in
// CSS, so the server can render an open menu in its final state. Where a fan won't fit, the same links drop as
// a plain list.

export interface MultitoolMenuItem {
  label: string
  href?: string
  /** A stable id for current and onSelect. Defaults to the href, then the label. */
  id?: string
  /** A 15px icon, e.g. a Radix icon (radix-ui.com/icons) or an inline svg that uses currentColor. */
  icon?: ReactNode
  /** A short line under the label. Shown in the list; read out in the fan. */
  description?: string
  target?: string
  rel?: string
  /** Runs when the link is picked. */
  onSelect?: () => void
}

/** Every colour the menu paints. Any CSS colour; a part left out follows its base token. */
export interface MultitoolMenuColors {
  surface: string
  sunk: string
  ink: string
  /** The Menu key's face. */
  key: string
  /** The Menu key's text. */
  keyInk: string
  /** The pivot dot on the key. */
  rivet: string
  /** A plate's face. */
  plate: string
  /** A plate's face when it lights up under the pointer. */
  plateLit: string
  /** The links' text. */
  label: string
  icon: string
  description: string
  /** The dot after the current page's link. */
  current: string
  /** The panel behind the plain list. */
  panel: string
  /** The well a pointed-at row sinks into, in the plain list. */
  hover: string
  /** The keyboard focus ring. */
  focus: string
}

export interface MultitoolMenuLabels {
  /** The nav's name for screen readers. */
  nav?: string
}

export interface MultitoolMenuProps {
  /** The links, in order. Five reads best. */
  items?: MultitoolMenuItem[]
  /** The key's text. */
  label?: ReactNode
  /** The id, href or label of the page you're on: it gets aria-current and a small dot. */
  current?: string
  labels?: MultitoolMenuLabels
  showIcons?: boolean
  /** Show the short lines under the labels in the plain list. */
  showDescriptions?: boolean
  /** Which way the plates fan out. Left suits a key on the right of a header. */
  side?: "left" | "right"
  /** Fan where it fits, or always fan, or always the plain list. */
  layout?: "auto" | "fan" | "list"
  /** A plate's length in px, from the key's end. Shorter when its box is narrower. */
  length?: number
  /** The first plate's angle in degrees, down from the key's line. */
  startAngle?: number
  /** Degrees from the first plate to the last; the rest share it evenly. */
  spread?: number
  /** The plain list's narrowest width in px. */
  listWidth?: number
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<MultitoolMenuColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<MultitoolMenuColors>
  /** The list panel's corner radius in px. Plates, rows and the key follow (minus the gap), so they stay concentric. */
  radius?: number
  /** Space in px between the list panel's edge and its rows. */
  padding?: number
  /** Font family. Default: the page's font. */
  font?: string
  /** Depth of the shadows: 0 flat, 1 default, 2 deeper. */
  shadow?: number
  /** The finish: "pearl" (default) has the sheen and soft shadows, "soft" keeps a little of both, "flat" has neither, for flat sites. */
  finish?: "pearl" | "soft" | "flat"
  /** Corner radius in px of the Menu key. Default: follows the corners. 999 makes it round. */
  controlRadius?: number
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  /** Fold the fan after a link is picked. */
  closeOnSelect?: boolean
  /** One firm tap as the blades reach their angles, a lighter one as they fold home. Nothing plays before the visitor’s first press. */
  sound?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** A link was picked. Return false to stay on the page, e.g. for client-side routing. */
  onSelect?: (item: MultitoolMenuItem) => void | boolean
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

// The motion curves every Clickworks work shares: OUT for presses and fades, GLIDE for things that travel,
// HOVER for colour under the pointer.
const OUT = "cubic-bezier(.23,1,.32,1)"
const GLIDE = "cubic-bezier(.32,.72,0,1)"
const HOVER = "cubic-bezier(.25,.46,.45,.94)"
// Durations and delays scale with the speed prop through --cw-time.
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

// Each part's colour key and the token it follows by default. --cwl-* sets it in light, --cwd-* in dark.
const PARTS = "rivet:_pin plate:_surface plateLit:_lift label:_ink icon:t2 description:t2 current:t3 panel:_surface hover:_sunk focus:_ink"
const parts = (m: string) =>
  PARTS.split(" ")
    .map((part) => {
      const [key, token] = part.split(":")
      return `--_${key}:var(--cw${m}-${key},var(--${token}))`
    })
    .join(";")

const DARK = `
  --_surface:var(--cwd-surface,var(--cw-surface,#1E1F23));
  --_sunk:var(--cwd-sunk,var(--cw-sunk,#17181B));
  --_ink:var(--cwd-ink,var(--cw-ink,#F2F3F5));
  --_key:var(--cwd-key,var(--cw-key,#2A2B30));
  --_key-ink:var(--cwd-keyInk,var(--cw-key-ink,#F5F5F3));
  --_lift:color-mix(in oklab,var(--cw-lift,#3A3B41) calc(var(--_sheen) * 100%),var(--_surface));
  --_rim:color-mix(in oklab,var(--cw-rim,rgb(255 255 255 / .08)) calc(var(--_sheen) * 100%),transparent);
  --_edge:var(--cw-edge,rgb(255 255 255 / .1));
  --_shadow:var(--cw-shadow,0 0 0);
  --_k:calc(var(--cw-k,4) * var(--cw-depth,1));
  --_shade:#000;--_shade-k:3;
  --_plate-rim:color-mix(in oklab,var(--_plate) 70%,#000);--_plate-foot:var(--_plate);--_plate-top:color-mix(in oklab,var(--_plate) 88%,#fff);
  --_blade-edge:inset 0 1px 0 rgb(255 255 255 / calc(.12 * var(--_sheen))),inset 0 0 0 .5px rgb(255 255 255 / .05);
  --_drop:0 0 0 1px rgb(0 0 0 / calc(.4 * var(--cw-depth,1))),0 1px 2px rgb(0 0 0 / calc(.35 * var(--cw-depth,1))),0 6px 14px -6px rgb(0 0 0 / calc(.5 * var(--cw-depth,1)));
  ${parts("d")}`

// The plain list: under the key in a box too narrow for the fan.
const LIST = (scope: string) => `
${scope} .cwmt-list{inset:auto;top:calc(100% + 8px);right:0;display:grid;gap:2px;min-width:max(100%,var(--_list-width,224px));width:max-content;max-width:min(320px,100cqw);padding:var(--_pad);border-radius:var(--_radius);--_pearl-base:var(--_panel);background:var(--pearl);box-shadow:var(--d3);pointer-events:auto;transform-origin:top right;opacity:0;transform:translateY(-4px) scale(.98);visibility:hidden;transition:opacity ${T(0.14)} ${OUT},transform ${T(0.14)} ${OUT},visibility 0s linear ${T(0.14)}}
${scope}[data-side=right] .cwmt-list{right:auto;left:0;transform-origin:top left}
${scope}[data-open] .cwmt-list{opacity:1;transform:none;visibility:visible;transition:opacity ${T(0.22)} ${OUT},transform ${T(0.22)} ${GLIDE}}
${scope} .cwmt-plate{position:relative;inset:auto;width:auto;height:auto;transform:none}
${scope} .cwmt-face{pointer-events:auto;position:relative;inset:auto;width:auto;border-radius:var(--r2);font-size:14px}
${scope} .cwmt-face::before{content:none}
${scope} .cwmt-blade{position:relative;inset:auto;min-height:40px;padding:8px 12px;gap:12px;border:0;background:none;box-shadow:none;justify-content:flex-start;transform:none}
${scope} .cwmt-lit{background:var(--_hover);box-shadow:var(--sunk);opacity:0;transition:opacity ${T(0.28)} ${HOVER}}
${scope} .cwmt-face[data-lit] .cwmt-lit{opacity:1;transition-duration:${T(0.15)}}
${scope} :is(.cwmt-ic,.cwmt-tx,.cwmt-cur){opacity:1}
${scope} .cwmt-ic{align-self:start;margin-top:2px}
${scope} .cwmt-tx{max-width:none}
${scope} .cwmt-cur{align-self:start;margin-top:7px}
${scope} .cwmt-d{position:static;width:auto;height:auto;clip-path:none;white-space:normal}
`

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

const CSS = `${guard("cwmt")}
.cwmt{
  --_surface:var(--cwl-surface,var(--cw-surface,#FFFFFF));
  --_sunk:var(--cwl-sunk,var(--cw-sunk,#E9EBEF));
  --_ink:var(--cwl-ink,var(--cw-ink,#111214));
  --_key:var(--cwl-key,var(--cw-key,#17171A));
  --_key-ink:var(--cwl-keyInk,var(--cw-key-ink,#F5F5F3));
  --_sheen:var(--cw-sheen,1);
  --_lift:color-mix(in oklab,var(--cw-lift,#FFFFFF) calc(var(--_sheen) * 100%),var(--_surface));
  --_rim:color-mix(in oklab,var(--cw-rim,rgb(255 255 255 / .95)) calc(var(--_sheen) * 100%),transparent);
  --_edge:var(--cw-edge,rgb(17 18 20 / .12));
  --_shade:var(--_ink);--_shade-k:1;
  --_radius:var(--cw-radius,16px);
  --_pad:var(--cw-pad,8px);
  --_shadow:var(--cw-shadow,30 45 80);
  --_k:calc(var(--cw-k,1) * var(--cw-depth,1));
  --_pin:#FFFFFF;--_blade-edge:0 0 0 0 transparent;
  --_plate-rim:color-mix(in oklab,var(--_plate) 82%,#7C8499);--_plate-foot:color-mix(in oklab,var(--_plate) 97%,#8090B0);--_plate-top:color-mix(in oklab,var(--_plate) 60%,#fff);
  --_drop:0 0 0 .5px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 1px 2px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 4px 12px -2px rgb(var(--_shadow) / calc(.05 * var(--_k))),0 16px 32px -16px rgb(var(--_shadow) / calc(.1 * var(--_k)));
  --t2:color-mix(in oklab,var(--_ink) 70%,var(--_surface));
  --t3:color-mix(in oklab,var(--_ink) 50%,var(--_surface));
  ${parts("l")}}
.cwmt[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwmt[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwmt[data-theme=auto]{${DARK}}
.cwmt{--r2:clamp(0px,calc(var(--_radius) - var(--_pad)),16px);--_ring:color-mix(in oklab,var(--_focus) 28%,transparent);
  --d3:inset 0 1px 0 var(--_rim),0 0 0 .5px var(--_edge),var(--_drop);
  --sunk:inset 0 1px 1.5px rgb(var(--_shadow) / calc(.09 * var(--_k))),inset 0 0 0 1px color-mix(in oklab,var(--_ink) 3%,transparent),0 1px 0 var(--_rim);
  /* From the spring's progress --p: how far the plates have slid out of the key, how much shadow they cast,
     and how far they have turned. The two overlap, so it reads as one turn. --_words: a
     link's words come up as its blade clears the one above, so no letter is ever cut. */
  --_ext-left:clamp(0,calc(1 - var(--p,0) / .62),1);
  --_ext:calc(1 - var(--_ext-left) * var(--_ext-left) * 1.15 / (var(--_ext-left) + .15));
  --_shadow-in:clamp(0,calc((var(--p,0) - .12) / .3),1);
  --_swing-raw:clamp(0,calc((var(--p,0) - .12) / .88),1.5);
  --_swing:calc(var(--_swing-raw) * var(--_swing-raw) * 1.15 / (var(--_swing-raw) + .15));
  --_words:clamp(0,calc((var(--_swing) - .66) / .3),1);
  --_len:min(var(--_length,252px),100cqw);
  container:cwmt / inline-size;contain-intrinsic-inline-size:240px;display:flex;justify-content:flex-end;min-width:0;color:var(--_ink);text-align:start;font-family:inherit;-webkit-font-smoothing:antialiased}
.cwmt[data-side=right]{justify-content:flex-start}
.cwmt *{box-sizing:border-box}
.cwmt:not([data-live]) *{transition:none!important}
.cwmt .cwmt-list{--pearl:radial-gradient(120% 70% at 24% 0%,color-mix(in oklab,var(--_lift) 90%,transparent),transparent 58%),linear-gradient(180deg,color-mix(in oklab,var(--_pearl-base),var(--_lift) 75%),var(--_pearl-base) 60%,color-mix(in oklab,var(--_pearl-base),var(--_ink) 2.5%))}
.cwmt-a{position:relative;z-index:30;display:inline-flex;flex:none;max-width:100%}
.cwmt .cwmt-key{appearance:none;border:0;margin:0;position:relative;z-index:1;display:inline-flex;align-items:center;max-width:100%;height:40px;padding:0 38px 0 18px;border-radius:var(--cw-control-radius,14px);font:inherit;font-size:14px;font-weight:500;line-height:1;letter-spacing:-.005em;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;
  color:var(--_key-ink);background:linear-gradient(180deg,color-mix(in oklab,var(--_key),white calc(16% * var(--_sheen))) 0%,var(--_key) 55%,color-mix(in oklab,var(--_key),black calc(12% * var(--_sheen))) 100%);
  box-shadow:inset 0 1px 0 rgb(255 255 255 / calc(.22 * var(--_sheen))),inset 0 0 0 1px rgb(255 255 255 / calc(.07 * var(--_sheen))),0 0 0 1px color-mix(in oklab,var(--_key),black 20%),0 1px 1px rgb(var(--_shadow) / calc(.12 * var(--_k))),0 8px 18px -8px rgb(var(--_shadow) / calc(.5 * var(--_k)));
  outline:3px solid transparent;outline-offset:0;transition:transform ${T(0.2)} ${OUT},filter ${T(0.32)} ${HOVER},outline-color ${T(0.12)} ${OUT}}
.cwmt[data-side=right] .cwmt-key{padding:0 18px 0 38px}
@media (hover:hover) and (pointer:fine){.cwmt .cwmt-key:hover{filter:brightness(1.12);transition-duration:${T(0.2)},${T(0.15)},${T(0.12)}}}
.cwmt .cwmt-key:active{transform:translateY(1px);transition-duration:${T(0.1)},${T(0.15)},${T(0.12)}}
.cwmt .cwmt-key{will-change:filter}
.cwmt .cwmt-key:focus-visible{outline-color:var(--_ring)}
:root[data-cw-hand] .cwmt{--_ring:transparent}
.cwmt-kl{overflow:hidden;text-overflow:ellipsis}
/* The rivet: the domed pin every plate turns on. */
.cwmt-rv{position:absolute;top:50%;right:16px;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle at 35% 30%,var(--_rivet) 0 18%,color-mix(in oklab,var(--_rivet) 75%,#9CA1AA) 45%,color-mix(in oklab,var(--_rivet) 45%,#80858F) 100%);
  box-shadow:0 0 0 .5px rgb(0 0 0 / .35),0 1px 1px rgb(0 0 0 / .4)}
.cwmt[data-side=right] .cwmt-rv{right:auto;left:16px}
.cwmt-list{position:absolute;inset:0;z-index:0;margin:0;padding:0;list-style:none;pointer-events:none}
.cwmt .cwmt-plate{position:absolute;top:1px;right:0;width:var(--_len);height:38px;margin:0;padding:0;max-width:none;list-style:none;z-index:var(--z);transform-origin:calc(100% - 19px) 50%;transform:rotate(calc(var(--a) * var(--_swing) * -1deg))}
.cwmt[data-side=right] .cwmt-plate{right:auto;left:0;transform-origin:19px 50%;transform:rotate(calc(var(--a) * var(--_swing) * 1deg))}
.cwmt:not([data-open]):not([data-moving]) .cwmt-plate{visibility:hidden}
/* The link itself stands still: it is only the place that answers the pointer, as wide as its share of the fan, from where the
   blades are far enough apart to be told from each other, so a blade that slides out never moves away from under the hand. */
.cwmt .cwmt-face{appearance:none;margin:0;padding:0;border:0;background:none;box-shadow:none;position:absolute;top:0;bottom:0;right:0;width:calc(38px + (var(--_len) - 38px) * var(--_ext));max-width:none;display:block;border-radius:999px;
  font:inherit;font-size:15px;font-weight:500;line-height:20px;letter-spacing:-.005em;text-align:start;white-space:nowrap;color:var(--_label);text-decoration:none;cursor:pointer;outline:none;pointer-events:none;-webkit-tap-highlight-color:transparent;-webkit-user-drag:none;transition:none}
.cwmt[data-side=right] .cwmt-face{right:auto;left:0}
.cwmt[data-open] .cwmt-face::before{pointer-events:auto}
.cwmt-face::before{content:"";position:absolute;right:19px;left:0;top:50%;height:calc((var(--_len) - 19px) * var(--w,0) * 2);transform:translateY(-50%);--_in:calc(64px / (var(--_len) - 19px));clip-path:polygon(calc(100% - 100% * var(--_in)) calc(50% - 50% * var(--_in)),0 0,0 100%,calc(100% - 100% * var(--_in)) calc(50% + 50% * var(--_in)))}
.cwmt[data-side=right] .cwmt-face::before{right:0;left:19px;clip-path:polygon(calc(100% * var(--_in)) calc(50% - 50% * var(--_in)),100% 0,100% 100%,calc(100% * var(--_in)) calc(50% + 50% * var(--_in)))}
.cwmt-blade{position:absolute;inset:0;display:flex;align-items:center;gap:8px;padding:0 min(20px,50% - 1px);overflow:hidden;border-radius:inherit;
  /* --_hl, how far the blade is pulled out, and --_dim, how quiet its label is, come from two springs of its own. */
  --_hl:0;--_dim:0;transform:translateX(calc(var(--_hl) * -8px));
  /* A white blade with a rim that darkens toward its lower edge, and cool layered shadows that only arrive once
     the plates have slid out of the key, and grow when a blade is pulled out under the pointer. */
  border:1px solid transparent;
  background:linear-gradient(180deg,var(--_plate) 0%,var(--_plate-foot) 100%) padding-box,linear-gradient(180deg,var(--_plate-top) 0%,var(--_plate-rim) 100%) border-box;
  box-shadow:var(--_blade-edge),0 1px 1.5px rgb(var(--_shadow) / calc(.07 * var(--_k) * var(--_shadow-in))),0 calc(10px + var(--_hl) * 6px) calc(26px + var(--_hl) * 12px) -12px rgb(var(--_shadow) / calc((.26 + var(--_hl) * .1) * var(--_k) * var(--_shadow-in)));
  transition:scale ${T(0.16)} ${OUT}}
.cwmt[data-side=right] .cwmt-blade{justify-content:flex-end;transform:translateX(calc(var(--_hl) * 8px))}
.cwmt-face:active .cwmt-blade{scale:.98}
.cwmt-blade::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:inset 0 0 0 3px var(--_ring);transition:opacity ${T(0.12)} ${OUT}}
.cwmt-face:focus-visible .cwmt-blade::after{opacity:1}
.cwmt-lit{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--_hl);background:linear-gradient(180deg,var(--_plateLit),color-mix(in oklab,var(--_plateLit),var(--_plate) 15%));box-shadow:inset 0 1px 0 var(--_rim)}
.cwmt-ic,.cwmt-tx,.cwmt-cur{opacity:calc(var(--_words) * (1 - var(--_dim) * .55))}
.cwmt-ic{position:relative;display:grid;place-items:center;flex:none;width:15px;height:15px;color:var(--_icon)}
.cwmt-ic>svg{width:15px;height:15px}
.cwmt-tx{position:relative;display:grid;min-width:0;max-width:calc(var(--_len) - 80px)}
.cwmt-l{overflow:hidden;text-overflow:ellipsis}
.cwmt-d{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;font-size:12.5px;font-weight:400;line-height:18px;letter-spacing:0;color:var(--_description);text-wrap:pretty}
.cwmt-cur{position:relative;flex:none;width:6px;height:6px;border-radius:50%;background:var(--_current)}
${LIST(".cwmt[data-mode=list]")}
@container cwmt (width < 240px){${LIST(".cwmt[data-layout=auto]")}}
@supports (corner-shape:squircle){.cwmt .cwmt-key{corner-shape:squircle;border-radius:calc(var(--cw-control-radius,14px) * 1.3)}.cwmt-list{corner-shape:squircle}.cwmt[data-mode=list] .cwmt-face{corner-shape:squircle}.cwmt-blade,.cwmt-lit,.cwmt-blade::after{corner-shape:inherit}@container cwmt (width < 240px){.cwmt[data-layout=auto] .cwmt-face{corner-shape:squircle!important}}}
@media (prefers-reduced-motion:reduce){.cwmt .cwmt-list,.cwmt .cwmt-key:active,.cwmt .cwmt-blade{transform:none}.cwmt-face:active .cwmt-blade{scale:none}}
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

// A menu opened from code before any press stays quiet.
const mtReady = () => {
  if (navigator.userActivation?.hasBeenActive) warm()
}
const mtPlay = (name: "seat" | "home") => {
  mtReady()
  bead(name === "seat" ? { w: 0.64 } : { w: 0.5, out: true })
}

const ITEMS: MultitoolMenuItem[] = [
  { label: "Books", href: "#books" },
  { label: "Evenings", href: "#evenings" },
  { label: "Gift cards", href: "#gift-cards" },
  { label: "Journal", href: "#journal" },
  { label: "Visit", href: "#visit" },
]

type Look = Pick<MultitoolMenuProps, "colors" | "darkColors" | "radius" | "controlRadius" | "padding" | "font" | "shadow" | "finish" | "speed">

/** The look props as inline variables on the root. Anything left out keeps the --cw-* tokens. */
function lookStyle(p: Look, style?: CSSProperties) {
  const vars: Record<string, string | number> = {}
  for (const [key, v] of Object.entries(p.colors ?? {})) if (v) vars[`--cwl-${key}`] = v
  for (const [key, v] of Object.entries(p.darkColors ?? {})) if (v) vars[`--cwd-${key}`] = v
  if (p.radius != null) vars["--cw-radius"] = `${p.radius}px`
  if (p.controlRadius != null) vars["--cw-control-radius"] = `${p.controlRadius}px`
  if (p.finish === "flat") Object.assign(vars, { "--cw-sheen": 0, "--cw-depth": 0 })
  if (p.finish === "soft") Object.assign(vars, { "--cw-sheen": 0.4, "--cw-depth": 0.45 })
  if (p.padding != null) vars["--cw-pad"] = `${p.padding}px`
  if (p.font) vars.fontFamily = p.font
  if (p.shadow != null) vars["--cw-depth"] = p.shadow
  if (p.speed != null) vars["--cw-time"] = p.speed > 0 ? 1 / p.speed : 0
  return { ...vars, ...style } as CSSProperties
}

/** A value on its way somewhere, with no overshoot. pace is how quickly it gets there. */
type Glide = { x: number; v: number; to: number }
const glide = (g: Glide, pace: number, dt: number) => {
  const far = g.x - g.to
  const b = g.v + pace * far
  const e = Math.exp(-pace * dt)
  g.x = g.to + (far + b * dt) * e
  g.v = (g.v - pace * b * dt) * e
  if (Math.abs(g.x - g.to) > 0.001 || Math.abs(g.v) > 0.01) return true
  g.x = g.to
  g.v = 0
  return false
}

const idOf = (item: MultitoolMenuItem) => item.id ?? item.href ?? item.label
const px = (value?: number) => (value == null ? undefined : `${value}px`)

export function MultitoolMenu({
  items = ITEMS,
  label = "Menu",
  current = "#books",
  labels,
  showIcons = true,
  showDescriptions = true,
  side = "left",
  layout = "auto",
  length,
  startAngle = 12,
  spread = 48,
  listWidth,
  colors,
  darkColors,
  radius,
  padding,
  font,
  shadow,
  finish,
  controlRadius,
  speed,
  closeOnSelect = true,
  sound = true,
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  theme = "auto",
  className,
  style,
}: MultitoolMenuProps) {
  const [chosen, setChosen] = useState(defaultOpen)
  const isOpen = open ?? chosen
  const [hot, setHot] = useState(-1)
  // The spring's start, fixed for the root's life. After the first frame only the spring writes --p.
  const [startProgress] = useState(() => (isOpen ? "1" : "0"))
  const id = useId()
  const root = useRef<HTMLElement>(null)
  const keyEl = useRef<HTMLButtonElement>(null)
  const faces = useRef<(HTMLElement | null)[]>([])
  const spring = useRef({ p: +startProgress, v: 0, raf: 0, t: 0 })
  const inputKind = useRef("mouse")
  useEffect(hand, [])
  const focusAt = useRef(-1)
  const leaveTimer = useRef(0)
  // Each blade has two springs of its own: how far it is pulled out, and how quiet its label is.
  const pull = useRef({ blades: [] as { lift: Glide; dim: Glide }[], at: -1, raf: 0, t: 0 }).current
  const count = items.length
  const step = count > 1 ? spread / (count - 1) : 0

  const setOpen = (next: boolean) => {
    if (next === isOpen) return
    if (open === undefined) setChosen(next)
    onOpenChange?.(next)
  }
  const close = (refocus: boolean) => {
    setOpen(false)
    setHot(-1)
    if (refocus) keyEl.current?.focus({ preventScroll: true })
  }
  const openAt = (index: number) => {
    focusAt.current = index
    setHot(index)
    if (isOpen) faces.current[index]?.focus({ preventScroll: true })
    else setOpen(true)
  }

  const drawPull = () =>
    pull.blades.forEach(({ lift, dim }, i) => {
      const blade = faces.current[i]?.firstElementChild as HTMLElement | null | undefined
      blade?.style.setProperty("--_hl", lift.x.toFixed(4))
      blade?.style.setProperty("--_dim", dim.x.toFixed(4))
    })
  const stepPull = (now: number) => {
    const rate = speed ?? 1
    const dt = rate > 0 ? (Math.min(0.032, Math.max(0, (now - pull.t) / 1000)) * rate) : 1
    pull.t = now
    let busy = false
    for (const { lift, dim } of pull.blades) {
      busy = glide(lift, 18, dt) || busy
      busy = glide(dim, 15, dt) || busy
    }
    drawPull()
    pull.raf = busy ? requestAnimationFrame(stepPull) : 0
  }
  const wakePull = () => {
    if (pull.raf) return
    pull.t = performance.now()
    pull.raf = requestAnimationFrame(stepPull)
  }
  /** Pulls one blade out and quiets the other labels. -1 lets them all go. */
  const reach = (index: number) => {
    if (pull.at === index && (index < 0 || pull.blades[index]?.lift.to === 1)) return
    pull.at = index
    for (let i = 0; i < count; i++) {
      const blade = (pull.blades[i] ??= { lift: { x: 0, v: 0, to: 0 }, dim: { x: 0, v: 0, to: 0 } })
      blade.lift.to = i === index ? 1 : 0
      blade.dim.to = index >= 0 && i !== index ? 1 : 0
    }
    wakePull()
  }
  /** The blade starts home at once, from where it is, without carrying its speed outward. */
  const release = () => {
    const lift = pull.blades[pull.at]?.lift
    if (!lift) return
    lift.to = 0
    lift.v = Math.min(lift.v, 0)
    wakePull()
  }

  // Transitions switch on after the first frame, so nothing eases in on load or on a theme change while mounting.
  useEffect(() => {
    const el = root.current
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => el?.setAttribute("data-live", "")))
    return () => cancelAnimationFrame(raf)
  }, [])

  // One spring for the whole fan, which keeps its speed when turned around. On the way out it is a touch
  // underdamped, for the detent (about 1% past, settled in about 0.75s). On the way home it is critically
  // damped and a little quicker (about 0.5s). Both are unhurried, so the fan reads as a turning object.
  useEffect(() => {
    const el = root.current
    const state = spring.current
    const target = isOpen ? 1 : 0
    if (!isOpen) reach(-1)
    if (!el) return
    const stiffness = isOpen ? 160 : 450
    const damping = 2 * Math.sqrt(stiffness) * (isOpen ? 0.82 : 1)
    const rate = speed ?? 1
    if (sound) mtReady()
    const write = () => el.style.setProperty("--p", state.p.toFixed(4))
    if (rate <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches || (state.p === target && !state.v)) {
      if (sound && state.p !== target) mtPlay(isOpen ? "seat" : "home")
      state.p = target
      state.v = 0
      write()
      el.removeAttribute("data-moving")
      return
    }
    // The click comes once per move: when the blades first reach their angles, or when they are home.
    let heard = false
    el.setAttribute("data-moving", "")
    state.t = performance.now()
    const tick = (now: number) => {
      const dt = (Math.min(0.032, Math.max(0, (now - state.t) / 1000)) * rate) / 4
      state.t = now
      for (let i = 0; i < 4; i++) {
        state.v += (-stiffness * (state.p - target) - damping * state.v) * dt
        state.p += state.v * dt
      }
      const done = Math.abs(state.p - target) < 5e-4 && Math.abs(state.v) < 5e-3
      if (sound && !heard && (isOpen ? state.p >= 1 : state.p < 0.02)) {
        heard = true
        mtPlay(isOpen ? "seat" : "home")
      }
      if (done) {
        state.p = target
        state.v = 0
        el.removeAttribute("data-moving")
      }
      write()
      if (!done) state.raf = requestAnimationFrame(tick)
    }
    state.raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(state.raf)
  }, [isOpen, speed, sound])

  // A menu opened from the keyboard puts focus on its first or last link.
  useEffect(() => {
    if (!isOpen) return
    const index = focusAt.current
    focusAt.current = -1
    if (index >= 0) faces.current[index]?.focus({ preventScroll: true })
  }, [isOpen])

  // A press anywhere else folds it.
  useEffect(() => {
    if (!isOpen) return
    const pressAway = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener("pointerdown", pressAway, true)
    return () => document.removeEventListener("pointerdown", pressAway, true)
  })

  useEffect(
    () => () => {
      clearTimeout(leaveTimer.current)
      cancelAnimationFrame(pull.raf)
      pull.raf = 0
    },
    [],
  )

  const onToggleKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") openAt(0)
    else if (e.key === "ArrowUp") openAt(count - 1)
    else if (e.key === "Escape" && isOpen) close(true)
    else {
      if (e.key === "Enter" || e.key === " ") inputKind.current = "key"
      return
    }
    e.preventDefault()
  }

  const onListKey = (e: KeyboardEvent) => {
    const index = faces.current.indexOf(document.activeElement as HTMLElement)
    const target = { ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1, Home: 0, End: count - 1 }[e.key]
    if (e.key === "Escape") close(true)
    else if (target !== undefined && count) {
      const next = (target + count) % count
      setHot(next)
      faces.current[next]?.focus({ preventScroll: true })
    } else return
    e.preventDefault()
  }

  const pick = (item: MultitoolMenuItem, e: MouseEvent) => {
    if (onSelect?.(item) === false) e.preventDefault()
    item.onSelect?.()
    // Focus goes back to the key only if it was in the menu: a keyboard pick, or a click that focused the link.
    if (closeOnSelect) close(!!root.current?.contains(document.activeElement))
  }

  // A blade answers at once and goes home at once. Only the other labels wait a moment before they come back, so
  // moving from one blade to the next never blinks.
  const point = (i: number) => {
    clearTimeout(leaveTimer.current)
    reach(i)
    if (hot !== i) setHot(i)
  }
  const away = () => {
    release()
    clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => {
      reach(-1)
      setHot(-1)
    }, 90)
  }

  return (
    <nav
      ref={root}
      aria-label={labels?.nav ?? "Main"}
      className={["cwmt", className].filter(Boolean).join(" ")}
      data-theme={theme}
      data-side={side}
      data-layout={layout}
      data-mode={layout === "list" ? "list" : undefined}
      data-open={isOpen || undefined}
      style={lookStyle(
        { colors, darkColors, radius, controlRadius, padding, font, shadow, finish, speed },
        { "--p": startProgress, "--w": count > 1 ? Math.tan((Math.min(12, step / 2) * Math.PI) / 180).toFixed(4) : 0.12, "--_length": px(length), "--_list-width": px(listWidth), ...style } as CSSProperties,
      )}
      onKeyDown={(e) => {
        if (e.key === "Escape" && isOpen) close(true)
      }}
      onBlur={() => {
        // Tabbing out folds it. Focus can pass through the page itself first, so read where it landed a tick later.
        setTimeout(() => {
          const active = document.activeElement
          if (isOpen && document.hasFocus() && active && active !== document.body && !root.current?.contains(active)) close(false)
        })
      }}
    >
      <style {...{ href: "cwmt-css", precedence: "medium" }}>
        {CSS}
      </style>
      <div className="cwmt-a">
        <button
          ref={keyEl}
          type="button"
          className="cwmt-key"
          aria-expanded={isOpen}
          aria-controls={`${id}-l`}
          onPointerEnter={() => {
            clearTimeout(leaveTimer.current)
            reach(-1)
            setHot(-1)
          }}
          onPointerDown={(e) => (inputKind.current = e.pointerType)}
          onKeyDown={onToggleKey}
          onClick={() => {
            const keyed = inputKind.current === "key"
            if (!isOpen && keyed) focusAt.current = 0
            inputKind.current = "mouse"
            setHot(!isOpen && keyed ? 0 : -1)
            setOpen(!isOpen)
          }}
        >
          <span className="cwmt-kl">{label}</span>
          <span className="cwmt-rv" aria-hidden="true" />
        </button>
        <ul id={`${id}-l`} className="cwmt-list" onKeyDown={onListKey} onPointerLeave={away}>
          {items.map((item, i) => {
            const here = !!current && [item.id, item.href, item.label].some((v) => v?.toLowerCase() === String(current).toLowerCase())
            const faceProps = {
              ref: (el: HTMLElement | null) => {
                faces.current[i] = el
              },
              className: "cwmt-face",
              tabIndex: isOpen ? 0 : -1,
              "aria-current": here ? ("page" as const) : undefined,
              "data-lit": hot === i || undefined,
              onPointerMove: (e: { pointerType: string }) => e.pointerType !== "touch" && point(i),
              // a finger lights the blade it presses
              onPointerDown: () => point(i),
              onPointerCancel: away,
              onPointerLeave: away,
              onFocus: (e: { currentTarget: HTMLElement }) => e.currentTarget.matches(":focus-visible") && point(i),
              onBlur: away,
              onClick: (e: MouseEvent) => pick(item, e),
            }
            const body = (
              <span className="cwmt-blade">
                <span className="cwmt-lit" aria-hidden="true" />
                {showIcons && item.icon ? <span className="cwmt-ic">{item.icon}</span> : null}
                <span className="cwmt-tx">
                  <span className="cwmt-l">{item.label}</span>
                  {showDescriptions && item.description ? <span className="cwmt-d">{item.description}</span> : null}
                </span>
                {here ? <span className="cwmt-cur" aria-hidden="true" /> : null}
              </span>
            )
            return (
              <li key={idOf(item)} className="cwmt-plate" style={{ "--a": startAngle + i * step, "--z": count - i } as CSSProperties}>
                {item.href ? (
                  <a href={item.href} target={item.target} rel={item.rel} {...faceProps}>
                    {body}
                  </a>
                ) : (
                  <button type="button" {...faceProps}>
                    {body}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

export default MultitoolMenu
