import { css } from "../core/color"
import { fontSpecs } from "../core/fonts"
import { fitDesk } from "../core/layout"
import { mount } from "../core/machine"
import { COLOUR_KEYS, cssVars, paletteFor, resolve, withColours, type Theme } from "../core/palette"
import { lum } from "../core/color"
import { markup, styles } from "../core/styles"

export interface CopiedDetail {
  value: string
}

// how much of the pearl light and of the shadows each finish keeps
const FINISH: Record<string, [sheen: number, depth: number]> = { soft: [0.4, 0.45], flat: [0, 0] }

const DEFAULTS = { label: "Email", value: "hello@example.com", mark: "" }

/**
 * <photo-copier value="hello@example.com"></photo-copier>
 *
 * A copy-to-clipboard button as a desktop photocopier. Put the slip on the glass (drag or click it),
 * the lamp scans it, a toner copy slides into the tray, and taking the copy out copies the value.
 */
export class PhotoCopierElement extends HTMLElement {
  static observedAttributes = [
    "label", "value", "mark", "theme",
    ...COLOUR_KEYS.flatMap((k) => [k, `light-${k}`, `dark-${k}`]),
    "value-font", "value-weight", "value-style", "label-font", "label-weight", "label-style",
    "sound", "haptics", "copies", "still", "colors", "dark-colors", "finish", "size",
  ]

  private root: ShadowRoot
  private desk: HTMLDivElement
  private stop?: () => void
  private key = ""
  private sized = ""
  private pending = 0
  private generation = 0
  private ro = new ResizeObserver(() => this.fit())
  private dark = matchMedia("(prefers-color-scheme: dark)")
  private motion = matchMedia("(prefers-reduced-motion: reduce)")
  private onScheme = () => this.schedule()

  constructor() {
    super()
    this.root = this.attachShadow({ mode: "open" })
    this.root.innerHTML = `<style>${styles}</style><div class="cp-desk"></div>`
    this.desk = this.root.querySelector(".cp-desk")!
  }

  connectedCallback() {
    this.ro.observe(this)
    this.dark.addEventListener("change", this.onScheme)
    this.fit()
    this.schedule()
  }

  disconnectedCallback() {
    this.ro.disconnect()
    this.dark.removeEventListener("change", this.onScheme)
    cancelAnimationFrame(this.pending)
    this.pending = 0
    this.generation++
    this.stop?.()
    this.stop = undefined
    this.key = ""
  }

  attributeChangedCallback() {
    if (this.isConnected) this.schedule()
  }

  private text(name: keyof typeof DEFAULTS) {
    return this.getAttribute(name) ?? DEFAULTS[name]
  }
  private on(name: string) {
    const value = this.getAttribute(name)
    return value === null || !["off", "false", "0", "no"].includes(value.trim().toLowerCase())
  }
  private get resolvedTheme(): "light" | "dark" {
    const theme = (this.getAttribute("theme") || "dark") as Theme
    return theme === "auto" ? (this.dark.matches ? "dark" : "light") : theme === "light" ? "light" : "dark"
  }
  private attr = (name: string) => this.getAttribute(name)

  /** Coalesce attribute changes into one update per frame. */
  private schedule() {
    if (this.pending) return
    this.pending = requestAnimationFrame(() => {
      this.pending = 0
      this.update()
    })
  }

  private fit() {
    const { k, x, y } = fitDesk(this.clientWidth, this.clientHeight)
    this.desk.style.transform = `translate(${x}px, ${y}px) scale(${k})`
  }

  private update() {
    const size = parseFloat(this.attr("size") ?? "")
    this.style.width = size > 0 ? `${size}px` : this.style.width === this.sized ? "" : this.style.width
    this.sized = size > 0 ? this.style.width : ""
    const [sheen, depth0] = FINISH[this.attr("finish") ?? ""] ?? []
    if (sheen != null) this.desk.style.setProperty("--_sheen", String(sheen))
    else this.desk.style.removeProperty("--_sheen")
    const attr = withColours(this.resolvedTheme, this.attr)
    const chosen = paletteFor(this.resolvedTheme, attr)
    const own = (key: string) => [attr(`${this.resolvedTheme}-${key}`), attr(key)].some((x) => x !== null && x.trim() !== "")
    // The accent follows the site's own (--cw-accent, else its key, black or white too), unless one was set on the copier
    // itself: the machine never brings a colour the site doesn't have. The same goes for the body (--cw-surface), the
    // tray's well (--cw-sunk, else the body's) and the shadows' strength (--cw-depth). The printed ink stays: it sits on
    // white paper.
    const bridged = own("accent") ? null : (themeColour(this, "--cw-accent") ?? themeColour(this, "--cw-key"))
    const surface = own("body") ? null : themeColour(this, "--cw-surface")
    const sunk = own("tray") ? null : (themeColour(this, "--cw-sunk") ?? surface)
    const depth = own("strength") ? NaN : depth0 ?? parseFloat(getComputedStyle(this).getPropertyValue("--cw-depth"))
    const palette = resolve({
      ...chosen,
      ...(bridged ? { accent: bridged } : null),
      ...(surface ? { body: surface } : null),
      ...(sunk ? { tray: sunk } : null),
      ...(Number.isFinite(depth) ? { strength: chosen.strength * depth } : null),
    })
    const fonts = fontSpecs(this.attr)
    for (const [name, value] of Object.entries(cssVars(palette, fonts.value.family))) this.desk.style.setProperty(name, value)
    // A light body gets its own finish (.cp-light in styles.ts): white faces, hairline cool edges, soft shadows.
    this.desk.classList.toggle("cp-light", lum(palette.body) > 0.5)

    const still = this.getAttribute("still")
    const content = { label: this.text("label"), value: this.text("value"), mark: this.text("mark") }
    const keepCopies = (this.getAttribute("copies") || "stay") !== "clear"
    // Only what is printed or drawn into textures needs a rebuild. Body, tray and shadow are plain CSS.
    const key = [content.label, content.value, content.mark, css(palette.accent), css(palette.paper), css(palette.ink), still ?? "live", keepCopies, JSON.stringify(fonts)].join("|")
    if (key === this.key) return
    this.key = key

    this.stop?.()
    this.stop = undefined
    const run = ++this.generation
    const fontsReady = document.fonts
      ? Promise.all([
          document.fonts.load(`${fonts.value.style} ${fonts.value.weight} 19px ${fonts.value.family}`),
          document.fonts.load(`${fonts.label.style} ${fonts.label.weight} 9px ${fonts.label.family}`),
        ]).catch(() => undefined)
      : Promise.resolve()
    Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]).then(() => {
      if (run !== this.generation) return
      this.desk.innerHTML = markup
      this.stop = mount(this.desk, {
        ...content,
        accent: palette.accent,
        paper: palette.paper,
        ink: palette.ink,
        live: still === null,
        canvasState: still === "tray" ? "tray" : "rest",
        keepCopies,
        reduced: () => this.motion.matches,
        sound: () => this.on("sound"),
        haptics: () => this.on("haptics"),
        onCopy: () => this.dispatchEvent(new CustomEvent<CopiedDetail>("copied", { detail: { value: content.value }, bubbles: true, composed: true })),
        valueFont: fonts.value,
        labelFont: fonts.label,
      })
      this.dispatchEvent(new CustomEvent("ready", { bubbles: true, composed: true }))
    })
  }
}

/** A custom property's colour as "rgb(r, g, b)", whatever colour space it was written in, or null if unset. */
function themeColour(el: Element, name: string): string | null {
  const value = getComputedStyle(el).getPropertyValue(name).trim()
  if (!value) return null
  try {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return null
    ctx.fillStyle = "#000"
    ctx.fillStyle = value
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return a === 0 ? null : `rgb(${r}, ${g}, ${b})`
  } catch {
    return null
  }
}
