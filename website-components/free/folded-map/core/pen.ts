// The pen: every mark is one line of points, with how far along each one is, so it can be drawn as a hand would.
import { mix, type Point } from "./streets"

export interface Mark {
  p: (Point & { up?: boolean })[]
  run: number[]
  len: number
}

export function line(p: Mark["p"]): Mark {
  const run = [0]
  for (let i = 1; i < p.length; i++) run.push(run[i - 1] + (p[i].up ? 0 : Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])))
  return { p, run, len: run[run.length - 1] || 1 }
}

/** A ring drawn by hand: a little over once round, the end missing the start. */
export function ring(cx: number, cy: number, r: number): Mark {
  const p: Point[] = []
  for (let i = 0; i <= 80; i++) {
    const u = i / 80
    const a = -2.3 + u * 7.3
    const k = r * (0.97 + 0.07 * Math.sin(a * 1.3 + 0.6) + 0.17 * u * u)
    p.push([cx + Math.cos(a - 0.25) * k * 1.14, cy + Math.sin(a) * k * 0.95])
  }
  return line(p)
}

/** Draws the first part of a mark, 0 to 1. Ink goes down heavier where the hand is slow: at the start and in the bends. */
export function trace(x: CanvasRenderingContext2D, l: Mark, part: number, color: string, w: number) {
  const far = l.len * part
  x.strokeStyle = color
  x.lineCap = x.lineJoin = "round"
  for (let i = 1; i < l.p.length; i++) {
    if (l.run[i - 1] >= far) break
    if (l.p[i].up) continue
    const a = l.p[i - 1]
    const b = l.p[i]
    const k = Math.min(1, (far - l.run[i - 1]) / (l.run[i] - l.run[i - 1] || 1))
    const at = l.run[i]
    const n = l.p[i + 2] ?? b
    const o = l.p[i - 3] ?? a
    const bend = Math.abs(Math.atan2((b[0] - o[0]) * (n[1] - b[1]) - (b[1] - o[1]) * (n[0] - b[0]), (b[0] - o[0]) * (n[0] - b[0]) + (b[1] - o[1]) * (n[1] - b[1]))) || 0
    x.lineWidth = w * (0.86 + 0.12 * Math.sin(at * 0.045 + 1) + 0.2 * Math.min(1, bend) + 0.25 * Math.max(0, 1 - at / 7))
    x.beginPath()
    x.moveTo(a[0], a[1])
    x.lineTo(mix(a[0], b[0], k), mix(a[1], b[1], k))
    x.stroke()
  }
}

// a small hand, enough for "12 min": each figure's width and its strokes, one unit high
const HAND: Record<string, [number, string]> = {
  0: [0.62, "M.5 .07C.22 .03 .08 .34 .11 .62C.14 .95 .44 1.04 .56 .72C.66 .42 .6 .1 .42 .08"],
  1: [0.4, "M.06 .26C.16 .2 .24 .12 .3 .03C.29 .36 .27 .7 .25 1"],
  2: [0.64, "M.1 .24C.16 .0 .56 -.02 .54 .28C.52 .56 .24 .76 .05 .97C.22 .9 .42 .99 .6 .93"],
  3: [0.6, "M.12 .1C.3 -.02 .56 .06 .48 .28C.43 .42 .3 .46 .22 .46C.46 .44 .62 .6 .51 .82C.41 1.02 .18 1.01 .05 .88"],
  4: [0.64, "M.36 .03C.28 .3 .17 .5 .04 .67C.24 .65 .44 .65 .62 .62M.46 .36C.45 .6 .43 .8 .4 1.03"],
  5: [0.6, "M.2 .07C.18 .2 .15 .32 .13 .43C.36 .33 .58 .48 .53 .74C.48 1 .2 1.04 .04 .9M.2 .07C.32 .08 .44 .06 .56 .04"],
  6: [0.58, "M.46 .04C.24 .16 .07 .44 .1 .74C.13 1.03 .48 1.03 .51 .75C.53 .52 .24 .46 .12 .7"],
  7: [0.58, "M.05 .1C.22 .06 .4 .08 .56 .05C.42 .34 .28 .7 .23 1.02"],
  8: [0.6, "M.48 .16C.38 -.03 .1 .05 .15 .27C.2 .47 .54 .52 .52 .78C.5 1.05 .09 1.04 .09 .79C.09 .55 .5 .44 .48 .16"],
  9: [0.58, "M.5 .25C.4 .0 .08 .07 .11 .33C.14 .55 .44 .52 .5 .25C.52 .5 .47 .78 .38 1.03"],
  m: [0.78, "M.05 .5C.08 .66 .07 .84 .05 1C.09 .72 .2 .48 .28 .52C.36 .56 .3 .8 .29 .99C.34 .72 .45 .48 .53 .53C.61 .58 .5 .9 .62 .99C.66 1 .7 .97 .73 .94"],
  i: [0.26, "M.07 .52C.07 .7 .02 .9 .1 .99C.14 1.01 .18 .97 .21 .94M.1 .27L.11 .3"],
  n: [0.5, "M.05 .5C.08 .68 .06 .85 .04 1C.09 .7 .24 .46 .32 .53C.4 .6 .28 .9 .38 .99C.42 1.01 .46 .97 .5 .93"],
  " ": [0.34, ""],
}
const known: Record<string, Point[][]> = {}

/** The points of a figure's strokes, read once from its outline. */
const strokesOf = (ch: string) =>
  (known[ch] ??= HAND[ch][1].split("M").filter(Boolean).map((s) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "path")
    e.setAttribute("d", `M${s.replace(/-?\.?\d*\.?\d+/g, (n) => String(+n * 100))}`)
    const L = e.getTotalLength()
    return Array.from({ length: 27 }, (_, i): Point => {
      const a = e.getPointAtLength((L * i) / 26)
      return [a.x / 100, a.y / 100]
    })
  }))

/** Digits and "min", in the pen's own hand. */
export function write(text: string, x0: number, y0: number, size: number): Mark & { w: number } {
  const p: Mark["p"] = []
  let x = x0
  for (const ch of text) {
    if (!HAND[ch]) continue
    for (const s of strokesOf(ch))
      s.forEach((a, i) => {
        const v: Mark["p"][number] = [x + (a[0] + (1 - a[1]) * 0.13) * size, y0 + a[1] * size]
        if (!i) v.up = true
        p.push(v)
      })
    x += (HAND[ch][0] + 0.1) * size
  }
  return { ...line(p), w: x - x0 }
}

/** Rounds the corners off, as a moving hand does. */
export function soften(p: Point[]): Point[] {
  for (let n = 0; n < 3; n++) {
    const o: Point[] = [p[0]]
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]]
      o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    o.push(p[p.length - 1])
    p = o
  }
  return p
}
