// <burn-switch>: a theme switch with a live fire in it. Flipping it to dark burns the page from the switch outward;
// flipping it back lets the light open out again. It sets the theme on the page for you (data-theme by default).

import { DARK_POSE, LIGHT_POSE, TO_DARK, TO_LIGHT, stepPose, type SwitchPose, type SwitchStep, type Theme } from "../core/engine"
import { FIRE_FS, FULLSCREEN_VS } from "../core/shaders"
import { STYLES } from "../core/styles"
import { burnPage, isBurning } from "./burn"
import { crackle, puff, tick, whoosh } from "./sound"

export interface BurnSwitchColors {
  /** The frame around the firebox. */
  rim: string
  knob: string
  /** Inside the firebox, behind the flames. */
  inside: string
  /** The fire in the switch. The one in the dark theme is also the fire that crosses the page. */
  flame: string
  focus: string
}

export interface ThemeChangeDetail {
  theme: Theme
}

const TW = 116, KS = 44, TRAVEL = TW - KS - 10
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** Any CSS colour (rgb, lab, oklch...) as numbers, measured by painting it. */
let lumCtx: CanvasRenderingContext2D | null | undefined
function painted(color: string): Uint8ClampedArray | null {
  if (lumCtx === undefined) {
    const c = document.createElement("canvas")
    c.width = c.height = 1
    lumCtx = c.getContext("2d", { willReadFrequently: true })
  }
  if (!lumCtx || !color) return null
  lumCtx.clearRect(0, 0, 1, 1)
  lumCtx.fillStyle = "rgba(0, 0, 0, 0)"
  lumCtx.fillStyle = color
  lumCtx.fillRect(0, 0, 1, 1)
  return lumCtx.getImageData(0, 0, 1, 1).data
}
/** Its brightness; null when transparent. */
function luminance(color: string): number | null {
  const px = painted(color)
  return !px || px[3] < 128 ? null : 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2]
}

/** Turns the fire's orange into another colour and keeps its light and dark, so it still reads as fire. */
function fireFilter(color: string): string {
  const px = painted(color)
  if (!px) return ""
  const [r, g, b] = px
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  const hue = d ? 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) : 24
  return `hue-rotate(${Math.round(hue - 24)}deg) saturate(${(max ? Math.min(1.2, (d / max) * 1.2) : 0).toFixed(2)})`
}

export class BurnSwitchElement extends HTMLElement {
  static observedAttributes = ["theme", "label", "size", "disabled", "colors", "dark-colors"]

  #root: ShadowRoot
  #btn!: HTMLButtonElement
  #knob!: HTMLElement
  #canvas!: HTMLCanvasElement
  #gl: WebGLRenderingContext | null = null
  #u: Record<string, WebGLUniformLocation | null> = {}
  #theme: Theme = "light"
  #pose: SwitchPose = { ...LIGHT_POSE }
  #steps: { from: SwitchPose; step: SwitchStep; t0: number; done: () => void }[] = []
  #t = 0
  #last = 0
  #raf = 0
  #visible = true
  #busy = false
  #io: IntersectionObserver | null = null
  #calm: MediaQueryList | null = null
  #mo: MutationObserver | null = null
  #onVis = () => this.#kick()

  constructor() {
    super()
    this.#root = this.attachShadow({ mode: "open" })
  }

  // ---------- attributes ----------
  /** The current theme. Setting it switches straight away, without the burn; call toggle() for the animated flip. */
  get theme(): Theme { return this.#theme }
  set theme(v: Theme) { this.setAttribute("theme", v === "dark" ? "dark" : "light") }
  /** Selector of the element that carries the theme. Default "html". */
  get target(): string { return this.getAttribute("target") || "html" }
  set target(v: string) { this.setAttribute("target", v) }
  /** Attribute set on the target: data-theme="dark" by default. Use "class" to toggle a "dark" class instead. */
  get themeAttribute(): string { return this.getAttribute("attribute") || "data-theme" }
  /** Milliseconds for the fire to cross the page. Default 2600. */
  get duration(): number { const n = parseFloat(this.getAttribute("duration") || ""); return Number.isFinite(n) && n > 200 ? n : 2600 }
  set duration(v: number) { this.setAttribute("duration", String(v)) }
  get sound(): boolean { return this.hasAttribute("sound") }
  set sound(v: boolean) { this.toggleAttribute("sound", !!v) }
  get disabled(): boolean { return this.hasAttribute("disabled") }
  set disabled(v: boolean) { this.toggleAttribute("disabled", !!v) }

  attributeChangedCallback(name: string, _old: string | null, value: string | null) {
    if (!this.#btn) return
    if (name === "theme") {
      const t: Theme = value === "dark" ? "dark" : "light"
      if (t !== this.#theme && !this.#busy) this.#set(t, false)
    } else if (name === "label") this.#btn.setAttribute("aria-label", value || "Dark mode")
    else if (name === "size") this.#size()
    else if (name === "disabled") this.#btn.disabled = this.disabled
    else this.#paint()
  }

  connectedCallback() {
    if (!this.#btn) this.#render()
    // where to start: the theme attribute, then a saved choice, then whatever the page already shows
    const attr = this.getAttribute("theme")
    const key = this.getAttribute("storage-key")
    let start: Theme = this.#read()
    if (key) { try { const v = localStorage.getItem(key); if (v === "dark" || v === "light") start = v } catch {} }
    if (attr === "dark" || attr === "light") start = attr
    this.#set(start, false)
    this.#io = new IntersectionObserver((e) => { this.#visible = e.some((x) => x.isIntersecting); this.#kick() })
    this.#io.observe(this)
    // follow theme changes made by anything else on the page, like another toggle
    const target = this.#targetEl()
    if (target) {
      this.#mo = new MutationObserver(() => {
        const t = this.#read()
        if (t !== this.#theme && !this.#busy && !isBurning()) this.#set(t, false)
      })
      this.#mo.observe(target, { attributes: true, attributeFilter: [this.themeAttribute === "class" ? "class" : this.themeAttribute] })
    }
    document.addEventListener("visibilitychange", this.#onVis)
    // the fire comes back if reduced motion is turned off while the page is open
    this.#calm = matchMedia("(prefers-reduced-motion: reduce)")
    this.#calm.addEventListener("change", this.#onVis)
    this.#kick()
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.#raf); this.#raf = 0
    this.#io?.disconnect(); this.#io = null
    this.#mo?.disconnect(); this.#mo = null
    document.removeEventListener("visibilitychange", this.#onVis)
    this.#calm?.removeEventListener("change", this.#onVis); this.#calm = null
  }

  /** Flip with the full animation. Resolves when the new theme is in place. */
  async toggle(): Promise<void> {
    if (this.#busy || this.disabled || isBurning()) return
    const to: Theme = this.#theme === "dark" ? "light" : "dark"
    this.#busy = true
    this.#btn.setAttribute("aria-checked", String(to === "dark"))
    // burnstart can be cancelled: the switch still flips, and changing the page is left to whoever cancelled it
    const ours = this.dispatchEvent(new CustomEvent<ThemeChangeDetail>("burnstart", { detail: { theme: to }, bubbles: true, composed: true, cancelable: true }))
    const burn = (duration: number) => {
      if (ours) return burnPage({ to, origin: this.#knobCentre(), duration, apply: () => this.#apply(to), keep: this, filter: this.style.getPropertyValue("--d-fire") })
      this.#theme = to
      this.setAttribute("theme", to)
      return Promise.resolve(false)
    }
    if (this.sound) tick()
    try {
      if (reduce()) {
        if (ours) this.#apply(to)
        else void burn(0)
        this.#pose = { ...(to === "dark" ? DARK_POSE : LIGHT_POSE) }; this.#draw()
      } else if (to === "dark") {
        if (this.sound) whoosh()
        await this.#play(TO_DARK[0])
        this.#btn.classList.add("night")
        const run = burn(this.duration)
        if (this.sound) crackle(this.duration / 1000 + 0.4)
        void this.#play(TO_DARK[1]).then(() => this.#play(TO_DARK[2]))
        await run
      } else {
        if (this.sound) puff()
        this.#btn.classList.remove("night")
        const run = burn(Math.round(this.duration * 0.65))
        await Promise.all([this.#play(TO_LIGHT[0]), run])
      }
    } finally {
      this.#busy = false
      this.dispatchEvent(new CustomEvent<ThemeChangeDetail>("themechange", { detail: { theme: this.#theme }, bubbles: true, composed: true }))
    }
  }

  // ---------- theme ----------
  #targetEl(): Element | null {
    try { return document.querySelector(this.target) } catch { return document.documentElement }
  }
  #read(): Theme {
    const el = this.#targetEl()
    if (!el) return "light"
    if (this.themeAttribute === "class") return el.classList.contains("dark") ? "dark" : "light"
    const set = el.getAttribute(this.themeAttribute)
    if (set === "dark" || set === "light") return set
    // nothing set on the page yet: start from what the page actually shows, then the system setting
    for (const node of [document.body, document.documentElement]) {
      if (!node) continue
      const lum = luminance(getComputedStyle(node).backgroundColor)
      if (lum !== null) return lum < 128 ? "dark" : "light"
    }
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  }
  #apply(t: Theme, persist = true) {
    this.#theme = t
    const el = this.#targetEl()
    if (el) this.themeAttribute === "class" ? el.classList.toggle("dark", t === "dark") : el.setAttribute(this.themeAttribute, t)
    // only a visitor's flip is remembered, never the starting theme
    const key = this.getAttribute("storage-key")
    if (key && persist) { try { localStorage.setItem(key, t) } catch {} }
    if (this.getAttribute("theme") !== t) this.setAttribute("theme", t)
  }
  /** Switch without the page burn: the switch jumps to its resting pose. */
  #set(t: Theme, _animate: boolean) {
    this.#apply(t, false)
    this.#pose = { ...(t === "dark" ? DARK_POSE : LIGHT_POSE) }
    this.#steps = []
    this.#btn.setAttribute("aria-checked", String(t === "dark"))
    this.#btn.classList.toggle("night", t === "dark")
    this.#draw()
  }

  // ---------- rendering ----------
  #render() {
    this.#root.innerHTML = `<style>${STYLES}</style><div class="frame"><button class="fs" part="switch" type="button" role="switch" aria-checked="false"><span class="track" part="track"></span><canvas class="fire"></canvas><span class="knob" part="knob"><span class="pearl"></span></span></button></div>`
    this.#btn = this.#root.querySelector(".fs")!
    this.#knob = this.#root.querySelector(".knob")!
    this.#canvas = this.#root.querySelector("canvas")!
    this.#btn.setAttribute("aria-label", this.getAttribute("label") || "Dark mode")
    this.#btn.disabled = this.disabled
    this.#btn.addEventListener("click", () => void this.toggle())
    this.#size()
    this.#paint()
    const gl = this.#canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false })
    if (gl) {
      const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
      const prog = gl.createProgram()!
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, FULLSCREEN_VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FIRE_FS)); gl.linkProgram(prog); gl.useProgram(prog)
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      for (const n of ["uT", "uI", "uSurge", "uEmber", "uDpr"]) this.#u[n] = gl.getUniformLocation(prog, n)
      this.#gl = gl
    }
  }
  /** The `colors` and `dark-colors` attributes: the rim and the knob keep their light from the top left, whatever the colour. */
  #paint() {
    for (const [t, name] of [["l", "colors"], ["d", "dark-colors"]]) {
      let set: Partial<BurnSwitchColors> = {}
      try { set = JSON.parse(this.getAttribute(name) || "{}") ?? {} } catch {}
      const { rim, knob, inside, flame, focus } = set
      const put = (part: string, value?: string) => value ? this.style.setProperty(`--${t}-${part}`, value) : this.style.removeProperty(`--${t}-${part}`)
      const mix = (c: string, w: string) => `color-mix(in oklab, ${c}, ${w})`
      put("rim", rim && `linear-gradient(180deg, ${mix(rim, "white 12%")} 0%, ${rim} 60%, ${mix(rim, "black 5%")} 100%)`)
      put("knob", knob && `radial-gradient(circle at 36% 30%, ${mix(knob, "white 24%")} 0%, ${knob} 48%, ${mix(knob, "black 12%")} 100%)`)
      put("inside", inside && `radial-gradient(120% 90% at 50% 110%, ${mix(inside, "white 8%")} 0%, ${inside} 55%, ${mix(inside, "black 12%")} 100%)`)
      put("fire", flame && fireFilter(flame))
      put("focus", focus)
    }
  }
  #scale(): number { const n = parseFloat(this.getAttribute("size") || ""); return Number.isFinite(n) && n >= 40 ? n / TW : 1 }
  #size() {
    const s = this.#scale()
    this.style.setProperty("--s", String(s))
    const d = Math.min(2, devicePixelRatio || 1) * s
    this.#canvas.width = Math.round(196 * d); this.#canvas.height = Math.round(204 * d)
    this.#draw()
  }
  #knobCentre(): [number, number] {
    const r = this.#knob.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  #draw() {
    if (!this.#btn) return
    const p = this.#pose
    this.#knob.style.transform = `translateX(${(p.x * TRAVEL).toFixed(2)}px)`
    this.#btn.style.setProperty("--warm", p.warm.toFixed(3))
    const gl = this.#gl
    if (!gl) return
    gl.viewport(0, 0, this.#canvas.width, this.#canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(this.#u.uT, this.#t); gl.uniform1f(this.#u.uI, p.flame); gl.uniform1f(this.#u.uSurge, p.surge); gl.uniform1f(this.#u.uEmber, p.ember)
    gl.uniform1f(this.#u.uDpr, Math.min(2, devicePixelRatio || 1) * this.#scale())
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /** Runs one step of the switch's pose. The fire itself always flickers while the switch is on screen. */
  #play(step: SwitchStep): Promise<void> {
    return new Promise((done) => { this.#steps = [{ from: { ...this.#pose }, step, t0: this.#t, done }]; this.#kick() })
  }
  #kick() { if (!this.#raf && this.isConnected) this.#raf = requestAnimationFrame(this.#frame) }
  #frame = (now: number) => {
    this.#raf = 0
    const dt = Math.min(0.033, (now - (this.#last || now)) / 1000)
    this.#last = now
    this.#t += reduce() ? 0 : dt
    const s = this.#steps[0]
    if (s) {
      const k = (this.#t - s.t0) / (s.step.ms / 1000)
      this.#pose = stepPose(s.from, s.step, k)
      if (k >= 1) { this.#steps = []; s.done() }
    }
    this.#draw()
    // the flames keep moving while the switch is visible; nothing runs off screen or in a hidden tab
    const live = this.#steps.length > 0 || (this.#visible && !document.hidden && !reduce())
    if (live) this.#raf = requestAnimationFrame(this.#frame)
    else this.#last = 0
  }
}
