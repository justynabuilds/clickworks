// What's printed on the sheet: the city on one side, the cover on the other. Every length is in the sheet's own px.
import { line, ring, soften, trace, write, type Mark } from "./pen"
import { clamp, mix, type City, type Point } from "./streets"

/** Every colour the paper carries, read from the component's CSS. */
export interface Look {
  paper: string
  land: string
  building: string
  green: string
  water: string
  road: string
  path: string
  ink: string
  soft: string
  street: string
  canal: string
  pen: string
  cover: string
  coverCity: string
  coverInk: string
  coverStrip: string
  coverText: string
  coverSoft: string
  coverPen: string
  dark: boolean
}
export const LOOK = ["paper", "land", "building", "green", "water", "road", "path", "ink", "soft", "street", "canal", "pen", "cover", "coverCity", "coverInk", "coverStrip", "coverText", "coverSoft", "coverPen"] as const

export interface Words {
  name: string
  address: string[]
  /** "Open until 18:00", or empty. */
  status: string
  hint: string
  hintShort: string
}

/** How the sheet is cut: its panels, its map and where the door falls on it. */
export interface Plan {
  cols: number
  rows: number
  pw: number
  ph: number
  w: number
  h: number
  phone: boolean
  foot: number
  art: { x: number; y: number; w: number; h: number }
  /** Sheet px per metre, and the door. */
  s: number
  at: Point
}

/** The biggest sheet that fits the window with its buttons under it. A panel is always five by six. */
export function planFor(W: number, H: number): Plan {
  const phone = W < 700
  const cols = phone ? 2 : 4
  const rows = 3
  const pw = Math.max(60, Math.round(Math.min(190, (W - 24) / cols, (H - 116) / rows / 1.2)))
  const ph = Math.round(pw * 1.2)
  const w = pw * cols
  const h = ph * rows
  const m = phone ? 10 : 14
  const foot = phone ? 58 : 46
  const art = { x: m, y: m, w: w - m * 2, h: h - m - foot }
  return {
    cols, rows, pw, ph, w, h, phone, foot, art,
    s: Math.max(0.84, art.w / 900, art.h / 740),
    // the door sits inside a panel, clear of the folds
    at: [art.x + art.w * (phone ? 0.63 : 0.585), art.y + art.h * 0.46],
  }
}

type Box = [number, number, number, number]
export interface Route extends Mark {
  minutes: number
  metres: number
  /** Where you are, in metres from the door. */
  from: Point
}

// street widths in metres, widest first
const ROAD = [11, 7.6, 5, 1.8]

export class Print {
  front: HTMLCanvasElement
  back: HTMLCanvasElement
  /** The pen ring around the shop. */
  hoop: Mark
  /** Where the map's credit is printed, for the link over it. */
  credit: Box = [0, 0, 0, 0]
  shop: Point
  private names: Box[] = []

  private city: City
  readonly g: Plan
  readonly look: Look
  private family: string
  readonly K: number
  private words: Words
  constructor(
    city: City,
    g: Plan,
    look: Look,
    family: string,
    /** Picture px per sheet px. */
    K: number,
    words: Words,
  ) {
    this.city = city
    this.g = g
    this.look = look
    this.family = family
    this.K = K
    this.words = words
    this.shop = this.toSheet(city.shop)
    this.hoop = ring(this.shop[0], this.shop[1], this.reach)
    this.front = this.drawFront()
    this.back = this.drawBack()
  }

  get reach() {
    return this.g.phone ? 16 : 19
  }
  toSheet = (p: Point): Point => [p[0] * this.g.s + this.g.at[0], p[1] * this.g.s + this.g.at[1]]
  toGround = (x: number, y: number): Point => [(x - this.g.at[0]) / this.g.s, (y - this.g.at[1]) / this.g.s]

  private type(x: CanvasRenderingContext2D, size: number, weight = 400) {
    x.font = `${weight} ${size}px ${this.family}`
  }
  private canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement("canvas")
    c.width = Math.round(this.g.w * this.K)
    c.height = Math.round(this.g.h * this.K)
    const x = c.getContext("2d")!
    x.scale(this.K, this.K)
    return [c, x]
  }

  private drawFront() {
    const { g, look: L, city, words } = this
    const [c, x] = this.canvas()
    const A = g.art
    x.fillStyle = L.paper
    x.fillRect(0, 0, g.w, g.h)
    x.save()
    x.beginPath()
    x.rect(A.x, A.y, A.w, A.h)
    x.clip()
    x.fillStyle = L.land
    x.fillRect(A.x, A.y, A.w, A.h)
    x.save()
    x.translate(g.at[0], g.at[1])
    x.scale(g.s, g.s)
    x.lineCap = x.lineJoin = "round"
    x.fillStyle = L.green
    x.fill(city.green)
    x.fillStyle = L.water
    x.fill(city.water)
    for (let k = city.roads.length - 1; k >= 0; k--) {
      x.strokeStyle = k === 3 ? L.path : L.road
      x.lineWidth = Math.max(ROAD[k] ?? 1.8, 1.1 / g.s)
      x.stroke(city.roads[k])
    }
    x.fillStyle = L.building
    x.fill(city.buildings)
    x.restore()
    this.drawNames(x)
    x.restore()

    // the line under the map, set in its margin
    const m = A.x
    const y1 = g.h - g.foot + (g.phone ? 24 : 28)
    x.textBaseline = "alphabetic"
    x.textAlign = "right"
    const small = g.phone ? 10 : 11
    const cy = g.phone ? y1 + 19 : y1
    const credit = this.city.credit
    this.type(x, small)
    const cw = x.measureText(credit).width
    x.fillStyle = L.soft
    x.fillText(credit, m + A.w, cy)
    this.credit = [m + A.w - cw, cy - small, cw, small + 4]
    x.fillStyle = L.ink
    this.type(x, 13)
    let end = m + A.w
    if (g.phone) {
      x.textAlign = "left"
      x.fillText(words.hintShort, m, y1 + 19, A.w - cw - 12)
    } else {
      const hw = x.measureText(words.hint).width
      end -= cw + 16
      if (hw < A.w * 0.5) {
        x.fillText(words.hint, end, y1)
        end -= hw + 20
      }
    }
    x.textAlign = "left"
    this.type(x, g.phone ? 14 : 15, 500)
    x.letterSpacing = "-0.2px"
    x.fillText(words.name, m, y1, end - m)
    const from = m + x.measureText(words.name).width + 10
    x.letterSpacing = "0px"
    x.fillStyle = L.soft
    this.type(x, 13)
    // the whole address where there's room, or its first line, or nothing
    const where = [words.address.join(", "), words.address[0] ?? ""].find((t) => t && from + x.measureText(t).width <= end)
    if (where) x.fillText(where, from, y1)
    this.wear(x, L.dark ? "#5A5A62" : "#FFFFFF", 0.8, A)
    return c
  }

  /** Each name once, along its own street, clear of the others and of the folds where it can be. */
  private drawNames(x: CanvasRenderingContext2D) {
    const { g, look: L } = this
    const A = g.art
    const fs = g.phone ? 10 : 11
    const put: Box[] = [[this.shop[0] - 40, this.shop[1] - 34, this.shop[0] + 40, this.shop[1] + 34]]
    const said = new Set<string>()
    this.names = put
    x.textAlign = "center"
    x.textBaseline = "middle"
    x.lineJoin = "round"
    x.lineWidth = 3.4
    this.type(x, fs, 500)
    // wide water first; a street that shares its canal's name is not said twice
    for (const l of [...this.city.names].sort((a, b) => +(b.kind === 2) - +(a.kind === 2))) {
      if (said.has(l.name)) continue
      const wet = l.kind === 2
      const p = l.pts.map(this.toSheet)
      if (p[p.length - 1][0] < p[0][0]) p.reverse()
      const run = line(p).run
      const total = run[run.length - 1]
      const on = (d: number): Point => {
        let i = 1
        while (i < p.length - 1 && run[i] < d) i++
        const t = (d - run[i - 1]) / (run[i] - run[i - 1] || 1)
        return [mix(p[i - 1][0], p[i][0], t), mix(p[i - 1][1], p[i][1], t)]
      }
      const glyphs = [...l.name]
      const adv = glyphs.map((c) => x.measureText(c).width + (wet ? 1.5 : 0.3))
      const tw = adv.reduce((a, b) => a + b, 0)
      let best: [number, Box] | null = null
      let score = -9
      for (let st = 6; st + tw < total - 6; st += 4) {
        const q = [0, 0.25, 0.5, 0.75, 1].map((f) => on(st + tw * f))
        const xs = q.map((v) => v[0])
        const ys = q.map((v) => v[1])
        const b: Box = [Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) + 8, Math.max(...ys) + 8]
        if (b[0] < A.x + 6 || b[1] < A.y + 6 || b[2] > A.x + A.w - 6 || b[3] > A.y + A.h - 6) continue
        if (put.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue
        // a street that kinks under its name would push the letters into each other
        const ways = Array.from({ length: Math.ceil(tw / 7) }, (_, i) => {
          const [a, b] = [on(st + i * 7), on(st + i * 7 + 9)]
          return Math.atan2(b[1] - a[1], b[0] - a[0])
        })
        const bend = Math.max(...ways) - Math.min(...ways)
        if (bend > 0.5) continue
        let fold = 0
        for (const v of q) for (let c = 1; c < g.cols; c++) if (Math.abs(v[0] - c * g.pw) < 9) fold += 0.3
        const v = -bend * 2.5 - fold + Math.min(q[2][0] - A.x, q[2][1] - A.y, A.x + A.w - q[2][0], A.y + A.h - q[2][1], 120) / 120
        if (v > score) {
          score = v
          best = [st, b]
        }
      }
      if (!best) continue
      put.push(best[1])
      said.add(l.name)
      // a street that winds back under its name is read from its other end, so no name stands on its head
      const from = best[0]
      const back = on(from + tw)[0] < on(from)[0]
      const spot = (d: number) => on(back ? from * 2 + tw - d : d)
      x.strokeStyle = wet ? L.water : L.road
      x.fillStyle = wet ? L.canal : L.street
      for (const pass of [0, 1]) {
        let d = from
        glyphs.forEach((c, i) => {
          const mid = d + adv[i] / 2
          const [gx, gy] = spot(mid)
          const [a, b] = [spot(mid - 7), spot(mid + 7)]
          d += adv[i]
          x.save()
          x.translate(gx, gy)
          x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]))
          if (pass) x.fillText(c, 0, 0.5)
          else x.strokeText(c, 0, 0.5)
          x.restore()
        })
      }
    }
  }

  // a fold that has been opened before: the ink is worn off it in a broken hairline
  private wear(x: CanvasRenderingContext2D, color: string, a: number, box: Plan["art"]) {
    const { g } = this
    x.save()
    x.fillStyle = color
    const speck = (px: number, py: number, v: boolean) => {
      const n = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453
      const l = 0.5 + 0.3 * Math.sin((v ? py : px) * 0.061 + px) + 0.2 * Math.sin((v ? py : px) * 0.17 + py)
      x.globalAlpha = a * l * (0.75 + (n - Math.floor(n)) * 0.25)
      const w = 0.45 + l * 0.35
      if (v) x.fillRect(px - w / 2, py, w, 1)
      else x.fillRect(px, py - w / 2, 1, w)
    }
    for (let i = 1; i < g.cols; i++) for (let y = box.y; y < box.y + box.h; y++) speck(i * g.pw, y, true)
    for (let j = 1; j < g.rows; j++) for (let q = box.x; q < box.x + box.w; q++) speck(q, j * g.ph, false)
    x.restore()
  }

  private widest(x: CanvasRenderingContext2D, lines: string[], size: number) {
    this.type(x, size, 500)
    x.letterSpacing = `${-size * 0.035}px`
    return Math.max(1, ...lines.map((l) => x.measureText(l).width))
  }

  private drawBack() {
    const { g, look: L, city, words } = this
    const [c, x] = this.canvas()
    // the cover is set for 190 px and grows or shrinks with the panel
    const u = g.pw / 190
    x.fillStyle = L.cover
    x.fillRect(0, 0, g.w, g.h)
    // printed from behind: the cover is the bottom left panel seen from the other side
    x.save()
    x.translate(g.w, 0)
    x.scale(-1, 1)
    x.translate((g.cols - 1) * g.pw, (g.rows - 1) * g.ph)
    const m = 13 * u
    const room = g.pw - m * 2

    // the title, as short as it can be: the name on one line where it fits, then the hours and the address
    const size = 20 * u
    const set = (lines: string[]) => Math.min(1, room / this.widest(x, lines, size))
    const name = [1, 2, 3].map((n) => split(words.name, n)).find((l, i) => i === 2 || set(l) > 0.82)!
    const big = size * set(name)
    const fits = (t: string) => Math.min(1, room / (x.measureText(t).width || 1))
    this.type(x, 12 * u)
    x.letterSpacing = "0px"
    const whole = words.address.join(", ")
    const small = [words.status, ...(fits(whole) < 1 ? words.address.slice(0, 2) : [whole])].filter(Boolean)
    const lh = 15.5 * u
    const strip = m * 0.95 + big * (0.74 + (name.length - 1) * 1.06) + (small.length ? 7 * u + lh * small.length : 0) + m * 0.62
    const H = g.ph - strip

    // the whole neighbourhood above it, in the cover's one ink
    const s = 0.29 * u
    const hub: Point = [g.pw * 0.585, H * 0.5]
    x.save()
    x.beginPath()
    x.rect(0, 0, g.pw, H)
    x.clip()
    x.translate(hub[0], hub[1])
    x.scale(s, s)
    x.translate(-city.shop[0], -city.shop[1])
    x.lineCap = x.lineJoin = "round"
    // at this size yards and gaps would only be specks, so the houses are run together into blocks
    x.fillStyle = x.strokeStyle = L.coverCity
    x.lineWidth = 9
    x.fill(city.buildings)
    x.stroke(city.buildings)
    x.fillStyle = x.strokeStyle = L.coverInk
    x.globalAlpha = 0.36
    x.fill(city.water)
    for (let k = 2; k >= 0; k--) {
      x.globalAlpha = [1, 0.92, 0.78][k]
      x.lineWidth = ([1.9, 1.15, 0.7][k] * u) / s
      x.stroke(city.roads[k])
    }
    x.restore()
    x.fillStyle = L.coverStrip
    x.fillRect(0, H, g.pw, strip)
    trace(x, ring(hub[0], hub[1], 11 * u), 1, L.coverPen, 2 * u)

    x.textBaseline = "alphabetic"
    x.textAlign = "left"
    this.type(x, big, 500)
    x.letterSpacing = `${-big * 0.025}px`
    x.fillStyle = L.coverText
    let y = H + m * 0.95 + big * 0.74
    name.forEach((w, i) => x.fillText(w, m, y + i * big * 1.06))
    y += (name.length - 1) * big * 1.06 + 7 * u
    x.letterSpacing = "0px"
    for (const l of small) {
      y += lh
      this.type(x, 12 * u)
      this.type(x, 12 * u * fits(l))
      x.fillStyle = l === words.status ? L.coverText : L.coverSoft
      x.fillText(l, m, y - u)
    }
    x.restore()
    // worn along its folds, but not round the cover, where it read as a torn white line
    this.wear(x, L.dark ? "#FFFFFF" : "#6A6A72", L.dark ? 0.5 : 0.4, { x: g.pw + 3, y: 0, w: g.w - g.pw - 3, h: g.h })
    return c
  }

  /** The walk from a point of the sheet, as the pen will draw it. */
  route(X: number, Y: number): Route | null {
    const w = this.city.walkFrom(...this.toGround(X, Y))
    if (!w || w.pts.length < 2) return null
    const p = w.pts.map(this.toSheet)
    const d = this.shop
    const R = this.reach * 1.22
    // it stops where it first comes to the ring, even if the last steps lead round the building
    const off = (q: Point) => Math.hypot(q[0] - d[0], q[1] - d[1])
    const left = p.map(() => 0)
    for (let i = p.length - 2; i >= 0; i--) left[i] = left[i + 1] + Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])
    const there = p.findIndex((q, i) => i > 0 && (off(q) < R || (off(q) < R * 2.4 && left[i] > (off(q) - R) * 1.9)))
    if (there > 0) p.length = there + 1
    const e = p[p.length - 1]
    const k = off(e)
    const rim: Point = [d[0] + ((e[0] - d[0]) * R) / (k || 1), d[1] + ((e[1] - d[1]) * R) / (k || 1)]
    if (k > R) p.push(rim)
    else p[p.length - 1] = rim
    const drawn = soften(p).map((q, i): Point => [q[0] + Math.sin(i * 0.11 + X) * 0.55, q[1] + Math.cos(i * 0.09 + Y) * 0.55])
    return { ...line(drawn), minutes: w.minutes, metres: w.metres, from: w.pts[0] }
  }

  /** The minutes, written where they don't cross the line, the ring or a street's name. */
  note(r: Route): Mark {
    const { g } = this
    const size = g.phone ? 19 : 22
    const text = `${r.minutes} min`
    const W = write(text, 0, 0, size).w
    const a = r.p[0]
    const A = g.art
    const d = this.shop
    let best: Point = [a[0], a[1]]
    let low = Infinity
    for (const [ox, oy] of [[13, -size / 2], [-13 - W, -size / 2], [-W / 2, -size - 13], [-W / 2, 14], [11, -size - 6], [-11 - W, -size - 6], [11, 8], [-11 - W, 8], [26, 16], [-26 - W, 16], [26, -size - 16], [-26 - W, -size - 16], [-W / 2, 30], [-W / 2, -size - 30]]) {
      const x = clamp(a[0] + ox, A.x + 8, A.x + A.w - W - 8)
      const y = clamp(a[1] + oy, A.y + 8, A.y + A.h - size - 8)
      let c = Math.hypot(x - a[0] - ox, y - a[1] - oy) * 0.5
      for (const q of r.p) if (q[0] > x - 7 && q[0] < x + W + 7 && q[1] > y - 6 && q[1] < y + size + 6) c++
      if (d[0] > x - 28 && d[0] < x + W + 28 && d[1] > y - 26 && d[1] < y + size + 26) c += 40
      for (const b of this.names.slice(1)) if (x - 2 < b[2] && x + W + 2 > b[0] && y < b[3] && y + size > b[1]) c += 14
      if (c < low) {
        low = c
        best = [x, y]
      }
    }
    return write(text, best[0], best[1], size)
  }
}

/** A text over so many lines, cut so the longest is as short as it can be. */
function split(text: string, count: number): string[] {
  const w = text.split(/\s+/).filter(Boolean)
  if (count < 2 || w.length < 2) return [w.join(" ")]
  let best = [w.join(" ")]
  for (let i = 1; i < w.length; i++) {
    const l = [w.slice(0, i).join(" "), ...split(w.slice(i).join(" "), count - 1)]
    if (Math.max(...l.map((t) => t.length)) < Math.max(...best.map((t) => t.length))) best = l
  }
  return best
}
