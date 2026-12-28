// The folded map: it lies in the page as a cover, lifts above the page as it opens, takes the pen when a street is
// tapped, and folds back with the ink still on it.
import { Paper, foldsAt, swing, travel, type Place, type Pose } from "./paper"
import { trace, write, type Mark } from "./pen"
import { readable } from "./color"
import { LOOK, Print, planFor, type Look, type Plan, type Route, type Words } from "./print"
import { patSound, penSound, rustleSound, warm } from "./sound"
import { makeStage, type Stage } from "./stage"
import { City, clamp, mix, type FoldedMapStreets, type Point } from "./streets"

export interface MapParts {
  root: HTMLElement
  /** The cover's place in the page. It never turns or moves, so it's measured. */
  slot: HTMLElement
  /** The cover itself: pressed, or pulled open. */
  cover: HTMLElement
  /** Everything that lifts above the page. */
  layer: HTMLElement
  /** The open map, where a street is tapped. */
  sheet: HTMLElement
  /** The nearest street under the pointer. */
  dot: HTMLElement
  /** Where you are: a finger can take it along the streets. */
  grip: HTMLElement
  credit: HTMLElement
  acts: HTMLElement
  /** Open the map, and fold it. */
  key: HTMLElement
}

export interface MapOptions extends Words {
  speed: number
  /** How far the cover lifts under the pointer, 0 to 1. */
  peek: number
  sound: boolean
  shadow: number
  onTurn: (open: boolean) => void
  onSettle: (open: boolean) => void
  /** A walk has been drawn, or is being dragged (live). */
  onWalk: (w: { minutes: number; metres: number; from: { lat: number; lng: number } }, live: boolean) => void
}

const OPEN = 1.7
const SHUT = 1.35
const glide = (t: number) => t * t * (3 - 2 * t)
type Box = [number, number, number, number]

/** The box a part of a mark is in. */
function boxOf(l: Mark | null | undefined, a = 0, b = 1): Box | null {
  if (!l) return null
  const o: Box = [1e9, 1e9, -1e9, -1e9]
  const from = l.len * a - 10
  const to = l.len * b + 10
  l.p.forEach((p, i) => {
    if ((l.run[i + 1] ?? l.len) < from || (l.run[i - 1] ?? 0) > to) return
    o[0] = Math.min(o[0], p[0])
    o[1] = Math.min(o[1], p[1])
    o[2] = Math.max(o[2], p[0])
    o[3] = Math.max(o[3], p[1])
  })
  return o
}
const join = (...b: (Box | null)[]) => b.reduce<Box>((a, c) => (c ? [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])] : a), [1e9, 1e9, -1e9, -1e9])

interface Drawn {
  walk: Route
  t: number
  note: Mark | null
  n: number
}

export class FoldMap {
  private state: "folded" | "moving" | "open" = "folded"
  private to = false
  private now: Pose = { s: 0, peek: 0, lean: 1, ease: 1, land: 9 }
  private v = 0
  private raf = 0
  private last = 0
  private since = 0
  private heard: Record<string, boolean> = {}
  private hand: { x: number; y: number; want: number; far: number } | null = null
  private over = 0
  private lift = 0
  private lamp: [number, number, number] = [0, 0, 0]
  private drag: { x: number; y: number; moved: boolean } | null = null
  private back: HTMLElement | null = null

  private city: City | null = null
  private g!: Plan
  private print!: Print
  private paper!: Paper
  private stage: Stage | null = null
  private flat: CanvasRenderingContext2D | null = null
  private cv = document.createElement("canvas")
  private patch = document.createElement("canvas")
  private size = ""
  private waiting = false
  private up = false

  // the pen: the ring, the walk, and the one before it fading
  private ring = 0
  private ringAt = 0
  private drawn: Drawn | null = null
  private old: Drawn | null = null
  private gone = 1
  private clock = 0
  private settleNote = 0

  private off = new AbortController()
  private watch: MutationObserver
  private sizes: ResizeObserver
  private near: IntersectionObserver
  private timer = 0

  private el: MapParts
  private o: () => MapOptions
  constructor(
    el: MapParts,
    o: () => MapOptions,
    load: () => Promise<FoldedMapStreets>,
    onFail: () => void,
  ) {
    this.el = el
    this.o = o
    this.cv.setAttribute("aria-hidden", "true")
    this.cv.style.cssText = "position:absolute;pointer-events:none;max-width:none"
    el.layer.prepend(this.cv)
    const on = <K extends keyof GlobalEventHandlersEventMap>(t: EventTarget, name: K, fn: (e: GlobalEventHandlersEventMap[K]) => void, more: AddEventListenerOptions = {}) =>
      t.addEventListener(name, fn as EventListener, { signal: this.off.signal, ...more })
    on(el.key, "click", (e) => this.turn(!this.to, e.detail === 0))
    // the browser takes a moment to start its sound: in the press, before anything moves
    on(el.key, "pointerdown", () => this.wake())
    on(el.cover, "pointerenter", (e) => {
      if (e.pointerType !== "mouse" || this.calm || !this.city || this.state !== "folded") return
      this.over = this.o().peek
      this.light(e)
    })
    on(el.cover, "pointerleave", () => {
      if (this.hand || (this.state === "moving" && this.to)) return
      this.over = 0
      this.lamp = [0, 0, 0]
      this.go()
    })
    // press it, or take the cover by its edge and open it yourself
    on(el.cover, "pointerdown", (e) => {
      if (e.button || this.state !== "folded") return
      this.wake()
      this.hand = { x: e.clientX, y: e.clientY, want: 0, far: 0 }
      el.cover.setPointerCapture(e.pointerId)
    })
    on(el.cover, "pointermove", (e) => {
      if (e.pointerType === "mouse") this.light(e)
      const h = this.hand
      if (!h || this.calm || !this.city) return
      const d = Math.max(0, Math.hypot(e.clientX - h.x, e.clientY - h.y) - 5)
      if (d && !this.up) this.raise()
      h.far = Math.max(h.far, d)
      h.want = clamp(d / (this.g.w * 0.66))
      this.go()
    })
    on(el.cover, "pointerup", () => this.drop(false))
    on(el.cover, "pointercancel", () => this.drop(true))

    // tap where you are, or drag along the streets and the walk follows
    on(el.sheet, "pointerdown", (e) => {
      if (this.state !== "open" || e.button || (e.target as Element).closest("a")) return
      this.wake()
      this.drag = { x: e.clientX, y: e.clientY, moved: false }
      if (e.pointerType === "mouse" || e.target === el.grip) el.sheet.setPointerCapture(e.pointerId)
    })
    on(el.sheet, "pointermove", (e) => {
      if (this.state !== "open" || !this.city) return
      const [x, y] = this.spot(e)
      const d = this.drag
      if (d && (d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5)) {
        d.moved = true
        el.dot.style.opacity = "0"
        if (this.o().sound) penSound()
        return this.ask(x, y, true)
      }
      if (e.pointerType !== "mouse" || d) return
      const w = this.city.walkFrom(...this.print.toGround(x, y))
      if (!w) return
      const p = this.print.toSheet(w.pts[0])
      el.dot.style.opacity = "1"
      el.dot.style.translate = `${p[0]}px ${p[1]}px`
    })
    on(el.sheet, "pointerleave", () => (el.dot.style.opacity = "0"))
    on(el.sheet, "pointerup", (e) => {
      const d = this.drag
      this.drag = null
      if (!d) return
      el.dot.style.opacity = "0"
      if (d.moved) this.sign()
      else if (e.target !== el.grip) this.ask(...this.spot(e), false)
    })
    on(el.sheet, "pointercancel", () => {
      if (this.drag?.moved) this.sign()
      this.drag = null
    })
    on(el.sheet, "keydown", (e) => {
      const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, Point>)[e.key]
      if (!way || this.state !== "open") return
      e.preventDefault()
      this.wake()
      this.step(way)
    })
    on(window, "keydown", (e) => {
      if (e.key === "Escape" && this.to && this.up) this.turn(false, true)
    })
    // a press on the page behind puts the map away, and does nothing else there
    on(
      document,
      "click",
      (e) => {
        if (this.state !== "open" || !this.up || el.layer.contains(e.target as Node)) return
        e.preventDefault()
        e.stopPropagation()
        this.turn(false, false)
      },
      { capture: true },
    )
    this.cv.addEventListener("webglcontextlost", (e) => {
      e.preventDefault()
      this.stage = null
    })
    this.cv.addEventListener("webglcontextrestored", () => this.setUp(true))

    const later = () => {
      clearTimeout(this.timer)
      this.timer = window.setTimeout(() => this.setUp(), 120)
    }
    addEventListener("resize", later, { signal: this.off.signal })
    matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => this.setUp(true), { signal: this.off.signal })
    this.watch = new MutationObserver(() => this.setUp(true))
    el.root.querySelector(".cwfmp-say")?.addEventListener("transitionrun", () => {
      clearTimeout(this.timer)
      this.timer = window.setTimeout(() => this.setUp(true), 60)
    })
    this.watch.observe(document.documentElement, { attributeFilter: ["data-theme", "class"] })
    this.sizes = new ResizeObserver(later)
    this.sizes.observe(el.root)
    // the streets are only fetched, and the paper only drawn, once the card is nearly in view
    this.near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        this.near.disconnect()
        Promise.all([load(), this.fonts()])
          .then(([d]) => {
            if (this.off.signal.aborted) return
            this.city = new City(d)
            this.setUp(true)
            el.root.dataset.live = ""
            if (this.waiting) this.turn(true, false)
            const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200))
            // worked out before the first tap, so the pen never waits for it
            idle(() => {
              if (this.off.signal.aborted) return
              write("0123456789 min", 0, 0, 20)
              this.print.route(this.g.w * 0.3, this.g.h * 0.7)
            })
          })
          .catch(() => !this.off.signal.aborted && onFail())
      },
      { rootMargin: "400px" },
    )
    this.near.observe(el.root)
  }

  destroy() {
    this.off.abort()
    this.watch.disconnect()
    this.sizes.disconnect()
    this.near.disconnect()
    cancelAnimationFrame(this.raf)
    clearTimeout(this.timer)
    clearTimeout(this.settleNote)
    if (this.up) this.lower()
    this.stage?.free()
    this.cv.remove()
  }

  /** Words, colours or the font have changed. */
  refresh() {
    void this.fonts().then(() => !this.off.signal.aborted && this.setUp(true))
  }

  private get calm() {
    return this.o().speed <= 0 || !!this.flat || matchMedia("(prefers-reduced-motion:reduce)").matches
  }
  private fonts() {
    const f = getComputedStyle(this.el.cover).fontFamily
    return Promise.all([document.fonts.load(`400 14px ${f}`), document.fonts.load(`500 14px ${f}`)]).catch(() => {})
  }
  private wake() {
    if (this.o().sound) warm()
  }
  private go() {
    if (this.raf || !this.city) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  // ---- The sheet, drawn again when the window, the words or the colours change ----------------------------------

  private setUp(force = false) {
    if (!this.city) return
    const W = document.documentElement.clientWidth
    const H = innerHeight
    const z = this.el.slot.offsetWidth
    // a phone's address bar coming and going is not a new window
    const [w0, h0, z0] = this.size.split(" ").map(Number)
    if (!force && w0 === W && z0 === z && Math.abs(h0 - H) < 130) return
    this.size = `${W} ${H} ${z}`
    const css = getComputedStyle(this.el.root)
    const look = { dark: css.getPropertyValue("--_dark").trim() === "1" } as Look
    // resolved through a real element, so a mixed colour reaches the canvas as plain numbers
    const { dot } = this.el
    const seen = getComputedStyle(dot)
    for (const k of LOOK) {
      dot.style.color = `var(--_${k})`
      look[k] = seen.color
    }
    dot.style.color = ""
    // a colour the pen took from the site has to read on the paper and on the cover; one set by hand is left alone
    const own = (k: string) => !!css.getPropertyValue(`--cw${look.dark ? "d" : "l"}-${k}`).trim()
    if (!own("pen")) look.pen = readable(look.pen, look.paper, look.ink)
    if (!own("coverPen")) look.coverPen = readable(look.coverPen, look.cover, look.coverInk, true)
    dot.style.background = look.pen
    const g = planFor(W, H)
    const cut = !this.g || g.w !== this.g.w || g.h !== this.g.h
    this.g = g
    const K = Math.min(3, 4096 / Math.max(g.w, g.h), Math.max(2, (devicePixelRatio || 1) * 1.25))
    this.print = new Print(this.city, g, look, getComputedStyle(this.el.cover).fontFamily, K, this.o())
    if (cut) this.paper = new Paper(g)
    if (!this.stage && !this.flat) {
      this.stage = makeStage(this.cv)
      if (!this.stage) this.flat = this.cv.getContext("2d")
      if (this.stage && !cut) this.stage.cut(this.paper)
    }
    if (cut) this.stage?.cut(this.paper)
    this.stage?.load(this.print.front, this.print.back)
    // a walk on the old sheet is drawn again on the new one
    this.old = null
    this.gone = 1
    if (this.drawn) {
      const walk = this.print.route(...this.print.toSheet(this.drawn.walk.from))
      this.drawn = walk && { walk, t: 1, note: this.print.note(walk), n: 1 }
    }
    if (this.up) this.cover()
    if (this.ring || this.drawn) this.ink()
    this.lay()
    this.shape()
  }

  // ---- Above the page -------------------------------------------------------------------------------------------

  /** Lifts everything into the browser's top layer, where nothing on the page can cut it off. */
  private raise() {
    if (this.up) return
    this.up = true
    const l = this.el.layer
    l.dataset.up = ""
    if (typeof l.showPopover === "function") {
      l.setAttribute("popover", "manual")
      l.showPopover()
    }
    this.cover()
  }
  /** The layer lies over the window as it is now, and scrolls with the page from there. */
  private cover() {
    const l = this.el.layer
    Object.assign(l.style, { left: "0px", top: "0px", width: `${document.documentElement.clientWidth}px`, height: `${innerHeight}px` })
    const r = l.getBoundingClientRect()
    Object.assign(l.style, { left: `${-r.left}px`, top: `${-r.top}px` })
  }
  private lower() {
    this.up = false
    const l = this.el.layer
    const held = l.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    if (l.hasAttribute("popover")) {
      if (l.matches(":popover-open")) l.hidePopover()
      l.removeAttribute("popover")
    }
    delete l.dataset.up
    l.removeAttribute("style")
    this.el.acts.style.transform = ""
    if (held && document.activeElement !== held) held.focus({ preventScroll: true })
  }

  /** Where the folded map and the open one are, in the layer's px, and how big the page draws the folded one. */
  private where(): Place & { k: number } {
    const { slot, root, layer } = this.el
    if (!this.up) {
      const rx = slot.offsetLeft + slot.offsetWidth / 2
      const ry = slot.offsetTop + slot.offsetHeight / 2
      return { rx, ry, cx: rx, cy: ry, zoom: slot.offsetWidth / this.g.pw, k: root.getBoundingClientRect().width / (root.offsetWidth || 1) || 1 }
    }
    const a = slot.getBoundingClientRect()
    const b = layer.getBoundingClientRect()
    const H = layer.offsetHeight
    const top = Math.max(12, Math.round((H - this.g.h - 68) / 2))
    return { rx: a.left - b.left + a.width / 2, ry: a.top - b.top + a.height / 2, cx: layer.offsetWidth / 2, cy: top + this.g.h / 2, zoom: a.width / this.g.pw, k: a.width / (slot.offsetWidth || 1) || 1 }
  }

  /** The canvas covers only what the paper can reach, and never makes the page wider or longer. */
  private area(p: Place): Box {
    const { g, up } = this
    const b = this.el.layer.getBoundingClientRect()
    const k = up ? 1 : b.width / (this.el.layer.offsetWidth || 1) || 1
    const rw = (g.pw * p.zoom) / 2
    const rh = (g.ph * p.zoom) / 2
    // a cover that opens wide under the pointer reaches a panel further to each side, and nearer the eye
    const wide = Math.max(this.o().peek, this.now.peek) > 0.2 ? rw * 2 : 0
    let [x0, y0, x1, y1] = [p.rx - rw - 70 - wide, p.ry - rh - 70 - wide / 4, p.rx + rw + 70 + wide, p.ry + rh + 80]
    if (up) {
      x0 = Math.min(p.rx - rw, p.cx - g.w / 2) - 130
      y0 = Math.min(p.ry - rh, p.cy - g.h / 2) - 110
      x1 = Math.max(p.rx + rw, p.cx + g.w / 2) + 130
      y1 = Math.max(p.ry + rh, p.cy + g.h / 2) + 110
    }
    const doc = document.documentElement
    x0 = Math.floor(Math.max(x0, -b.left / k))
    x1 = Math.ceil(Math.min(x1, (doc.clientWidth - b.left) / k))
    y0 = Math.floor(Math.max(y0, (-scrollY - b.top) / k))
    y1 = Math.ceil(Math.min(y1, (Math.max(doc.scrollHeight - scrollY, innerHeight) - b.top) / k))
    return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)]
  }

  private shape() {
    const p = this.where()
    const a = this.area(p)
    const { g, el, now, cv } = this
    Object.assign(cv.style, { left: `${a[0]}px`, top: `${a[1]}px`, width: `${a[2]}px`, height: `${a[3]}px` })
    // up to seven million points, about what a large screen can do without dropping a frame
    const k = Math.min(Math.min(devicePixelRatio || 1, 2) * (this.up ? 1 : Math.max(1, p.k)), Math.sqrt(7e6 / (a[2] * a[3])))
    if (this.stage) {
      this.paper.shape(now, p)
      this.stage.draw(this.paper, { area: a, k, w: g.w, h: g.h, dark: this.print.look.dark, shadow: this.o().shadow, lamp: this.lamp })
    } else this.plain(p, a, k)
    if (!this.up) return
    // the buttons keep to the paper's lower edge the whole way
    const t = travel(now.s)
    const gap = 30 * p.k
    const x = mix(p.rx, p.cx, t)
    const y = mix(p.ry + (g.ph * p.zoom) / 2 + gap, p.cy + g.h / 2 + 24, t)
    el.acts.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${mix(p.k, 1, t).toFixed(4)}) translateX(-50%)`
    el.layer.style.setProperty("--_veiled", swing(now.s * 1.3).toFixed(3))
  }

  /** Without WebGL: the cover or the open sheet, as plain pictures. */
  private plain(p: Place, a: Box, k: number) {
    const x = this.flat
    if (!x) return
    const { g, print, cv } = this
    cv.width = Math.round(a[2] * k)
    cv.height = Math.round(a[3] * k)
    x.setTransform(k, 0, 0, k, -a[0] * k, -a[1] * k)
    x.shadowColor = `rgb(16 18 40/${0.24 * this.o().shadow})`
    x.shadowBlur = 26 * k
    x.shadowOffsetY = 10 * k
    if (this.now.s < 0.5) {
      x.translate(p.rx, p.ry)
      x.rotate(-0.05)
      x.scale(p.zoom, p.zoom)
      const c = print.back
      x.drawImage(c, 0, c.height - g.ph * print.K, g.pw * print.K, g.ph * print.K, -g.pw / 2, -g.ph / 2, g.pw, g.ph)
    } else {
      x.translate(p.cx - g.w / 2, p.cy - g.h / 2)
      x.drawImage(print.front, 0, 0, g.w, g.h)
      x.shadowColor = "transparent"
      this.marks(x)
    }
  }

  /** The parts that can be pressed. */
  private lay() {
    const { el, g, print } = this
    el.root.dataset.state = this.state
    const p = this.where()
    Object.assign(el.sheet.style, { left: `${p.cx - g.w / 2}px`, top: `${p.cy - g.h / 2}px`, width: `${g.w}px`, height: `${g.h}px` })
    const c = print.credit
    Object.assign(el.credit.style, { left: `${c[0]}px`, top: `${c[1]}px`, width: `${c[2]}px`, height: `${c[3]}px` })
    const at = this.drawn?.walk.p[0]
    el.grip.style.display = at ? "block" : "none"
    if (at) el.grip.style.translate = `${at[0]}px ${at[1]}px`
  }

  // ---- Opening and folding --------------------------------------------------------------------------------------

  private frame = (at: number) => {
    this.raf = 0
    const { now } = this
    const o = this.o()
    const dt = clamp((at - this.last) / 1000 || 0.016, 0.001, 0.034) * (o.speed || 1)
    this.last = at
    let busy = false
    // the cover lifts on a light spring, so it gives a little as it comes up and as it drops
    for (let i = 0; i < 4; i++) {
      const h = dt / 4
      this.lift += (150 * (this.over - now.peek) - 17 * this.lift) * h
      now.peek = Math.max(0, now.peek + this.lift * h)
    }
    if (Math.abs(this.over - now.peek) > 0.0004 || Math.abs(this.lift) > 0.002) busy = true
    if (this.hand) {
      const w = clamp((this.hand.want - now.s) * 11, -1.5, 1.5)
      this.v += (w - this.v) * Math.min(1, dt * 22)
      now.s = clamp(now.s + this.v * dt)
      busy = true
    } else if (this.state === "moving") {
      const w = this.to ? 1 / OPEN : -1 / SHUT
      this.v += (w - this.v) * Math.min(1, dt * 16)
      now.s = clamp(now.s + this.v * dt)
      busy = true
      if (now.s === (this.to ? 1 : 0)) this.settle()
    }
    const way = this.hand ? (Math.abs(this.v) > 0.04 ? Math.sign(this.v) : now.lean) : this.state === "moving" ? (this.to ? 1 : -1) : now.lean
    if (Math.abs(now.lean - way) > 0.003) {
      now.lean += (way - now.lean) * Math.min(1, dt * 12)
      busy = true
    }
    if (this.state !== "open") now.ease = 1
    else if (now.ease > 0.004) {
      now.ease *= Math.exp(-dt * 2.1)
      busy = true
    } else now.ease = 0
    now.land = this.state === "open" ? now.land + dt : 9
    if (now.land < 1.2) busy = true
    this.listen()
    if (this.state === "open") {
      this.since += dt
      busy = this.draw(dt) || busy
    }
    this.shape()
    if (busy) this.raf = requestAnimationFrame(this.frame)
  }

  // light taps while it moves, a firmer one as each fold comes down
  private listen() {
    const loud = this.o().sound
    const speed = Math.abs(this.v)
    if (loud && (this.state === "moving" || this.hand) && speed > 0.05) rustleSound(clamp(speed * 1.5))
    const T = foldsAt(this.now, this.g.cols)
    for (const k in T) {
      const down = T[k] > 0.8
      if (loud && this.heard[k] !== undefined && this.heard[k] !== down) patSound(k === "r" ? 0.9 : 0.5)
      this.heard[k] = down
    }
  }

  private drop(cancelled: boolean) {
    const h = this.hand
    if (!h) return
    this.hand = null
    this.lamp = [0, 0, 0]
    if (cancelled && !this.up) return
    this.turn((!cancelled && h.far < 4) || this.now.s > 0.2 || this.v > 0.5, false)
  }

  turn(open: boolean, keys: boolean) {
    this.wake()
    if (!this.city) {
      this.waiting = open
      return
    }
    this.to = open
    if (!open) this.over = 0
    const { el, now } = this
    this.back = keys ? el.key : null
    this.raise()
    this.state = "moving"
    el.root.dataset.state = "moving"
    el.dot.style.opacity = "0"
    this.o().onTurn(open)
    if (this.calm) {
      now.s = open ? 1 : 0
      now.lean = open ? 1 : -1
      now.peek = this.v = this.lift = 0
      this.settle()
      now.ease = 0
      now.land = 9
      if (open) {
        this.ring = this.ringAt = 1
        this.ink()
      }
      this.shape()
    }
    this.go()
  }

  private settle() {
    this.state = this.to ? "open" : "folded"
    this.over = this.lift = this.now.peek = 0
    // lying still it looks the same either way, so it's set now for the way it will go next
    this.now.lean = this.to ? -1 : 1
    this.v = 0
    this.since = 0
    this.now.land = 0
    if (!this.to) this.lower()
    this.lay()
    this.back?.focus({ preventScroll: true })
    this.o().onSettle(this.to)
  }

  // ---- The pen --------------------------------------------------------------------------------------------------

  private marks(x: CanvasRenderingContext2D) {
    const pen = this.print.look.pen
    const w = this.g.phone ? 2.6 : 3
    const walk = (d: Drawn | null, alpha: number) => {
      if (!d || alpha <= 0) return
      x.globalAlpha = alpha
      trace(x, d.walk, d.t, pen, w)
      x.fillStyle = pen
      x.beginPath()
      x.arc(d.walk.p[0][0], d.walk.p[0][1], w * 1.5 * Math.min(1, d.t * 14), 0, 7)
      x.fill()
      if (d.note && d.n > 0) trace(x, d.note, d.n, pen, w * 0.72)
    }
    walk(this.old, 1 - this.gone)
    walk(this.drawn, 1)
    x.globalAlpha = 1
    if (this.ring > 0) trace(x, this.print.hoop, this.ring, pen, w * 0.95)
  }

  /** Only the part just written on is printed again. */
  private ink(b: Box = [0, 0, this.g.w, this.g.h]) {
    const { print, patch } = this
    const { K, front, look } = print
    const X = Math.max(0, Math.floor((b[0] - 10) * K))
    const Y = Math.max(0, Math.floor((b[1] - 10) * K))
    const W = Math.min(front.width, Math.ceil((b[2] + 10) * K)) - X
    const H = Math.min(front.height, Math.ceil((b[3] + 10) * K)) - Y
    if (W < 1 || H < 1 || !this.stage) return
    patch.width = W
    patch.height = H
    const x = patch.getContext("2d")!
    x.drawImage(front, X, Y, W, H, 0, 0, W, H)
    x.setTransform(K, 0, 0, K, -X, -Y)
    x.globalCompositeOperation = look.dark ? "lighten" : "darken"
    this.marks(x)
    this.stage.patch(patch, X, Y)
  }

  /** Draws the next bit: the ring, the old walk fading, the new one, then its minutes. True while there's more. */
  private draw(dt: number) {
    const loud = this.o().sound
    if (this.ring < 1) {
      if (this.since < 0.3) return true
      const a = this.ring
      this.ringAt = Math.min(1, this.ringAt + dt / 0.5)
      this.ring = glide(this.ringAt)
      this.ink(boxOf(this.print.hoop, a, this.ring)!)
      if (loud) penSound()
      return true
    }
    if (this.gone < 1) {
      this.gone = Math.min(1, this.gone + dt / 0.16)
      this.ink(join(boxOf(this.old?.walk), boxOf(this.old?.note)))
      if (this.gone < 1) return true
      this.old = null
    }
    const d = this.drawn
    if (!d) return false
    if (d.t < 1) {
      const a = d.t
      this.clock = Math.min(1, this.clock + dt / clamp(d.walk.len / 480, 0.4, 1.15))
      d.t = glide(this.clock)
      this.ink(boxOf(d.walk, a, d.t)!)
      if (d.t === 1) this.clock = 0
    } else if (d.note && d.n < 1) {
      const a = d.n
      this.clock = Math.min(1, this.clock + dt / 0.62)
      d.n = this.clock
      this.ink(boxOf(d.note, a, d.n)!)
    } else return false
    if (loud) penSound()
    return true
  }

  /** The walk from a point of the sheet. Live, it's drawn at once and the minutes wait. */
  private ask(x: number, y: number, live: boolean) {
    const walk = this.print.route(x, y)
    if (!walk) return
    clearTimeout(this.settleNote)
    if (this.ring < 1) {
      this.ring = this.ringAt = 1
      this.ink(boxOf(this.print.hoop)!)
    }
    const was = this.drawn
    if (live || this.calm) {
      const note = live ? null : this.print.note(walk)
      const b = join(boxOf(was?.walk), boxOf(was?.note), boxOf(this.old?.walk), boxOf(this.old?.note), boxOf(walk), boxOf(note))
      this.old = null
      this.gone = 1
      this.drawn = { walk, t: 1, note, n: 1 }
      this.ink(b)
    } else {
      if (was) {
        this.old = was
        this.gone = 0
      }
      this.drawn = { walk, t: 0, note: this.print.note(walk), n: 0 }
    }
    this.clock = 0
    this.lay()
    this.tell(live)
    this.go()
  }

  /** Writes the minutes by the walk that was dragged. */
  private sign() {
    const d = this.drawn
    if (!d) return
    d.note = this.print.note(d.walk)
    d.n = this.calm ? 1 : 0
    this.clock = 0
    if (this.calm) this.ink()
    this.tell(false)
    this.go()
  }

  private tell(live: boolean) {
    const { minutes, metres, from } = this.drawn!.walk
    const [lat, lng] = this.city!.center
    this.o().onWalk({ minutes, metres: Math.round(metres), from: { lat: lat - from[1] / 110574, lng: lng + from[0] / (111320 * Math.cos((lat * Math.PI) / 180)) } }, live)
  }

  // the arrows take you along the streets, to the next place that is another place
  private step(way: Point) {
    const { print, g } = this
    const at = this.drawn ? print.toSheet(this.drawn.walk.from) : ([print.shop[0] - 70, print.shop[1] + 90] as Point)
    for (let n = 1; n < 9; n++) {
      const x = at[0] + way[0] * 14 * n
      const y = at[1] + way[1] * 14 * n
      if (x < g.art.x || y < g.art.y || x > g.art.x + g.art.w || y > g.art.y + g.art.h) return
      const w = this.city!.walkFrom(...print.toGround(x, y))
      const p = w && print.toSheet(w.pts[0])
      if (!p || (p[0] - at[0]) * way[0] + (p[1] - at[1]) * way[1] < 4) continue
      this.ask(x, y, true)
      this.settleNote = window.setTimeout(() => this.sign(), 350)
      return
    }
  }

  // ---- Hands ----------------------------------------------------------------------------------------------------

  private light(e: PointerEvent) {
    const l = this.el.layer
    const r = l.getBoundingClientRect()
    const k = r.width / (l.offsetWidth || 1) || 1
    this.lamp = [(e.clientX - r.left) / k, (e.clientY - r.top) / k, 120]
    this.go()
  }
  private spot(e: PointerEvent): Point {
    const r = this.el.sheet.getBoundingClientRect()
    const A = this.g.art
    return [clamp(e.clientX - r.left, A.x, A.x + A.w), clamp(e.clientY - r.top, A.y, A.y + A.h)]
  }
}
