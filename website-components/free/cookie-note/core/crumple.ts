// The ball a note is crumpled into, and its sounds. No dependencies.
//
// A picture of the note, words and all, is laid over a grid of triangles. Squeezed, the grid is wrapped round a ball and
// every triangle becomes a flat facet in one of five tones, by how it faces the light. The ball stands on whichever
// corner is lowest, so it rolls unevenly, the way crumpled paper does. It's drawn on one see-through canvas that takes no
// clicks, and it only exists while it moves.

export type XY = [number, number]
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Whether the browser draws this element's corners as squircles. */
export const smoothed = (s: CSSStyleDeclaration) => /squircle|superellipse\(2\)/.test(s.getPropertyValue("corner-shape") + s.getPropertyValue("corner-top-left-shape"))
/** How much bigger an element is drawn than it was laid out, inside a scaled parent. */
export const scaleOf = (e: HTMLElement) => e.getBoundingClientRect().width / (e.offsetWidth || 1) || 1

/** A corner of the sheet, as distances from its tip, from one edge round to the other. */
const corner = (r: number, smooth: boolean): XY[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * (Math.PI / 2)
    const e = smooth ? 0.5 : 1
    return [r * (1 - Math.cos(a) ** e), r * (1 - Math.sin(a) ** e)]
  })
/** Where a fold across the corner first meets the rounded edge: below this there is nothing to fold. */
export const tip = (r: number, smooth: boolean) => 2 * r * (1 - Math.SQRT1_2 ** (smooth ? 0.5 : 1))
/** The corner folded over along a + b = f, as distances from the tip. */
export function ear(r: number, smooth: boolean, f: number): XY[] {
  const over = corner(r, smooth).filter(([a, b]) => a + b < f)
  const first: XY[] = r < f ? [[0, f]] : []
  const last: XY[] = r < f ? [[f, 0]] : []
  return [...first, ...over, ...last].map(([a, b]) => [f - b, f - a])
}
/** A box with its corners as the browser draws them. */
function box(x: number, y: number, w: number, h: number, r: number, smooth: boolean) {
  const q = corner(Math.min(r, w / 2, h / 2), smooth)
  const p = new Path2D()
  const all: XY[] = [
    ...q.map(([a, b]): XY => [x + a, y + b]),
    ...q.map(([a, b]): XY => [x + w - a, y + b]).reverse(),
    ...q.map(([a, b]): XY => [x + w - a, y + h - b]),
    ...q.map(([a, b]): XY => [x + a, y + h - b]).reverse(),
  ]
  all.forEach(([i, j], k) => (k ? p.lineTo(i, j) : p.moveTo(i, j)))
  p.closePath()
  return p
}

const clear = (css: string) => css === "none" || css === "transparent" || /[,/]\s*0\)$/.test(css)

/** Paints the note as it stands now: paper, buttons, boxes, ticks, pictures and words, each where the browser put it. */
function picture(card: HTMLElement, pen: CanvasRenderingContext2D, z: number, smooth: boolean) {
  const b = card.getBoundingClientRect()
  const at = (r: DOMRect) => [(r.left - b.left) / z, (r.top - b.top) / z, r.width / z, r.height / z] as const
  const see = (e: Element, faded: number) => {
    const s = getComputedStyle(e)
    const alpha = faded * +s.opacity
    const [x, y, w, h] = at(e.getBoundingClientRect())
    if (s.visibility === "hidden" || s.display === "none" || alpha < 0.02 || !w) return
    pen.globalAlpha = alpha
    if (e instanceof SVGSVGElement) {
      const view = e.viewBox.baseVal
      pen.save()
      pen.translate(x, y)
      if (view?.width) pen.scale(w / view.width, h / view.height)
      for (const p of e.querySelectorAll("path")) {
        const q = getComputedStyle(p)
        if (+q.opacity < 0.5) continue
        const d = new Path2D(p.getAttribute("d") ?? "")
        if (!clear(q.fill)) {
          pen.fillStyle = q.fill
          pen.fill(d, "evenodd")
        }
        if (clear(q.stroke)) continue
        pen.strokeStyle = q.stroke
        pen.lineWidth = parseFloat(q.strokeWidth) || 1
        pen.lineCap = pen.lineJoin = "round"
        pen.stroke(d)
      }
      pen.restore()
      return
    }
    const shape = box(x, y, w, h, parseFloat(s.borderTopLeftRadius) || 0, smooth && smoothed(s))
    if (e !== card && !clear(s.backgroundColor)) {
      pen.fillStyle = s.backgroundColor
      pen.fill(shape)
    }
    if (e instanceof HTMLImageElement) {
      try {
        pen.drawImage(e, x, y, w, h)
      } catch {}
      return
    }
    // an empty box is a line inside its own edge
    const line = e instanceof HTMLInputElement && !e.checked && s.boxShadow.match(/^(\w+\([^)]*\)).* ([\d.]+)px inset/)
    if (line) {
      pen.save()
      pen.clip(shape)
      pen.strokeStyle = line[1]!
      pen.lineWidth = 2 * parseFloat(line[2]!)
      pen.stroke(shape)
      pen.restore()
    }
    const cut = s.overflowY !== "visible" && e !== card
    if (cut) {
      pen.save()
      pen.beginPath()
      pen.rect(x - 4, y, w + 8, h)
      pen.clip()
    }
    for (const n of e.childNodes) {
      if (n instanceof Element) {
        see(n, alpha)
        pen.globalAlpha = alpha
      } else if (n instanceof Text) words(n, s, alpha)
    }
    if (cut) pen.restore()
  }
  const range = document.createRange()
  const words = (n: Text, s: CSSStyleDeclaration, alpha: number) => {
    pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    pen.fillStyle = s.color
    if ("letterSpacing" in pen) pen.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing
    const m = pen.measureText("H")
    const link = n.parentElement?.closest("a,button")
    const under = !!link && getComputedStyle(link).textDecorationLine.includes("underline")
    const end = n.data.trimEnd().length
    for (const w of n.data.matchAll(/\S+/g)) {
      const to = w.index + w[0].length
      range.setStart(n, w.index)
      range.setEnd(n, to)
      const [x, y, wide, high] = at(range.getBoundingClientRect())
      const base = y + (high * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
      pen.fillText(s.textTransform === "uppercase" ? w[0].toUpperCase() : w[0], x, base)
      if (!under) continue
      // the line runs on under the space to the next word
      let run = wide
      if (to < end) {
        range.setStart(n, to)
        range.setEnd(n, to + 1)
        run += at(range.getBoundingClientRect())[2]
      }
      pen.globalAlpha = alpha * 0.45
      pen.fillRect(x, base + 4, run, 1)
      pen.globalAlpha = alpha
    }
  }
  see(card, 1)
}

// ---------- the ball ----------

const TONES = 5

export class Ball {
  el = document.createElement("canvas")
  /** How big the crumpled ball is, from its middle, in px on screen. */
  size = 50
  /** How far the lowest corner hangs under the middle, after shape(). */
  low = 0
  /** Empty space round the note on the canvas. */
  readonly room = 40
  w = 0
  h = 0
  private pen = this.el.getContext("2d")!
  private skin = document.createElement("canvas")
  private tones: HTMLCanvasElement[] = []
  private points: { x: number; y: number; out: number; wrap: number; way: number; rough: number; late: number }[] = []
  private facets: XYZ[] = []
  private now: XYZ[] = []
  private px = 1
  private under = ""
  private dark = false

  constructor(z: number) {
    this.el.style.cssText = `position:fixed;left:0;top:0;pointer-events:none;z-index:${z};will-change:transform`
    this.el.setAttribute("aria-hidden", "true")
    this.el.dataset.cwccBall = ""
  }

  /** Paints the note as it is now onto the paper. fold is how far its corner is turned up, under the colour of its back. */
  take(card: HTMLElement, fold: number, under: string) {
    const b = card.getBoundingClientRect()
    const s = getComputedStyle(card)
    const z = scaleOf(card)
    const smooth = smoothed(s)
    const r = parseFloat(s.borderTopLeftRadius) || 0
    const pen = this.skin.getContext("2d")!
    const w = b.width / z
    const h = b.height / z
    this.w = b.width
    this.h = b.height
    this.under = under
    this.px = Math.min(clamp(devicePixelRatio, 1, 3), Math.sqrt(2.4e6 / (b.width * b.height)))
    this.skin.width = Math.round(b.width * this.px)
    this.skin.height = Math.round(b.height * this.px)
    pen.scale(this.skin.width / w, this.skin.height / h)
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    probe.fillStyle = s.backgroundColor
    probe.fillRect(0, 0, 1, 1)
    this.dark = probe.getImageData(0, 0, 1, 1).data[1]! < 110
    const sheet = box(0, 0, w, h, r, smooth)
    pen.save()
    if (fold > 0) {
      pen.beginPath()
      for (const [x, y] of [[0, 0], [w, 0], [w, h - fold], [w - fold, h], [0, h]] as XY[]) pen.lineTo(x, y)
      pen.clip()
    }
    pen.fillStyle = s.backgroundColor
    pen.fill(sheet)
    pen.clip(sheet)
    // a canvas draws its words as thin as the page does only while it stands in the page
    this.skin.style.cssText = "position:absolute;visibility:hidden"
    card.append(this.skin)
    picture(card, pen, z, smooth)
    this.skin.remove()
    pen.restore()
    pen.globalAlpha = 1
    if (fold > 0) {
      pen.fillStyle = under
      pen.beginPath()
      for (const [a, d] of ear(r, smooth, fold)) pen.lineTo(w - a, h - d)
      pen.fill()
    }
    this.tones = []
    this.crease()
  }

  /** Lets go of the pictures: a note that has gone keeps nothing in memory. */
  drop() {
    this.el.remove()
    this.tones = []
    this.skin.width = this.skin.height = this.el.width = this.el.height = 0
  }

  /** The paper in one of its flat tones, front or back, made the first time it's needed. */
  private tone(i: number, front: boolean) {
    const at = front ? i : i + TONES
    const had = this.tones[at]
    if (had) return had
    const f = document.createElement("canvas")
    f.width = this.skin.width
    f.height = this.skin.height
    const pen = f.getContext("2d")!
    const step = i / (TONES - 1)
    const shade = this.dark ? 0.4 * step - 0.17 : 0.3 * step
    pen.drawImage(this.skin, 0, 0)
    pen.globalCompositeOperation = "source-atop"
    if (!front) {
      pen.fillStyle = this.under
      pen.fillRect(0, 0, f.width, f.height)
    }
    pen.fillStyle = shade < 0 ? `rgb(255 255 255 / ${-shade})` : `rgb(0 0 0 / ${shade})`
    pen.fillRect(0, 0, f.width, f.height)
    return (this.tones[at] = f)
  }

  /** Where the sheet folds: the same creases every time, a sheet has one way it wants to go. */
  private crease() {
    let seed = 11
    const rough = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    const cols = Math.max(5, Math.round(this.w / 54))
    const rows = Math.max(4, Math.round(this.h / 50))
    const w = this.w / 2
    const h = this.h / 2
    this.size = clamp(Math.sqrt(this.w * this.h) * 0.19, 44, 66)
    this.points = []
    this.facets = []
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const x = ((i + (i % cols ? rough() * 0.3 : 0)) / cols) * 2 - 1
        const y = ((j + (j % rows ? rough() * 0.3 : 0)) / rows) * 2 - 1
        const far = mix(Math.max(Math.abs(x), Math.abs(y)), Math.hypot(x, y) / Math.SQRT2, 0.35)
        this.points.push({ x: x * w, y: y * h, out: Math.hypot(x * w, y * h), wrap: Math.max(0.02, far * Math.PI * 0.95), way: Math.atan2(y, x), rough: rough(), late: (1 - far) * 0.3 })
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i
        const b = a + 1
        const c = a + cols + 1
        const d = c + 1
        if ((i + j) % 2) this.facets.push([a, b, c], [b, d, c])
        else this.facets.push([a, b, d], [a, d, c])
      }
    const W = this.w + 2 * this.room
    const H = this.h + 2 * this.room
    this.el.width = Math.round(W * this.px)
    this.el.height = Math.round(H * this.px)
    this.el.style.width = `${W}px`
    this.el.style.height = `${H}px`
  }

  /** Works out every corner for a squeeze from 0 (flat) to 1 (a ball), and a turn in radians. */
  shape(squeeze: number, turn: number) {
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    this.low = -1e9
    this.now = this.points.map((p) => {
      const k = Math.max(1e-4, clamp(squeeze - p.late * (1 - squeeze), 0, 1.06))
      const a = k * p.wrap
      const full = this.size * (1 + p.rough * 0.17)
      const reach = mix(p.out / p.wrap, full, Math.min(1, k) ** 1.4) / k
      const flat = Math.atan2(p.y, p.x)
      const way = flat + Math.atan2(Math.sin(p.way - flat), Math.cos(p.way - flat)) * clamp(k)
      const x = reach * Math.sin(a) * Math.cos(way)
      const y = reach * Math.sin(a) * Math.sin(way)
      const Y = x * sin + y * cos
      if (Y > this.low) this.low = Y
      return [x * cos - y * sin, Y, reach * (Math.cos(a) - 1) + full * k + Math.sin(Math.PI * clamp(k)) * 15 * p.rough]
    })
  }

  draw(squeeze: number) {
    const { pen, px, now, points, w, h, room } = this
    pen.setTransform(px, 0, 0, px, 0, 0)
    pen.clearRect(0, 0, w + 2 * room, h + 2 * room)
    if (squeeze < 0.0005) return void pen.drawImage(this.skin, room, room, w, h)
    const X = room + w / 2
    const Y = room + h / 2
    const lit = clamp(squeeze * 5)
    const list = this.facets.map((t) => {
      const [a, b, c] = t.map((i) => now[i]!) as [XYZ, XYZ, XYZ]
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const
      const l = Math.hypot(...n) || 1
      return { t, z: a[2] + b[2] + c[2], nx: n[0] / l, ny: n[1] / l, nz: n[2] / l }
    })
    list.sort((a, b) => a.z - b.z)
    for (const f of list) {
      if (Math.abs(f.nz) < 0.004) continue
      const [A, B, C] = f.t.map((i): XY => [X + now[i]![0], Y + now[i]![1]]) as [XY, XY, XY]
      const front = f.nz > 0
      const s = front ? 1 : -1
      const mx = (A[0] + B[0] + C[0]) / 3
      const my = (A[1] + B[1] + C[1]) / 3
      // the light is above it, on the left
      const paper = this.tone(Math.round(clamp((1 - s * (f.nx * -0.42 + f.ny * -0.62 + f.nz * 0.66)) / 1.25) * (TONES - 1)), front)
      pen.save()
      pen.beginPath()
      // a hair wider than it is, so no light shows between two facets
      for (const [x, y] of [A, B, C]) {
        const e = Math.hypot(x - mx, y - my) || 1
        pen.lineTo(x + ((x - mx) / e) * 0.7, y + ((y - my) / e) * 0.7)
      }
      pen.clip()
      const [p, q, r] = f.t.map((i): XY => [points[i]!.x + w / 2, points[i]!.y + h / 2]) as [XY, XY, XY]
      const det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
      const a = ((B[0] - A[0]) * (r[1] - p[1]) - (C[0] - A[0]) * (q[1] - p[1])) / det
      const c = ((C[0] - A[0]) * (q[0] - p[0]) - (B[0] - A[0]) * (r[0] - p[0])) / det
      const b = ((B[1] - A[1]) * (r[1] - p[1]) - (C[1] - A[1]) * (q[1] - p[1])) / det
      const d = ((C[1] - A[1]) * (q[0] - p[0]) - (B[1] - A[1]) * (r[0] - p[0])) / det
      pen.transform(a, b, c, d, A[0] - a * p[0] - c * p[1], A[1] - b * p[0] - d * p[1])
      if (lit < 1) {
        pen.drawImage(this.skin, 0, 0, w, h)
        pen.globalAlpha = lit
      }
      pen.drawImage(paper, 0, 0, w, h)
      pen.restore()
    }
  }
}
type XYZ = [number, number, number]

// Sound: one short, warm, round tone, made live with Web Audio, the same in every Clickworks component. What happens is
// told by when the taps fall, how firm they are and how close together. Nothing plays before a real press.
let audio: AudioContext | null = null

const voice = { out: null as GainNode | null, due: [] as number[], tired: 0 }

/** Gets the sound ready. Only ever from a real press, or once there has been one. */
export const warm = () => {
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

/** The note being squeezed, or opened: the hand closes in two grips over len seconds. */
export const crinkle = (len: number, level = 1) =>
  [0.08, 0.2, 0.32, 0.62, 0.74].forEach((at, i) => bead({ w: [0.14, 0.24, 0.34, 0.3, 0.5][i] * level, at: at * len }))

/** The ball landing. */
export const tap = (level: number) => bead({ w: 0.3 + 0.45 * level })

/** For the boxes. */
export const tickPaper = (on: boolean) => bead({ w: on ? 0.5 : 0.44, out: !on })
