// The machine wires the parts together and runs the sequence: the lid lifts, the slip flips face down onto
// the glass, the lamp scans, a copy slides into the tray and the lid closes. Everything is drawn once into
// canvases and moved with CSS and the Web Animations API, so nothing re-renders while it plays.

import type { RGB } from "./color"
import { createCopies } from "./copies"
import { createDisplay } from "./display"
import { GH, GW, SH, SW, W } from "./layout"
import type { FontSpec } from "./fonts"
import { createSheets } from "./sheets"
import { createSound } from "./sound"
import { bleed, foamURL, into, noiseURL, pose, sized } from "./textures"

export type { FontSpec }

export type MountOptions = {
  label: string
  value: string
  mark: string
  accent: RGB
  paper: RGB
  ink: RGB
  /** False renders a still, non-interactive state for thumbnails and previews. */
  live: boolean
  /** The still state: "rest" (slip on the desk) or "tray" (a copy in the tray). */
  canvasState: string
  keepCopies: boolean
  reduced: () => boolean
  sound: () => boolean
  haptics: () => boolean
  onCopy: () => void
  valueFont: FontSpec
  labelFont: FontSpec
}

// Desk geometry: where the machine starts (MY), where the slip rests, where it lands on the glass, and the
// lamp's two ends.
const MY = 146
const REST = { x: 85, y: 22, r: -1.6 }
const GLASS_SPOT = { x: 35, y: MY + 40 }
const LAMP0 = 5
const LAMP1 = 5 + GW + 20

export function mount(desk: HTMLElement, opts: MountOptions) {
  const q = (selector: string) => desk.querySelector(selector) as HTMLElement
  const machine = q(".cp-machine")
  const carriage = q(".cp-carriage")
  const beam = q(".cp-beam")
  const beamIn = q(".cp-beam-in")
  const orig = q(".cp-original") as HTMLButtonElement
  const startBtn = q(".cp-start")
  const live = q(".cp-sr")
  const leaks = Array.from(desk.querySelectorAll(".cp-leak")) as HTMLElement[]
  const reduce = opts.reduced

  // Timers and listeners are all cleaned up together.
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const later = (f: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t)
      f()
    }, ms)
    timers.add(t)
    return t
  }
  const cleanups: (() => void)[] = []
  const on = <E extends Event>(el: EventTarget, ev: string, fn: (e: E) => void) => {
    const listener = fn as EventListener
    el.addEventListener(ev, listener)
    cleanups.push(() => el.removeEventListener(ev, listener))
  }

  const sound = createSound({ enabled: opts.sound, haptics: opts.haptics, later })
  const { sfx, wake } = sound
  const display = createDisplay(q(".cp-matrix") as HTMLCanvasElement, { accent: opts.accent, reduced: reduce })
  const show = display.show
  const sheets = createSheets(opts)
  const deskScale = () => desk.getBoundingClientRect().width / W || 1
  let lidOpen = false
  let loaded = false
  let busy = false

  const copies = createCopies({
    machine,
    overhang: q(".cp-overhang"),
    draw: sheets.copy,
    value: opts.value,
    keepCopies: opts.keepCopies,
    sfx,
    wake,
    later,
    on,
    reduced: reduce,
    deskScale,
    copy: copyToClipboard,
    landed: () => {
      busy = false
      machine.classList.add("cp-ready")
      show("TAKE COPY")
    },
  })

  function setLid(open: boolean, quiet = false) {
    if (open === lidOpen) return
    lidOpen = open
    machine.classList.toggle("cp-open", open)
    machine.classList.toggle("cp-shut", !open)
    if (!quiet) open ? sfx.lidUp() : sfx.lidDown()
  }
  function sweep(from: number, to: number, duration: number, easing: string) {
    const timing: KeyframeAnimationOptions = { duration, easing, fill: "forwards" }
    const shift = (x: number) => `translateX(${x}px)`
    carriage.animate([{ transform: shift(from - 25) }, { transform: shift(to - 25) }], timing)
    beam.animate([{ transform: shift(from - 85) }, { transform: shift(to - 85) }], timing)
    beamIn.animate([{ transform: shift(85 - from) }, { transform: shift(85 - to) }], timing)
    // With the lid down, light only escapes along its edges.
    for (const leak of leaks) leak.animate([{ transform: shift(18 + from - 35) }, { transform: shift(18 + to - 35) }], timing)
  }

  // The original travels to the corner of the glass and turns face down on the way.
  const place = (x: number, y: number, r: number, extra = "") => `translate(${x}px, ${y}px) rotate(${r}deg) ${extra}`
  const overGlass = (x: number, y: number) => {
    const cx = x + SW / 2
    const cy = y + SH / 2
    return cx > 18 && cx < 402 && cy > MY + 10 && cy < MY + 190
  }
  orig.setAttribute("aria-label", `Put the ${opts.label.toLowerCase()} in the copier`)

  function load(x: number, y: number, r: number, scale = 1) {
    drain()
    busy = true
    wake()
    setLid(true)
    orig.classList.add("cp-lifted", "cp-flying")
    show("READY")
    const flightMs = reduce() ? 1 : 820
    const delay = reduce() ? 0 : 160
    const mx = (x + GLASS_SPOT.x) / 2
    const my = Math.min(y, GLASS_SPOT.y) - 26
    orig.animate(
      [
        { transform: place(x, y, r, `scale(${scale}) rotateY(0deg)`) },
        { transform: place(mx, my, r * 0.5, "scale(1.07) rotateY(90deg)"), offset: 0.5 },
        { transform: place(GLASS_SPOT.x, GLASS_SPOT.y, 0, "scale(1.01) rotateY(180deg)"), offset: 0.88 },
        { transform: place(GLASS_SPOT.x, GLASS_SPOT.y, 0, "scale(1) rotateY(180deg)") },
      ],
      { duration: flightMs, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards", delay }
    )
    later(() => sfx.paper(), reduce() ? 0 : 300)
    later(() => {
      sfx.settle()
      loaded = true
      machine.classList.add("cp-loaded")
      // The slip is gone from sight, so the keyboard goes on from the start key.
      if ((orig.getRootNode() as ShadowRoot).activeElement === orig) startBtn.focus({ preventScroll: true })
      orig.classList.add("cp-inside")
      orig.classList.remove("cp-lifted")
      orig.setAttribute("aria-label", `The ${opts.label.toLowerCase()} is in the copier`)
      later(() => run(true), reduce() ? 0 : 380)
    }, flightMs + delay + 20)
  }

  // One copy: key press, lamp sweep, copy out, lid down.
  function run(closeAfter: boolean) {
    busy = true
    machine.classList.remove("cp-ready")
    startBtn.classList.add("cp-down")
    later(() => startBtn.classList.remove("cp-down"), 150)
    sfx.key()
    const scanMs = reduce() ? 200 : 1250
    const backMs = reduce() ? 100 : 560
    const open = lidOpen
    show("COPYING", { blink: true })
    later(() => {
      machine.classList.add("cp-scanning")
      sfx.scan(scanMs / 1000)
      sweep(LAMP0, LAMP1, scanMs, "cubic-bezier(.45,.05,.4,1)")
      later(() => {
        machine.classList.remove("cp-scanning")
        sweep(LAMP1, LAMP0, backMs, "cubic-bezier(.5,0,.2,1)")
        copies.eject(open, true)
        if (closeAfter) later(() => setLid(false), reduce() ? 0 : 900)
      }, scanMs)
    }, 170)
  }

  function fallback() {
    const area = document.createElement("textarea")
    area.value = opts.value
    area.setAttribute("readonly", "")
    area.style.cssText = "position:fixed;opacity:0;pointer-events:none"
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand("copy")
    } catch {}
    area.remove()
  }
  let copiedTimer: ReturnType<typeof setTimeout> | undefined
  let flashTimer: ReturnType<typeof setTimeout> | undefined
  function copyToClipboard() {
    try {
      navigator.clipboard.writeText(opts.value).catch(fallback)
    } catch {
      fallback()
    }
    sfx.copied()
    show("COPIED ✓")
    machine.classList.add("cp-flash")
    clearTimeout(flashTimer)
    flashTimer = later(() => machine.classList.remove("cp-flash"), 900)
    live.textContent = ""
    live.textContent = `Copied ${opts.value} to the clipboard.`
    clearTimeout(copiedTimer)
    copiedTimer = later(() => show(loaded ? "READY" : "PLACE ORIGINAL"), 2600)
    opts.onCopy()
  }

  // Build what's visible at rest now, and everything hidden in idle moments, one piece per tick.
  desk.style.setProperty("--cp-grain", `url(${noiseURL(128, 70, 3)})`)
  desk.style.setProperty("--cp-foam", `url(${foamURL()})`)
  q(".cp-mark").textContent = opts.mark
  q(".cp-face").appendChild(bleed(sheets.front(), SW, SH))
  sheets.rulers(q(".cp-scale") as HTMLCanvasElement)
  const queue: (() => void)[] = [
    () => {
      const back = sheets.back()
      q(".cp-back").appendChild(bleed(back, SW, SH))
      q(".cp-slip").appendChild(sized(back, SW, SH))
    },
    () => into(q(".cp-lit-slip") as HTMLCanvasElement, sheets.lit(), SW, SH),
    () => into(q(".cp-dust") as HTMLCanvasElement, sheets.dust(false), GW, GH),
    () => into(q(".cp-lit-dust") as HTMLCanvasElement, sheets.dust(true), GW, GH),
    () => sheets.copyBase(),
    () => sheets.tonerField(),
  ]
  const ric = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback
  const cic = (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
  const idle = (cb: () => void): number => (ric ? ric.call(window, cb) : window.setTimeout(cb, 16))
  const cancelIdle = (id: number) => (cic ? cic.call(window, id) : window.clearTimeout(id))
  let idleId = 0
  const pump = () => {
    idleId = 0
    queue.shift()?.()
    if (queue.length) idleId = idle(pump)
  }
  /** Finishes building right away, before the first interaction needs the hidden textures. */
  const drain = () => {
    while (queue.length) queue.shift()!()
  }
  idleId = idle(pump)
  carriage.style.transform = `translateX(${LAMP0 - 25}px)`
  orig.style.transform = place(REST.x, REST.y, REST.r)

  const stopAll = () => {
    cleanups.forEach((f) => f())
    timers.forEach(clearTimeout)
    display.stop()
    cancelIdle(idleId)
  }

  // Still mode: a believable frozen state for thumbnails and previews.
  if (!opts.live) {
    drain()
    if (opts.canvasState === "tray") {
      loaded = true
      machine.classList.add("cp-loaded")
      orig.classList.add("cp-inside")
      copies.eject(true, false)
      show("TAKE COPY")
    } else show("READY") // A still frame can't show the scrolling hint.
    return stopAll
  }

  show("PLACE ORIGINAL")
  cleanups.push(display.watch(desk))

  // Drag the slip (or click it) onto the glass.
  type SlipDrag = { sx: number; sy: number; x0: number; y0: number; x: number; y: number; k: number; moved: boolean }
  let drag: SlipDrag | null = null
  on(orig, "pointerdown", (e: PointerEvent) => {
    if (loaded || busy) return
    e.preventDefault()
    orig.setPointerCapture(e.pointerId)
    wake()
    drag = { sx: e.clientX, sy: e.clientY, x0: REST.x, y0: REST.y, x: REST.x, y: REST.y, k: deskScale(), moved: false }
  })
  on(orig, "pointermove", (e: PointerEvent) => {
    if (!drag) return
    const dx = (e.clientX - drag.sx) / drag.k
    const dy = (e.clientY - drag.sy) / drag.k
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true
      orig.classList.add("cp-lifted")
      // Taken wherever it is, also on its way back to the desk, and lifted from there.
      const now = pose(orig)
      orig.getAnimations().forEach((a) => a.cancel())
      drag.x0 = now.x - dx
      drag.y0 = now.y - dy
      if (!reduce()) orig.animate([{ transform: `rotate(${now.r - REST.r * 0.4}deg) scale(${1 / 1.03})` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.23,1,.32,1)", composite: "add" })
      sfx.paper()
    }
    if (!drag.moved) return
    drag.x = drag.x0 + dx
    drag.y = drag.y0 + dy
    orig.style.transform = place(drag.x, drag.y, REST.r * 0.4, "scale(1.03)")
    setLid(drag.y + SH > MY - 30) // The lid lifts as the sheet comes near.
    show(lidOpen && overGlass(drag.x, drag.y) ? "DROP" : "PLACE ORIGINAL")
  })
  const release = (e: PointerEvent) => {
    if (!drag) return
    const done = drag
    drag = null
    const dropped = e.type === "pointerup" // not when the browser took the touch back
    if (!done.moved) return dropped ? load(REST.x, REST.y, REST.r) : undefined
    if (dropped && overGlass(done.x, done.y)) return load(done.x, done.y, REST.r * 0.4, 1.03)
    // Dropped off the glass, it goes back to its spot on the desk.
    orig.classList.remove("cp-lifted")
    sfx.settle()
    setLid(false)
    show("PLACE ORIGINAL")
    orig.animate([{ transform: orig.style.transform }, { transform: place(REST.x, REST.y, REST.r) }], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" })
    orig.style.transform = place(REST.x, REST.y, REST.r)
  }
  on(orig, "pointerup", release)
  on(orig, "pointercancel", release)
  on(orig, "click", (e: MouseEvent) => {
    if (e.detail === 0 && !loaded && !busy) load(REST.x, REST.y, REST.r) // A keyboard click has no detail.
  })
  // The whole ring round the key presses it: the key alone is small for a finger.
  on(startBtn.parentElement!, "click", () => {
    wake()
    if (busy) return
    if (!loaded) return load(REST.x, REST.y, REST.r) // The sheet is still on the desk, so feed it in, then copy.
    // Lift the lid for every copy so they all print the same, and the scan stays visible.
    busy = true
    setLid(true)
    later(() => run(true), reduce() ? 0 : 520)
  })

  return () => {
    stopAll()
    sound.close()
  }
}
