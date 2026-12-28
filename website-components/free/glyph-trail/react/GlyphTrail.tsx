"use client"

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"

// A field of small glyphs that draws a slow drifting gradient, or your image, as an ordered dither, with a
// cursor trail of its own glyphs that bloom out and fade. Every glyph is a pixel mask written straight into one
// canvas buffer at device resolution, and frames only run while it is on screen and something moves.

/** Every colour it uses. Any CSS colour; leave a key out to keep its default. */
export interface GlyphTrailColors {
  /** Behind the glyphs. Transparent by default, so the page shows through. */
  background: string
  /** The pattern's glyphs. */
  ink: string
  /** The glyphs the cursor leaves behind. */
  trail: string
}

export interface GlyphTrailProps {
  /** An image turned into glyphs. Leave it out for the drifting gradient. Needs CORS when on another domain. */
  image?: string
  /** Size of each glyph cell in px. Shapes read best from 8 up. */
  cellSize?: number
  /** The shape family for the tones. Mixed steps through dot, plus, cross, ring, diamond and square. */
  glyphs?: "mixed" | "circles" | "lines" | "crosses"
  /** How shapes mix between tones: 8 blends smoother, 4 gives a more regular rhythm. */
  matrix?: 8 | 4
  /** Pushes tones apart. Higher means harder shapes. */
  contrast?: number
  /** Positive lightens, negative darkens. */
  brightness?: number
  /** Swaps light and dark areas. */
  invert?: boolean
  /** The glyphs the trail grows through: beads go dot to disc, stars plus to asterisk, frames outline to square. */
  trail?: "beads" | "stars" | "frames"
  /** Brush size of the trail in px. */
  radius?: number
  /** How bold the trail gets. Above 1 fills its core. */
  strength?: number
  /** Roughly how long the trail takes to fade, in seconds. */
  duration?: number
  /** How much the trail blooms outward as it fades. 0 keeps a crisp line. */
  spread?: number
  /** Whether finger drags on phones and tablets paint the trail. */
  touch?: boolean
  /** Lets the trail draw itself across the field while nobody points at it. Off for reduced motion and on touch screens, like the drift. */
  wander?: boolean
  /** Drift speed of the gradient. 0 keeps it still. Always still with an image and for reduced motion. */
  drift?: number
  /** How strongly it shows, 0 to 1. Default 1. The background colour stays as it is. */
  opacity?: number
  /** How broad the gradient's folds are: below 1 shows more of the pattern, above 1 zooms in. */
  patternSize?: number
  /** Colours in the light theme. */
  colors?: Partial<GlyphTrailColors>
  /** Colours in the dark theme. */
  darkColors?: Partial<GlyphTrailColors>
  theme?: "light" | "dark" | "auto"
  className?: string
  style?: CSSProperties
}

// The first frame is drawn before the browser paints, so it never shows an empty field. useLayoutEffect warns
// during server rendering, so it falls back to useEffect there.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

// Ordered-dither thresholds (Bayer matrices), each moved to the middle of its step.
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64)

// Glyph shapes, as tests on a cell's coordinates u and v in -1..1. t is the thinnest stroke that still shows at
// the cell's pixel size.
type Shape = (u: number, v: number, t: number) => boolean
const disc = (r: number): Shape => (u, v) => u * u + v * v < r * r
const ring = (r: number, w: number): Shape => (u, v, t) => Math.abs(Math.hypot(u, v) - r) < Math.max(w, t)
const plus = (len: number, w = 0): Shape => (u, v, t) => {
  const h = Math.max(w, t)
  return (Math.abs(u) < h && Math.abs(v) < len) || (Math.abs(v) < h && Math.abs(u) < len)
}
const cross = (len: number, w = 0): Shape => (u, v, t) => {
  const h = Math.max(w, t) * 1.4
  return Math.abs(u) < len && Math.abs(v) < len && (Math.abs(u - v) < h || Math.abs(u + v) < h)
}
const diamond = (r: number): Shape => (u, v) => Math.abs(u) + Math.abs(v) < r
const square = (r: number): Shape => (u, v) => Math.abs(u) < r && Math.abs(v) < r
const hollow = (r: number): Shape => (u, v, t) => {
  const m = Math.max(Math.abs(u), Math.abs(v))
  return m < r && m > r - Math.max(0.2, t * 2)
}
const diagonal = (w: number): Shape => (u, v, t) => Math.abs(u + v) < Math.max(w, t)
const either = (...shapes: Shape[]): Shape => (u, v, t) => shapes.some((f) => f(u, v, t))

// Lightest to darkest. Level 0 is an empty cell.
const INK: Record<string, Shape[]> = {
  mixed: [disc(0.26), plus(0.6), cross(0.6), ring(0.58, 0.12), diamond(0.95), square(0.8)],
  circles: [disc(0.2), disc(0.34), disc(0.48), disc(0.62), disc(0.76), disc(0.92)],
  lines: [diagonal(0.1), diagonal(0.22), diagonal(0.36), diagonal(0.52), diagonal(0.7), diagonal(0.95)],
  crosses: [plus(0.3), plus(0.55), plus(0.8), plus(0.85, 0.2), plus(0.9, 0.34), plus(0.95, 0.5)],
}
// Faint to strong.
const TRAIL: Record<string, Shape[]> = {
  beads: [disc(0.22), ring(0.5, 0.12), disc(0.6), disc(0.85)],
  stars: [disc(0.2), plus(0.55), either(plus(0.75), cross(0.6)), either(plus(0.9, 0.14), cross(0.75, 0.1))],
  frames: [square(0.2), hollow(0.55), hollow(0.85), either(hollow(0.9), square(0.4))],
}

// Each shape rasterised once into a cell-sized coverage mask, 0 to 16 per pixel from a 4 x 4 grid of samples,
// so curves and diagonals get smooth, sharp edges like a vector drawing.
function masks(shapes: Shape[], cell: number) {
  const minStroke = 1.1 / cell
  return shapes.map((shape) => {
    const mask = new Uint8Array(cell * cell)
    for (let y = 0; y < cell; y++)
      for (let x = 0; x < cell; x++) {
        let hits = 0
        for (let sy = 0; sy < 4; sy++) {
          const v = ((y + (sy + 0.5) / 4) / cell) * 2 - 1
          for (let sx = 0; sx < 4; sx++) if (shape(((x + (sx + 0.5) / 4) / cell) * 2 - 1, v, minStroke)) hits++
        }
        mask[y * cell + x] = hits
      }
    return mask
  })
}

// A computed rgb() or rgba() colour as one little-endian ABGR word, the pixel buffer's format.
// Painted on one pixel and read back, because a mixed colour comes as color(srgb 0.6 0.6 0.6), or in another colour
// space, and not as rgb().
let dot: CanvasRenderingContext2D | null | undefined
function pack(css: string) {
  if (dot === undefined) {
    const c = document.createElement("canvas")
    c.width = c.height = 1
    dot = c.getContext("2d", { willReadFrequently: true })
  }
  if (!dot) return 0
  dot.clearRect(0, 0, 1, 1)
  dot.fillStyle = css
  dot.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 0] = dot.getImageData(0, 0, 1, 1).data
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
}
// A packed colour with its alpha scaled, and two packed colours mixed, t from 0 (a) to 1 (b).
const fade = (c: number, t: number) => ((Math.round((c >>> 24) * t) << 24) | (c & 0xffffff)) >>> 0
const mix = (a: number, b: number, t: number) => {
  let out = 0
  for (let shift = 0; shift < 32; shift += 8) out |= Math.round(((a >>> shift) & 255) * (1 - t) + ((b >>> shift) & 255) * t) << shift
  return out >>> 0
}
// A colour laid over the background at each of the 17 coverages, as packed pixels.
const coverage = (bg: number, c: number) =>
  Uint32Array.from({ length: 17 }, (_, k) => {
    const ac = ((c >>> 24) / 255) * (k / 16)
    const ab = (bg >>> 24) / 255
    const a = ac + ab * (1 - ac)
    if (a <= 0) return 0
    let out = Math.round(a * 255) << 24
    for (let shift = 0; shift < 24; shift += 8) out |= Math.round((((c >>> shift) & 255) * ac + ((bg >>> shift) & 255) * ab * (1 - ac)) / a) << shift
    return out >>> 0
  })
const luminance = (c: number) => 0.2126 * (c & 255) + 0.7152 * ((c >>> 8) & 255) + 0.0722 * ((c >>> 16) & 255)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

// The theme's colours as packed pixels. base is the page colour under a transparent background.
type Palette = { bg: number; ink: number; trail: number; base: number }

const DARK = `
  --_bg:var(--cwd-background,transparent);
  --_ink:var(--cwd-ink,color-mix(in srgb,var(--cw-ink,#F2F3F5) 29.4%,var(--_base)));
  --_base:var(--cw-page,var(--cw-surface,#111214));
  --_trail:var(--cwd-trail,var(--cw-accent,var(--cw-ink,#F2F3F5)))`
// The four empty <i> elements resolve the theme's colours so the canvas can read them.
// A background layer: the trail takes the ink and the page colour under it the surface. It has no key, well,
// corners, sheen or shadow, and it fills its parent, so it has no width of its own in a shrink-to-fit one.
const CSS = `
.cwgt{
  --_bg:var(--cwl-background,transparent);
  --_ink:var(--cwl-ink,color-mix(in srgb,var(--cw-ink,#111214) 37%,var(--_base)));
  --_base:var(--cw-page,var(--cw-surface,#FFFFFF));
  --_trail:var(--cwl-trail,var(--cw-accent,var(--cw-ink,#111214)));
  position:relative;display:block;width:100%;height:100%;min-height:120px;overflow:hidden;pointer-events:none;line-height:0;background:var(--_bg)}
.cwgt[data-theme=dark]{${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .cwgt[data-theme=auto]{${DARK}}}
:root[data-theme=dark] .cwgt[data-theme=auto]{${DARK}}
.cwgt canvas{position:absolute;top:0;left:0;display:block}
.cwgt i{position:absolute;width:0;height:0;overflow:hidden}
.cwgt i:nth-of-type(1){color:var(--_bg)}
.cwgt i:nth-of-type(2){color:var(--_ink)}
.cwgt i:nth-of-type(3){color:var(--_trail)}
.cwgt i:nth-of-type(4){color:var(--_base)}
`

export function GlyphTrail({
  image,
  cellSize = 8,
  glyphs = "mixed",
  matrix = 8,
  contrast = 1,
  brightness = 0,
  invert = false,
  trail = "beads",
  radius = 40,
  strength = 1.1,
  duration = 2.4,
  spread = 0.2,
  touch = true,
  wander = false,
  drift = 1,
  patternSize = 0.45,
  opacity,
  colors,
  darkColors,
  theme = "auto",
  className,
  style,
}: GlyphTrailProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [look, setLook] = useState<Palette | null>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [still, setStill] = useState(false)
  const clockRef = useRef({ time: 0, woke: 0 })
  const latest = useRef({ radius, strength, duration, spread, touch, wander, drift, still })
  latest.current = { radius, strength, duration, spread, touch, wander, drift, still }

  // The colours the theme resolves to, read from CSS, and read again when the page's theme changes.
  const lookKey = JSON.stringify([colors, darkColors, theme])
  useIsoLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => {
      const [bg, ink, trailColour, base] = Array.from(el.querySelectorAll("i")).map((probe) => pack(getComputedStyle(probe).color))
      const next = { bg: bg ?? 0, ink: ink ?? 0, trail: trailColour ?? 0, base: base ?? 0 }
      setLook((prev) => (prev && prev.bg === next.bg && prev.ink === next.ink && prev.trail === next.trail && prev.base === next.base ? prev : next))
    }
    read()
    const mo = new MutationObserver(read)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] })
    const mq = matchMedia("(prefers-color-scheme: dark)")
    mq.addEventListener("change", read)
    return () => {
      mo.disconnect()
      mq.removeEventListener("change", read)
    }
  }, [lookKey])

  // No drift for reduced motion, or on touch screens, to spare the battery and keep scrolling smooth.
  useEffect(() => {
    const queries = [matchMedia("(prefers-reduced-motion: reduce)"), matchMedia("(hover: none)")]
    const update = () => setStill(queries.some((q) => q.matches))
    update()
    queries.forEach((q) => q.addEventListener("change", update))
    return () => queries.forEach((q) => q.removeEventListener("change", update))
  }, [])

  useEffect(() => {
    if (!image) return setImg(null)
    let current = true
    const picture = new Image()
    picture.crossOrigin = "anonymous"
    picture.onload = () => current && setImg(picture)
    picture.onerror = () => current && setImg(null)
    picture.src = image
    return () => {
      current = false
    }
  }, [image])

  const drifting = drift > 0 && !still
  useIsoLayoutEffect(() => {
    const host = root.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!host || !canvas || !ctx || !look) return

    const cell = Math.max(4, Math.round(cellSize))
    const patternScale = Math.max(0.1, patternSize)
    const thresholds = matrix === 4 ? BAYER4 : BAYER8
    const matrixSize = matrix === 4 ? 4 : 8
    const matrixMask = matrixSize - 1
    const half = matrixSize >> 1
    const bgColour = look.bg
    // Glyphs carry the ink, so with light ink the bright parts of an image get the most glyphs.
    const lightInk = luminance(look.ink) > luminance(bgColour >>> 24 > 8 ? bgColour : look.base)
    const inkShapes = INK[glyphs] ?? INK.mixed!
    const trailShapes = TRAIL[trail] ?? TRAIL.beads!
    const inkLevels = inkShapes.length
    const trailLevels = trailShapes.length
    // A tonal print: the lightest glyphs are a little fainter than the boldest, and the trail's faint edge sits
    // between ink and trail, so the trail grows out of the field instead of stamping on it.
    const inkColours = inkShapes.map((_, l) => coverage(bgColour, fade(look.ink, 0.76 + (0.24 * l) / Math.max(1, inkLevels - 1))))
    const trailColours = trailShapes.map((_, l) => coverage(bgColour, mix(look.ink, look.trail, Math.min(1, 0.45 + (0.55 * l) / Math.max(1, trailLevels - 2)))))

    let cellPx = 0
    let inkMasks: Uint8Array[] = []
    let trailMasks: Uint8Array[] = []
    let cols = 0
    let rows = 0
    let rowPixels = 0
    let dark = new Float32Array(0)
    let field = new Float32Array(0)
    let next = new Float32Array(0)
    // What each cell shows now: 0 empty, 1 up the ink levels, 16 up the trail levels. -1 forces a redraw.
    let shown = new Int8Array(0)
    let data: ImageData | null = null
    let pixels: Uint32Array | null = null
    let usingImage = false
    // Kept across theme and prop changes, so the pattern carries on where it was instead of jumping back.
    const clock = clockRef.current

    const tone = (d: number) => {
      const v = (d - 0.5) * contrast + 0.5 - brightness
      return clamp01(invert ? 1 - v : v)
    }
    const sampleGradient = () => {
      const h = Math.max(1, (rows * cell) / patternScale)
      for (let y = 0; y < rows; y++) {
        const py = (y * cell) / patternScale
        for (let x = 0; x < cols; x++) {
          const qx = (x * cell) / patternScale
          // Slow broad folds over the full tonal range, so every glyph level shows.
          const d =
            0.46 +
            0.27 * Math.sin((qx + py) * 0.005 + clock.time * 0.3) +
            0.17 * Math.sin((qx * 0.45 - py) * 0.008 - clock.time * 0.2) +
            0.08 * Math.sin((qx + py * 1.3) * 0.016 + clock.time * 0.25) +
            (py / h - 0.5) * 0.12
          dark[y * cols + x] = tone(d)
        }
      }
    }
    const sampleImage = () => {
      if (!img) return false
      try {
        const scratch = document.createElement("canvas")
        scratch.width = cols
        scratch.height = rows
        const scratchCtx = scratch.getContext("2d", { willReadFrequently: true })
        if (!scratchCtx) return false
        scratchCtx.imageSmoothingQuality = "high"
        const scale = Math.max(cols / img.naturalWidth, rows / img.naturalHeight)
        const dw = img.naturalWidth * scale
        const dh = img.naturalHeight * scale
        scratchCtx.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh)
        const rgba = scratchCtx.getImageData(0, 0, cols, rows).data
        for (let i = 0; i < cols * rows; i++) {
          const alpha = rgba[i * 4 + 3]! / 255
          const light = (0.2126 * rgba[i * 4]! + 0.7152 * rgba[i * 4 + 1]! + 0.0722 * rgba[i * 4 + 2]!) * alpha + 255 * (1 - alpha)
          dark[i] = tone(lightInk ? light / 255 : 1 - light / 255)
        }
        return true
      } catch {
        // An image from another domain without CORS can't be read, so the gradient stays.
        return false
      }
    }
    // One cell: cleared to the background, then its glyph's mask in its colour.
    const paintCell = (cellX: number, cellY: number, mask: Uint8Array | null, lut: Uint32Array | null) => {
      if (!pixels) return
      let offset = cellY * cellPx * rowPixels + cellX * cellPx
      let bit = 0
      for (let y = 0; y < cellPx; y++) {
        if (mask && lut) for (let x = 0; x < cellPx; x++) pixels[offset + x] = lut[mask[bit++]!]!
        else pixels.fill(bgColour, offset, offset + cellPx)
        offset += rowPixels
      }
    }
    // Only cells whose glyph changed are painted, and only the box round them is sent to the canvas, so a slow
    // drift costs a few cells a frame, not the whole field.
    const draw = () => {
      if (!pixels || !data) return
      let x0 = cols
      let y0 = rows
      let x1 = -1
      let y1 = -1
      for (let y = 0; y < rows; y++) {
        const inkRow = (y & matrixMask) * matrixSize
        const trailRow = ((y + 1) & matrixMask) * matrixSize
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x
          // The trail reads an offset threshold so it doesn't lock onto the ink pattern.
          const trailLevel = Math.min(trailLevels, Math.floor(clamp01(field[i]!) * trailLevels + thresholds[trailRow + ((x + half) & matrixMask)]! - 0.25))
          const code = trailLevel > 0 ? 16 + trailLevel : Math.max(0, Math.min(inkLevels, Math.floor(dark[i]! * inkLevels + thresholds[inkRow + (x & matrixMask)]!)))
          if (code === shown[i]) continue
          shown[i] = code
          if (code > 16) paintCell(x, y, trailMasks[code - 17]!, trailColours[code - 17]!)
          else if (code > 0) paintCell(x, y, inkMasks[code - 1]!, inkColours[code - 1]!)
          else paintCell(x, y, null, null)
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      if (x1 >= 0) ctx.putImageData(data, 0, 0, x0 * cellPx, y0 * cellPx, (x1 - x0 + 1) * cellPx, (y1 - y0 + 1) * cellPx)
    }
    // The field is drawn at the pixels it really covers on screen: the device's pixel ratio times any scale a
    // parent's transform gives it, capped at 4, so glyph edges stay crisp in a zoomed preview too.
    const pixelScale = () => {
      const zoom = host.getBoundingClientRect().width / (host.offsetWidth || 1)
      return Math.min(4, Math.max(1, (devicePixelRatio || 1) * (Number.isFinite(zoom) && zoom > 0 ? zoom : 1)))
    }
    const resize = () => {
      const nextCols = Math.max(1, Math.ceil(host.offsetWidth / cell))
      const nextRows = Math.max(1, Math.ceil(host.offsetHeight / cell))
      const nextPx = Math.max(cell, Math.round(cell * pixelScale()))
      if (nextCols === cols && nextRows === rows && nextPx === cellPx && data) return
      if (nextPx !== cellPx) {
        cellPx = nextPx
        inkMasks = masks(inkShapes, cellPx)
        trailMasks = masks(trailShapes, cellPx)
      }
      const sized = nextCols !== cols || nextRows !== rows
      cols = nextCols
      rows = nextRows
      rowPixels = cols * cellPx
      canvas.width = rowPixels
      canvas.height = rows * cellPx
      canvas.style.width = `${cols * cell}px`
      canvas.style.height = `${rows * cell}px`
      if (sized || !data) {
        dark = new Float32Array(cols * rows)
        field = new Float32Array(cols * rows)
        next = new Float32Array(cols * rows)
        shown = new Int8Array(cols * rows)
        usingImage = sampleImage()
        if (!usingImage) sampleGradient()
      }
      data = ctx.createImageData(rowPixels, rows * cellPx)
      pixels = new Uint32Array(data.data.buffer)
      pixels.fill(bgColour)
      shown.fill(-1)
      draw()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    // A parent's zoom changes the pixels it covers without changing its size, so check again on window resizes.
    addEventListener("resize", resize)

    // The pointer only counts while it is over the field, or within a brush of it.
    let lastX: number | null = null
    let lastY: number | null = null
    let pointerX: number | null = null
    let pointerY: number | null = null
    // a finger that has lifted ends its line, so the next one starts its own
    let lifted = false
    const onLift = () => {
      if (pointerX === null) return
      lifted = true
      kick()
    }
    const onMove = (e: PointerEvent) => {
      // fingers are followed below: the browser stops telling pointers about them once the page scrolls
      if (e.pointerType === "touch" || (e.pointerType !== "mouse" && !latest.current.touch)) return
      follow(e.clientX, e.clientY)
    }
    const onTouch = (e: TouchEvent) => {
      const finger = e.touches[0]
      if (finger && latest.current.touch) follow(finger.clientX, finger.clientY)
    }
    const follow = (clientX: number, clientY: number) => {
      if (lifted) {
        lifted = false
        lastX = lastY = null
      }
      const box = host.getBoundingClientRect()
      const scale = box.width / (host.offsetWidth || 1)
      const margin = latest.current.radius * scale
      if (clientX < box.left - margin || clientX > box.right + margin || clientY < box.top - margin || clientY > box.bottom + margin) {
        lastX = lastY = pointerX = pointerY = null
        return
      }
      pointerX = (clientX - box.left) / scale / cell
      pointerY = (clientY - box.top) / scale / cell
      if (Math.abs(Math.round(cell * Math.min(4, Math.max(1, (devicePixelRatio || 1) * scale))) - cellPx) > 0) resize()
      kick()
    }
    const onLeave = () => {
      lastX = lastY = pointerX = pointerY = null
      kick()
    }
    addEventListener("pointermove", onMove, { passive: true })
    addEventListener("touchmove", onTouch, { passive: true })
    addEventListener("touchend", onLift)
    addEventListener("touchcancel", onLift)
    document.addEventListener("pointerleave", onLeave)
    addEventListener("blur", onLeave)

    const stamp = (x: number, y: number, r: number, peak: number) => {
      const x0 = Math.max(0, Math.floor(x - r))
      const x1 = Math.min(cols - 1, Math.ceil(x + r))
      const y0 = Math.max(0, Math.floor(y - r))
      const y1 = Math.min(rows - 1, Math.ceil(y + r))
      for (let yy = y0; yy <= y1; yy++)
        for (let xx = x0; xx <= x1; xx++) {
          const d = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r)
          if (d >= 1) continue
          const v = peak * (1 - d) * (1 - d)
          const i = yy * cols + xx
          if (v > field[i]!) field[i] = v
        }
    }

    // By itself the trail crosses the field in a long wave with two small loops, rests, and comes back another way.
    let idle = 0
    let roamX: number | null = null
    let roamY = 0
    const roam = (dt: number, brush: number, peak: number) => {
      idle += dt
      // the first lap starts a little way in, so the trail is at the edge the moment it sets off
      const gone = Math.max(0, idle - 0.6) + 1.1
      const lap = Math.floor(gone / 7.2)
      const t = (gone % 7.2) / 5.4
      if (idle < 0.6 || t >= 1) {
        roamX = null
        return false
      }
      const s = t - Math.sin(t * 2 * Math.PI) * 0.06
      const along = -0.07 + 1.14 * s - 0.075 * Math.sin(s * 4 * Math.PI)
      const x = cols * (lap % 2 ? 1 - along : along)
      const y = rows * (0.5 + 0.24 * Math.sin(s * 2.4 * Math.PI + lap * 2.3) + 0.15 * Math.cos(s * 4 * Math.PI))
      const fromX = roamX ?? x
      const fromY = roamX === null ? y : roamY
      const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / (brush * 0.3)))
      for (let step = 1; step <= steps; step++) stamp(fromX + ((x - fromX) * step) / steps, fromY + ((y - fromY) * step) / steps, brush, peak)
      roamX = x
      roamY = y
      return true
    }

    let raf = 0
    let last = 0
    let alive = false
    let onScreen = true
    const kick = () => {
      if (raf || !onScreen || document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const tick = (now: number) => {
      raf = 0
      if (!onScreen || document.hidden) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const opts = latest.current
      const brush = Math.max(1, opts.radius / cell)
      let dirty = false
      // Stamp along the path since the last frame, so fast moves stay continuous.
      if (pointerX !== null && pointerY !== null) {
        if (lastX === null || lastY === null) stamp(pointerX, pointerY, brush, opts.strength)
        else if (pointerX !== lastX || pointerY !== lastY) {
          const dx = pointerX - lastX
          const dy = pointerY - lastY
          const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (brush * 0.3)))
          for (let step = 1; step <= steps; step++) stamp(lastX + (dx * step) / steps, lastY + (dy * step) / steps, brush, opts.strength)
        }
        if (lastX !== pointerX || lastY !== pointerY) alive = dirty = true
        lastX = pointerX
        lastY = pointerY
      }
      if (lifted) {
        lifted = false
        lastX = lastY = pointerX = pointerY = null
      }
      const roaming = opts.wander && !opts.still && pointerX === null
      if (roaming) {
        if (roam(dt, brush, opts.strength)) alive = dirty = true
      } else {
        idle = 0
        roamX = null
      }
      // Bloom and fade: each cell eases toward its neighbours' average, and everything decays.
      if (alive) {
        const decay = Math.pow(0.03, dt / Math.max(0.1, opts.duration))
        const blend = Math.min(1, opts.spread * dt * 30)
        let max = 0
        for (let y = 0; y < rows; y++) {
          const up = y > 0 ? -cols : 0
          const down = y < rows - 1 ? cols : 0
          for (let x = 0; x < cols; x++) {
            const i = y * cols + x
            const here = field[i]!
            const avg = ((x > 0 ? field[i - 1]! : here) + (x < cols - 1 ? field[i + 1]! : here) + field[i + up]! + field[i + down]!) * 0.25
            const v = (here + (avg - here) * blend) * decay
            next[i] = v
            if (v > max) max = v
          }
        }
        ;[field, next] = [next, field]
        if (max < 0.004) {
          field.fill(0)
          alive = false
        }
        dirty = true
      }
      const moving = opts.drift > 0 && !usingImage && !opts.still
      if (moving) {
        // The drift eases in over its first three seconds, so it wakes gently and its first frames match a
        // still taken at the start.
        clock.woke = Math.min(3, clock.woke + dt)
        clock.time += dt * opts.drift * (clock.woke / 3) * (clock.woke / 3)
        sampleGradient()
        dirty = true
      }
      if (dirty) draw()
      if (moving || alive || roaming) raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting
      if (onScreen) kick()
    })
    io.observe(host)
    const onVisibility = () => kick()
    document.addEventListener("visibilitychange", onVisibility)
    kick()

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      removeEventListener("pointermove", onMove)
      removeEventListener("touchmove", onTouch)
      removeEventListener("touchend", onLift)
      removeEventListener("touchcancel", onLift)
      removeEventListener("resize", resize)
      document.removeEventListener("pointerleave", onLeave)
      removeEventListener("blur", onLeave)
    }
  }, [look, img, cellSize, glyphs, matrix, trail, contrast, brightness, invert, drifting, wander, patternSize])

  const vars: Record<string, string> = {}
  for (const [part, v] of Object.entries(colors ?? {})) if (v) vars[`--cwl-${part}`] = v
  for (const [part, v] of Object.entries(darkColors ?? {})) if (v) vars[`--cwd-${part}`] = v
  return (
    <div ref={root} className={["cwgt", className].filter(Boolean).join(" ")} data-theme={theme} aria-hidden="true" style={{ ...vars, ...style } as CSSProperties}>
      <style {...{ href: "cwgt-css", precedence: "medium" }}>
        {CSS}
      </style>
      <canvas ref={canvasRef} style={opacity === undefined ? undefined : { opacity: Math.min(1, Math.max(0, opacity)) }} />
      <i />
      <i />
      <i />
      <i />
    </div>
  )
}

export default GlyphTrail
