"use client"

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react"
import { openStatus, mins, wall, type FoldedMapStatus, type WeekHours } from "../core/hours"
import { FoldMap, type MapOptions } from "../core/map"
import type { FoldedMapStreets } from "../core/streets"

export { openStatus }
export type { FoldedMapStatus, FoldedMapStreets, WeekHours }

// Where to find a business, as a folded paper map. The cover has its name, whether it's open right now and its
// address. Open it and it unfolds over the page; tap a street and a pen draws the walk to the door, with the minutes.

export interface FoldedMapWalk {
  minutes: number
  metres: number
  from: { lat: number; lng: number }
}

/** Every colour it paints. Any CSS colour; a part left out keeps its default or follows its base token. */
export interface FoldedMapColors {
  /** The sheet, and the map's margins. */
  paper: string
  land: string
  building: string
  green: string
  water: string
  road: string
  /** Footpaths. */
  path: string
  /** The business's name and the hint under the map. */
  ink: string
  /** The address and the map's credit. */
  soft: string
  /** Street names. */
  street: string
  /** Names printed on wide water. */
  canal: string
  /** The ring, the walk and its minutes. */
  pen: string
  cover: string
  /** The city on the cover, in varnish. */
  coverCity: string
  coverInk: string
  coverStrip: string
  coverText: string
  coverSoft: string
  coverPen: string
  /** Open the map. */
  key: string
  keyText: string
  /** Directions. */
  button: string
  buttonText: string
  /** The buttons' hairline. */
  edge: string
  /** What the page fades to behind the open map. */
  veil: string
  focus: string
}

export interface FoldedMapLabels {
  open?: string
  fold?: string
  directions?: string
  /** On the cover. {time} fills in, and {day} where the change is on another day. */
  openUntil?: string
  closesSoon?: string
  opensAt?: string
  opensOn?: string
  tomorrow?: string
  alwaysOpen?: string
  closed?: string
  /** Under the map, and the same on a phone. */
  hint?: string
  hintShort?: string
  /** For screen readers: the map itself, once it's open, once it's folded, and a walk. {name} and {minutes} fill in. */
  map?: string
  opened?: string
  folded?: string
  walk?: string
}

export interface FoldedMapProps {
  /** The business's name. */
  name?: string
  /** The address, one line each. The cover has room for three. */
  address?: string[]
  /** Opening hours: "HH:MM" ranges per day. Two ranges make a split day; an end before its start runs past midnight; null is closed. Leave it out for no status. */
  hours?: WeekHours
  /** The business's IANA time zone, like "Europe/London", so visitors anywhere see its real state. */
  timeZone?: string
  /** The streets around the door: the file tools/streets.mjs writes, as its address on your site or imported. Leave it out for a sample in Amsterdam. */
  streets?: string | FoldedMapStreets
  /** The door, for Directions. Default: the point the streets were made for. */
  lat?: number
  lng?: number
  /** A Google Maps place id, for Directions to land on the listing itself. */
  placeId?: string
  /** Which app Directions opens: "auto" is Apple Maps on Apple devices and Google Maps elsewhere. */
  directions?: "auto" | "google" | "apple"
  /** How close to closing the cover says when it closes instead, in minutes. */
  soonMinutes?: number
  /** Time and day format. Default: the visitor's. */
  locale?: string
  hour12?: boolean
  /** Pretend it is this moment, for previews, stills and tests. */
  now?: Date | string | number
  labels?: FoldedMapLabels
  colors?: Partial<FoldedMapColors>
  darkColors?: Partial<FoldedMapColors>
  /** The folded map's width in px. */
  size?: number
  /** Corner radius in px of the buttons. Default 16 squircle, 12 round where squircles aren't supported. */
  radius?: number
  font?: string
  /** How strong the shadow on the page is: 0 none, 1 default, 2 twice. */
  shadow?: number
  /** Paper, and the pen on it. */
  sound?: boolean
  /** How far the cover lifts when it's pointed at: 0 not at all, 0.15 default, 1 all the way open. */
  peek?: number
  /** Motion speed: 1 default, 2 twice as fast, 0.5 half as fast, 0 no motion. */
  speed?: number
  /** The map opened, or folded again. */
  onOpenChange?: (open: boolean) => void
  /** A walk was drawn to the door. */
  onWalk?: (walk: FoldedMapWalk) => void
  /** Directions was pressed: which app, and the link. */
  onDirections?: (app: "google" | "apple", url: string) => void
  /** The open status is first known, or changed. */
  onStatusChange?: (status: FoldedMapStatus) => void
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

const WORDS: Required<FoldedMapLabels> = {
  open: "Open the map",
  fold: "Fold the map",
  directions: "Directions",
  openUntil: "Open until {time}",
  closesSoon: "Closes at {time}",
  opensAt: "Opens at {time}",
  opensOn: "Opens {day} {time}",
  tomorrow: "tomorrow",
  alwaysOpen: "Always open",
  closed: "Closed",
  hint: "Tap where you are to see the walk",
  hintShort: "Tap where you are",
  map: "Street map around {name}. Tap a street, or use the arrow keys, to see the walk from there.",
  opened: "Map open",
  folded: "Map folded",
  walk: "{minutes} min on foot",
}
const SAMPLE_HOURS: WeekHours = { mon: [["12:00", "18:00"]], tue: [["10:00", "18:00"]], wed: [["10:00", "18:00"]], thu: [["10:00", "21:00"]], fri: [["10:00", "18:00"]], sat: [["10:00", "18:00"]], sun: [["12:00", "17:00"]] }
const SAMPLE_ADDRESS = ["Keizersgracht", "Amsterdam"]

const fill = (template: string, vars: Record<string, string>) => template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match)
const isApple = () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)
const never = () => () => {}

/** A link to the door, on foot from where you are once you've said so. */
function directionsUrl(app: "google" | "apple", p: { name: string; address: string[]; door?: [number, number]; placeId?: string; from?: { lat: number; lng: number } }) {
  const where = [p.name, ...p.address].filter(Boolean).join(", ")
  const dest = p.door ? p.door.join(",") : where
  const from = p.from && `${p.from.lat.toFixed(6)},${p.from.lng.toFixed(6)}`
  const q = new URLSearchParams(app === "apple" ? { daddr: dest } : { api: "1", destination: p.placeId ? where : dest })
  if (app === "apple") {
    if (from) q.set("saddr", from)
    if (from) q.set("dirflg", "w")
    return `https://maps.apple.com/?${q}`
  }
  if (p.placeId) q.set("destination_place_id", p.placeId)
  if (from) q.set("origin", from)
  if (from) q.set("travelmode", "walking")
  return `https://www.google.com/maps/dir/?${q}`
}

async function readStreets(from: string | FoldedMapStreets | undefined): Promise<FoldedMapStreets> {
  if (!from) return (await import("../core/sample")).sample
  if (typeof from !== "string") return from
  const r = await fetch(from)
  if (!r.ok) throw new Error(`folded-map: no streets at ${from}`)
  return (await r.json()) as FoldedMapStreets
}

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

const OUT = "cubic-bezier(.22,1,.36,1)"
const T = (s: number) => `calc(${s}s * var(--cw-time,1))`

// --cwl-* sets a part in light, --cwd-* in dark.
const tones = (m: string, parts: Record<string, string>) =>
  Object.entries(parts)
    .map(([k, v]) => `--_${k}:var(--cw${m}-${k},${v});`)
    .join("")
// the cover takes the site's key, so the city and the address on it are mixed from the cover and its words; the pen
// takes the accent (map.ts keeps it readable on both)
const CITY = "color-mix(in srgb,var(--_coverInk) 16%,var(--_cover))"
const SOFT = "color-mix(in srgb,var(--_coverText) 70%,var(--_coverStrip))"
const LIGHT = `--_dark:0;--_text:var(--cw-ink,#0B0B0B);${tones("l", {
  paper: "#F8F8F7", land: "#EFEFF1", building: "#D6D7DC", green: "#E1E6DF", water: "#B3BAC5", road: "#FFFFFF", path: "#F7F7F8",
  ink: "#131315", soft: "#707077", street: "#54545B", canal: "#FFFFFF", pen: "var(--cw-accent,var(--cw-key,#2340D9))",
  cover: "var(--cw-key,#17171A)", coverCity: CITY, coverInk: "var(--cw-key-ink,#FFFFFF)", coverStrip: "var(--_coverInk)", coverText: "var(--_cover)", coverSoft: SOFT, coverPen: "var(--cw-accent,var(--cw-key,#8DA2FF))",
  key: "var(--cw-key,var(--_text))", keyText: "var(--cw-key-ink,#FFFFFF)", button: "var(--cw-surface,#FFFFFF)", buttonText: "var(--_text)",
  edge: "rgb(16 18 40 / .12)", veil: "var(--cw-page,#FFFFFF)", focus: "var(--_text)",
})}`
const DARK = `--_dark:1;--_text:var(--cw-ink,#F2F2F2);${tones("d", {
  paper: "#2B2B2F", land: "#323237", building: "#424249", green: "#353D37", water: "#1B1C21", road: "#54545C", path: "#45454C",
  ink: "#F4F4F5", soft: "#A4A4AC", street: "#D4D4DA", canal: "#8F939E", pen: "var(--cw-accent,var(--cw-key,#A9B9FF))",
  cover: "var(--cw-key,#EEEEEF)", coverCity: CITY, coverInk: "var(--cw-key-ink,#121214)", coverStrip: "var(--_cover)", coverText: "var(--_coverInk)", coverSoft: SOFT, coverPen: "var(--cw-accent,var(--cw-key,#2340D9))",
  key: "var(--cw-key,var(--_text))", keyText: "var(--cw-key-ink,#0B0B0B)", button: "var(--cw-surface,#2A2A2D)", buttonText: "var(--_text)",
  edge: "rgb(255 255 255 / .1)", veil: "var(--cw-page,#161617)", focus: "var(--_text)",
})}`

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

const CSS = `${guard("cwfmp")}
.cwfmp{${LIGHT}}
.cwfmp[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwfmp[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwfmp[data-theme=auto]{${DARK}}
.cwfmp{position:relative;display:grid;justify-items:center;gap:30px;width:max-content;max-width:100%;font-family:var(--_font,inherit);text-align:left;-webkit-font-smoothing:antialiased}
.cwfmp-slot{width:var(--_w,190px);aspect-ratio:5/6}
/* the cover in plain HTML: it shows at once, and stays for screen readers once the paper is drawn over it */
.cwfmp-cover{box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;width:100%;height:100%;rotate:-2.9deg;background:var(--_cover);color:var(--_coverText);
  box-shadow:0 1px 2px rgb(16 18 40 / .12),0 8px 18px -6px rgb(16 18 40 / .22);font-size:calc(var(--_w,190px)*.0632);line-height:1.29;
  cursor:pointer;touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.cwfmp-title{padding:calc(var(--_w,190px)*.055) calc(var(--_w,190px)*.068) calc(var(--_w,190px)*.058);background:var(--_coverStrip)}
.cwfmp .cwfmp-name{margin:0 0 calc(var(--_w,190px)*.032);font-size:calc(var(--_w,190px)*.105);line-height:1.06;font-weight:500;letter-spacing:-.025em;color:inherit;text-wrap:balance}
.cwfmp .cwfmp-status{margin:0;font-size:inherit;line-height:inherit;font-weight:500;color:inherit}
.cwfmp address{font-style:normal;color:var(--_coverSoft)}
.cwfmp address span{display:block}
.cwfmp[data-live] .cwfmp-cover{opacity:0}
.cwfmp[data-state=moving] .cwfmp-cover,.cwfmp[data-state=open] .cwfmp-cover{cursor:default}
.cwfmp[data-state=open] .cwfmp-cover{pointer-events:none}

.cwfmp .cwfmp-layer{position:absolute;inset:0;display:block;box-sizing:border-box;width:auto;height:auto;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;color:var(--_text);overflow:visible;pointer-events:none}
.cwfmp .cwfmp-layer[data-up]{inset:auto;z-index:1000}
.cwfmp-layer::backdrop{background:var(--_veil);opacity:calc(var(--_veiled,0)*.92)}
.cwfmp-acts{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:center;gap:8px}
.cwfmp-layer[data-up] .cwfmp-acts{inset:0 auto auto 0;width:max-content;transform-origin:0 0;will-change:transform}
.cwfmp-hold{display:flex;gap:8px;visibility:hidden}
.cwfmp .cwfmp-btn{appearance:none;box-sizing:border-box;display:grid;place-items:center;height:44px;margin:0;padding:0 18px;border:0;border-radius:var(--_r,var(--cw-control-radius,12px));background:var(--_button);color:var(--_buttonText);
  box-shadow:0 0 0 1px var(--_edge),0 1px 2px rgb(16 18 40 / .08),0 6px 14px -8px rgb(16 18 40 / .22);font:500 15px/20px var(--_font,inherit);font-family:inherit;letter-spacing:0;text-decoration:none;white-space:nowrap;
  pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;outline:2px solid transparent;outline-offset:3px;transition:scale ${T(0.16)} ${OUT},background-color ${T(0.32)} cubic-bezier(.25,.46,.45,.94)}
.cwfmp .cwfmp-btn[data-main]{background:var(--_key);color:var(--_keyText);box-shadow:0 1px 2px rgb(16 18 40 / .08),0 6px 14px -8px rgb(16 18 40 / .22)}
@media (hover:hover) and (pointer:fine){
  .cwfmp .cwfmp-btn:hover{transition-duration:${T(0.16)},${T(0.14)};background:color-mix(in oklab,var(--_button),var(--_buttonText) 5%)}
  .cwfmp .cwfmp-btn[data-main]:hover{background:color-mix(in oklab,var(--_key),var(--_keyText) 14%)}
}
.cwfmp .cwfmp-btn:active{scale:.97}
@supports (corner-shape:squircle){.cwfmp .cwfmp-btn{border-radius:var(--_r,var(--cw-control-radius,16px));corner-shape:squircle}}
/* one button, two words: the next comes up in the other's place */
.cwfmp-btn>span{grid-area:1/1;transition:opacity ${T(0.16)} ease,transform ${T(0.26)} ${OUT}}
.cwfmp-btn[data-on=no]>:last-child{opacity:0;transform:translateY(9px)}
.cwfmp-btn[data-on=yes]>:first-child{opacity:0;transform:translateY(-9px)}

.cwfmp-sheet{position:absolute;display:none;cursor:crosshair;touch-action:manipulation;pointer-events:auto;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;outline:2px solid transparent;outline-offset:3px}
.cwfmp[data-state=open] .cwfmp-sheet{display:block}
.cwfmp-dot{position:absolute;left:-5px;top:-5px;width:10px;height:10px;border-radius:50%;background:var(--_pen);box-shadow:0 0 0 3px var(--_paper);opacity:0;pointer-events:none;transition:opacity ${T(0.18)},translate ${T(0.12)} cubic-bezier(.2,.8,.3,1)}
.cwfmp-grip{position:absolute;display:none;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;cursor:grab;touch-action:none}
.cwfmp-sheet:active,.cwfmp-sheet:active .cwfmp-grip{cursor:grabbing}
.cwfmp-credit{position:absolute;cursor:pointer;border-radius:2px;outline:2px solid transparent;outline-offset:2px}
@media (hover:hover) and (pointer:fine){.cwfmp-credit:hover{box-shadow:0 1px 0 var(--_soft)}}
/* a colour that changes anywhere above the map starts a transition here, which is how the paper knows to print again */
.cwfmp-say{color:var(--_pen);background:var(--_cover);border:0 solid var(--_paper);outline-color:var(--_coverInk);transition:color 1ms,background-color 1ms,border-color 1ms,outline-color 1ms}
.cwfmp-say{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.cwfmp[data-lost] .cwfmp-btn[data-main]{display:none}
.cwfmp[data-lost] .cwfmp-cover{cursor:default;pointer-events:none}

.cwfmp :is(.cwfmp-btn,.cwfmp-sheet,.cwfmp-credit):focus-visible{outline-color:var(--_focus)}
:root[data-cw-hand] .cwfmp :is(.cwfmp-btn,.cwfmp-sheet,.cwfmp-credit){outline-color:transparent}
@media (max-width:480px){.cwfmp-acts,.cwfmp-hold{gap:6px}.cwfmp .cwfmp-btn{padding:0 14px}}
@media (prefers-reduced-motion:reduce){.cwfmp .cwfmp-btn,.cwfmp-btn>span,.cwfmp-dot{transition:none;scale:none!important}}
@media print{.cwfmp .cwfmp-cover{opacity:1}.cwfmp .cwfmp-layer{display:none}}
`

/** The look props as inline variables on the root; anything left out keeps the --cw-* tokens. */
function lookStyle(p: Pick<FoldedMapProps, "colors" | "darkColors" | "size" | "radius" | "font" | "speed">, style?: CSSProperties) {
  const s: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(p.colors ?? {})) if (v) s[`--cwl-${k}`] = v
  for (const [k, v] of Object.entries(p.darkColors ?? {})) if (v) s[`--cwd-${k}`] = v
  if (p.size) s["--_w"] = `${p.size}px`
  if (p.radius != null) s["--_r"] = `${p.radius}px`
  if (p.font) s["--_font"] = p.font
  if (p.speed != null) s["--cw-time"] = p.speed > 0 ? 1 / p.speed : 0
  return { ...s, ...style } as CSSProperties
}

export function FoldedMap({
  name = "Loom & Last",
  address = SAMPLE_ADDRESS,
  hours = SAMPLE_HOURS,
  timeZone = "Europe/Amsterdam",
  streets,
  lat,
  lng,
  placeId,
  directions = "auto",
  soonMinutes = 30,
  locale,
  hour12,
  now: fixed,
  labels,
  colors,
  darkColors,
  size,
  radius,
  font,
  shadow = 1,
  sound = true,
  speed,
  peek = 0.15,
  onOpenChange,
  onWalk,
  onDirections,
  onStatusChange,
  theme = "auto",
  className,
  style,
}: FoldedMapProps) {
  const w = { ...WORDS, ...labels }
  const root = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const cover = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLSpanElement>(null)
  const grip = useRef<HTMLSpanElement>(null)
  const credit = useRef<HTMLAnchorElement>(null)
  const acts = useRef<HTMLDivElement>(null)
  const key = useRef<HTMLButtonElement>(null)
  const map = useRef<FoldMap | null>(null)
  const [open, setOpen] = useState(false)
  const [lost, setLost] = useState(false)
  const [said, setSaid] = useState("")
  const [door, setDoor] = useState<[number, number]>()
  const [from, setFrom] = useState<FoldedMapWalk["from"]>()
  // True in the browser, false on the server and while hydrating, so both renders agree; the status waits for it.
  const client = useSyncExternalStore(never, () => true, () => false)

  useEffect(hand, [])

  // the status follows the clock: on the minute, and when the tab comes back into view
  const [, setTick] = useState(0)
  useEffect(() => {
    if (fixed != null) return
    let timer: ReturnType<typeof setTimeout>
    const wait = () => (timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50))
    const tick = () => {
      clearTimeout(timer)
      setTick((n) => n + 1)
      wait()
    }
    const onVisible = () => document.visibilityState === "visible" && tick()
    wait()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [fixed])
  const moment = fixed != null ? new Date(fixed) : client ? new Date() : null
  const status = moment && Object.values(hours).some((d) => d?.length) ? openStatus(hours, moment, timeZone, soonMinutes) : null
  const told = status ? `${status.open} ${status.soon} ${status.next?.days} ${status.next?.time}` : ""
  let line = ""
  if (status && moment) {
    const n = status.next
    const fmt = locale ?? (client ? undefined : "en-GB")
    const time = n ? new Intl.DateTimeFormat(fmt, { hour: "numeric", minute: "2-digit", hour12, timeZone: "UTC" }).format(Date.UTC(2024, 0, 1, 0, mins(n.time))) : ""
    const day = n ? (n.days === 1 ? w.tomorrow : new Intl.DateTimeFormat(fmt, { weekday: n.days < 7 ? "long" : "short", day: n.days < 7 ? undefined : "numeric", month: n.days < 7 ? undefined : "short", timeZone: "UTC" }).format((Math.floor(wall(moment, timeZone) / 1440) + n.days) * 864e5)) : ""
    if (!n) line = status.open ? w.alwaysOpen : w.closed
    else if (status.open) line = fill(status.soon ? w.closesSoon : w.openUntil, { time: n.days > 1 ? `${day} ${time}` : time })
    else line = fill(n.days ? w.opensOn : w.opensAt, { day, time })
  }
  const heard = useRef("")
  useEffect(() => {
    if (!status || heard.current === told) return
    heard.current = told
    onStatusChange?.(status)
  })

  const latest = useRef<() => MapOptions>(null!)
  latest.current = () => ({
    name,
    address,
    status: line,
    hint: w.hint,
    hintShort: w.hintShort,
    speed: speed ?? 1,
    peek,
    sound,
    shadow,
    onTurn: (on) => {
      setOpen(on)
      onOpenChange?.(on)
    },
    onSettle: (on) => setSaid(on ? w.opened : w.folded),
    onWalk: (walk, live) => {
      setFrom(walk.from)
      if (live) return
      setSaid(fill(w.walk, { minutes: String(walk.minutes) }))
      onWalk?.(walk)
    },
  })

  useEffect(() => {
    let off = false
    const m = new FoldMap(
      { root: root.current!, slot: slot.current!, cover: cover.current!, layer: layer.current!, sheet: sheet.current!, dot: dot.current!, grip: grip.current!, credit: credit.current!, acts: acts.current!, key: key.current! },
      () => latest.current(),
      async () => {
        const d = await readStreets(streets)
        if (!off) setDoor(d.center)
        return d
      },
      () => setLost(true),
    )
    map.current = m
    return () => {
      off = true
      m.destroy()
      map.current = null
      root.current?.removeAttribute("data-live")
      setOpen(false)
      setLost(false)
      setFrom(undefined)
    }
  }, [streets])

  // what's printed is printed again when it changes
  const printed = JSON.stringify([name, address, line, w.hint, w.hintShort, colors, darkColors, font, size, shadow, theme])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else map.current?.refresh()
  }, [printed])

  const app = directions === "auto" ? (client && isApple() ? "apple" : "google") : directions
  const at: [number, number] | undefined = lat != null && lng != null ? [lat, lng] : streets ? door : undefined
  const href = directionsUrl(app, { name, address, door: at, placeId, from })
  const buttons = (live: boolean) => (
    <>
      {live ? (
        <button ref={key} type="button" className="cwfmp-btn" data-main="" data-on={open ? "yes" : "no"} aria-expanded={open} aria-label={open ? w.fold : w.open}>
          <span aria-hidden="true">{w.open}</span>
          <span aria-hidden="true">{w.fold}</span>
        </button>
      ) : (
        <span className="cwfmp-btn" data-main="">
          <span>{w.open}</span>
          <span>{w.fold}</span>
        </span>
      )}
      {live ? (
        <a className="cwfmp-btn" href={href} target="_blank" rel="noopener noreferrer" onClick={() => onDirections?.(app, href)}>
          {w.directions}
        </a>
      ) : (
        <span className="cwfmp-btn">{w.directions}</span>
      )}
    </>
  )

  return (
    <div ref={root} className={className ? `cwfmp ${className}` : "cwfmp"} data-theme={theme} data-state="folded" data-lost={lost || undefined} style={lookStyle({ colors, darkColors, size, radius, font, speed }, style)}>
      <style {...{ href: "clickworks-folded-map", precedence: "medium" }}>
        {CSS}
      </style>
      <div ref={slot} className="cwfmp-slot">
        <div ref={cover} className="cwfmp-cover">
          <div className="cwfmp-title">
            <p className="cwfmp-name">{name}</p>
            {line ? <p className="cwfmp-status">{line}</p> : null}
            <address>{address.join(", ")}</address>
          </div>
        </div>
      </div>
      {/* keeps the buttons' room in the page while they're away with the map */}
      <div className="cwfmp-hold" aria-hidden="true">
        {buttons(false)}
      </div>
      <div ref={layer} className="cwfmp-layer">
        <div ref={sheet} className="cwfmp-sheet" role="application" tabIndex={0} aria-label={fill(w.map, { name })}>
          <span ref={dot} className="cwfmp-dot" />
          <span ref={grip} className="cwfmp-grip" />
          <a ref={credit} className="cwfmp-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" aria-label="© OpenStreetMap" />
        </div>
        <div ref={acts} className="cwfmp-acts">
          {buttons(true)}
        </div>
      </div>
      <p className="cwfmp-say" aria-live="polite">
        {said}
      </p>
    </div>
  )
}

export default FoldedMap
