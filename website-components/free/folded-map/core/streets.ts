// The streets around the door, in metres from it, x east and y south. They come from one small file made once by
// tools/streets.mjs from OpenStreetMap, so nothing is asked of a map service when a visitor opens the map.

/** The file tools/streets.mjs writes. Shapes are packed: see unpack(). */
export interface FoldedMapStreets {
  /** The door: latitude, longitude. */
  center: [number, number]
  /** Whose data it is, printed on the map. */
  credit?: string
  water?: string
  green?: string
  buildings?: string
  /** Widest first: main streets, streets, lanes, footpaths. */
  roads: string[]
  /** A name, the line it runs along, and what it names: 0 a street, 1 narrow water, 2 water wide enough to print on. */
  names?: [string, string, number][]
}

export type Point = [number, number]

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (x: number) => {
  x = clamp(x)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

/** Shapes are split by spaces. Each is a run of steps in half metres, written in 91 plain characters: a step up to
 * 37 takes one, up to 682 two, and the long first step out to the shape four. */
export function unpack(text = ""): Point[][] {
  const at = (s: string, i: number) => {
    const c = s.charCodeAt(i)
    return c > 92 ? c - 36 : c - 35
  }
  return text.split(" ").filter(Boolean).map((s) => {
    const out: Point[] = []
    let i = 0
    const step = () => {
      const a = at(s, i++)
      if (a < 75) return a - 37
      if (a < 90) return (a - 75) * 91 + at(s, i++) - 682
      i += 3
      return at(s, i - 3) * 8281 + at(s, i - 2) * 91 + at(s, i - 1) - 376785
    }
    let x = 0
    let y = 0
    while (i < s.length) {
      x += step()
      y += step()
      out.push([x / 2, y / 2])
    }
    return out
  })
}

const pathOf = (shapes: Point[][], shut: boolean) => {
  const p = new Path2D()
  for (const s of shapes) {
    s.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])))
    if (shut) p.closePath()
  }
  return p
}

interface Knot {
  p: Point
  to: [number, number][]
  /** Metres to the door, and the next knot on the way there. */
  d: number
  via: number
}

export interface Walk {
  /** From where you are to the door. */
  pts: Point[]
  metres: number
  minutes: number
}

export class City {
  center: Point
  credit: string
  water: Path2D
  green: Path2D
  buildings: Path2D
  roads: Path2D[]
  names: { name: string; pts: Point[]; kind: number }[]
  /** The middle of the shop's own building: the nearest one to the address. */
  shop: Point = [0, 0]
  private lines: Point[][]
  private knots: Knot[] | null = null

  constructor(d: FoldedMapStreets) {
    this.center = d.center
    this.credit = d.credit ?? "© OpenStreetMap"
    this.water = pathOf(unpack(d.water), true)
    this.green = pathOf(unpack(d.green), true)
    const houses = unpack(d.buildings)
    this.buildings = pathOf(houses, true)
    const roads = d.roads.map(unpack)
    this.roads = roads.map((r) => pathOf(r, false))
    this.lines = roads.flat()
    this.names = (d.names ?? []).map(([name, line, kind]) => ({ name, kind, pts: unpack(line)[0] ?? [] })).filter((n) => n.pts.length > 1)
    let near = 60
    for (const h of houses) {
      const d = Math.min(...h.map((p) => Math.hypot(...p)))
      if (d >= near) continue
      near = d
      this.shop = [h.reduce((a, p) => a + p[0], 0) / h.length, h.reduce((a, p) => a + p[1], 0) / h.length]
    }
  }

  /** The streets as a web you can walk: every crossing is a knot, and each knot knows its way to the door. */
  weave(): Knot[] {
    if (this.knots) return this.knots
    const segs: { a: Point; b: Point; cut: number[] }[] = []
    for (const l of this.lines) for (let i = 1; i < l.length; i++) segs.push({ a: l[i - 1], b: l[i], cut: [0, 1] })
    // only streets in the same 40 m square are checked against each other
    const C = 40
    const cells = new Map<string, number[]>()
    segs.forEach((s, i) => {
      const lo = (k: 0 | 1) => Math.floor((Math.min(s.a[k], s.b[k]) - 3) / C)
      const hi = (k: 0 | 1) => Math.floor((Math.max(s.a[k], s.b[k]) + 3) / C)
      for (let x = lo(0); x <= hi(0); x++)
        for (let y = lo(1); y <= hi(1); y++) {
          const k = `${x},${y}`
          const c = cells.get(k)
          if (c) c.push(i)
          else cells.set(k, [i])
        }
    })
    const near = (p: Point, s: { a: Point; b: Point }) => {
      const dx = s.b[0] - s.a[0]
      const dy = s.b[1] - s.a[1]
      const t = clamp(((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / (dx * dx + dy * dy || 1))
      return [t, Math.hypot(s.a[0] + dx * t - p[0], s.a[1] + dy * t - p[1])]
    }
    const links: [Point, Point][] = []
    const seen = new Set<number>()
    for (const c of cells.values())
      for (let i = 0; i < c.length; i++)
        for (let j = i + 1; j < c.length; j++) {
          const id = c[i] * 1e5 + c[j]
          if (seen.has(id)) continue
          seen.add(id)
          const s = segs[c[i]]
          const r = segs[c[j]]
          const [x1, y1, x2, y2] = [s.b[0] - s.a[0], s.b[1] - s.a[1], r.b[0] - r.a[0], r.b[1] - r.a[1]]
          const D = x1 * y2 - y1 * x2
          if (D) {
            const t = ((r.a[0] - s.a[0]) * y2 - (r.a[1] - s.a[1]) * x2) / D
            const u = ((r.a[0] - s.a[0]) * y1 - (r.a[1] - s.a[1]) * x1) / D
            if (t > 0 && t < 1 && u > 0 && u < 1) {
              s.cut.push(t)
              r.cut.push(u)
            }
          }
          // ends that nearly touch are joined
          for (const [p, o] of [[s.a, r], [s.b, r], [r.a, s], [r.b, s]] as [Point, typeof s][]) {
            const [t, d] = near(p, o)
            if (d > 2.5) continue
            o.cut.push(t)
            links.push([p, [mix(o.a[0], o.b[0], t), mix(o.a[1], o.b[1], t)]])
          }
        }
    const knots: Knot[] = []
    const at = new Map<string, number>()
    const knot = (p: Point) => {
      const k = `${Math.round(p[0])},${Math.round(p[1])}`
      let i = at.get(k)
      if (i === undefined) {
        at.set(k, (i = knots.length))
        knots.push({ p, to: [], d: Infinity, via: -1 })
      }
      return i
    }
    const tie = (a: number, b: number) => {
      if (a === b) return
      const l = Math.hypot(knots[a].p[0] - knots[b].p[0], knots[a].p[1] - knots[b].p[1])
      knots[a].to.push([b, l])
      knots[b].to.push([a, l])
    }
    for (const s of segs) {
      const n = Math.ceil(Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / 12)
      for (let i = 1; i < n; i++) s.cut.push(i / n)
      s.cut.sort((a, b) => a - b)
      let was = -1
      for (const t of s.cut) {
        const k = knot([mix(s.a[0], s.b[0], t), mix(s.a[1], s.b[1], t)])
        if (was >= 0) tie(was, k)
        was = k
      }
    }
    for (const [p, q] of links) tie(knot(p), knot(q))
    // out from the door, shortest way first
    let door = -1
    let best = Infinity
    knots.forEach((k, i) => {
      const d = Math.hypot(...k.p)
      if (d < best) {
        best = d
        door = i
      }
    })
    if (door >= 0) {
      knots[door].d = 0
      const heap: [number, number][] = [[0, door]]
      while (heap.length) {
        let m = 0
        for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i
        const [d, i] = heap.splice(m, 1)[0]
        if (d > knots[i].d) continue
        for (const [j, l] of knots[i].to)
          if (d + l < knots[j].d) {
            knots[j].d = d + l
            knots[j].via = i
            heap.push([d + l, j])
          }
      }
    }
    return (this.knots = knots)
  }

  /** The way on foot from the street nearest to a point, at an easy 4.7 km/h. */
  walkFrom(x: number, y: number): Walk | null {
    const knots = this.weave()
    let at = -1
    let best = Infinity
    knots.forEach((k, i) => {
      if (k.d === Infinity) return
      const d = Math.hypot(k.p[0] - x, k.p[1] - y)
      if (d < best) {
        best = d
        at = i
      }
    })
    if (at < 0) return null
    const metres = knots[at].d
    const pts: Point[] = []
    for (let i = at; i >= 0; i = knots[i].via) pts.push(knots[i].p)
    return { pts, metres, minutes: Math.max(1, Math.round(metres / 78)) }
  }
}
