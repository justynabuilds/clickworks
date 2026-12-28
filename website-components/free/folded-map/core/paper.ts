// The paper: how a folded sheet opens. Nothing is simulated; every strip of a panel follows the edge in the hand, so
// it opens the same way each time and can be stopped, held and turned back anywhere.
import type { Plan } from "./print"
import { clamp, mix, smooth } from "./streets"

/** Where the sheet is in its opening. */
export interface Pose {
  /** 0 folded, 1 open. */
  s: number
  /** How far the cover is lifted under the pointer, as a share of fully open. */
  peek: number
  /** Which way it is going: 1 opening, -1 folding. */
  lean: number
  /** How freshly it has opened: 1 just now, 0 relaxed. */
  ease: number
  /** Seconds since it landed. */
  land: number
}

/** Where it lies, on the canvas: folded at r, open at c, and how much bigger the folded one is drawn. */
export interface Place {
  rx: number
  ry: number
  cx: number
  cy: number
  zoom: number
}

const LAYER = 0.8 // between two sheets of a stack
const NU = 12
const NV = 12
const PEEL = 0.62
// where a panel is cut into strips, as shares of it: a sliver at each fold, so paper bends in two px there and is flat beside it
const CUT = Array.from({ length: NU + 1 }, (_, i) => (i === 0 ? 0 : i === NU ? 1 : mix(0.011, 0.989, (i - 1) / (NU - 2))))

// a hand brings it up quickly; the air under it lets it down slowly
export const swing = (p: number) => smooth(1 - Math.pow(1 - clamp(p), 1.45))
/** How far the buttons and the sheet have gone from the folded place to the open one. */
export const travel = (s: number) => swing((s - 0.1) / 0.88)
const hump = (p: number) => Math.sin(Math.PI * clamp(p)) ** 2

/** Each fold's own share of the opening: the cover first, then the pair it was lying on, then the rows. */
export function foldsAt(now: Pose, cols: number) {
  const at = (a: number, b: number) => clamp((now.s - a) / (b - a))
  const o: Record<string, number> = cols > 2 ? { r: at(0.5, 1), 1: at(0.2, 0.7), 3: at(0, 0.46) } : { r: at(0.4, 1), 1: at(0, 0.56) }
  // it opens on from wherever the pointer had lifted it, with no step back to flat
  o[cols - 1] += (1 - o[cols - 1]) * clamp(now.peek)
  return o
}

const VERT = 9
export class Paper {
  /** Position, normal and place on the sheet, per corner. */
  data: Float32Array<ArrayBuffer>
  index: Uint16Array<ArrayBuffer>
  /** The box its shadow falls in. */
  ray: [number, number, number, number] = [0, 0, 0, 0]
  /** The point it's looked at from above. */
  eye: [number, number] = [0, 0]
  private nx: number
  private ny: number
  // per corner: itself and its four neighbours inside the same panel, so creases stay sharp
  private out: number[][] = []
  private p: Float32Array
  private X: Float32Array
  private Z: Float32Array
  private A: Float32Array
  private Y: Float32Array
  private W: Float32Array
  private E: Float32Array

  private g: Plan
  constructor(g: Plan) {
    this.g = g
    const { cols, rows } = g
    const nx = (this.nx = cols * NU)
    const ny = (this.ny = rows * NV)
    const id = (i: number, j: number) => j * (nx + 1) + i
    const index: number[] = []
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const o = this.out.length
        const I = c * NU
        const J = r * NV
        for (let j = 0; j <= NV; j++)
          for (let i = 0; i <= NU; i++)
            this.out.push([id(I + i, J + j), id(I + Math.max(0, i - 1), J + j), id(I + Math.min(NU, i + 1), J + j), id(I + i, J + Math.max(0, j - 1)), id(I + i, J + Math.min(NV, j + 1)), (c + CUT[i]) / cols, (r + CUT[j]) / rows])
        // odd rows are cut the other way, so panels that lie on each other bend alike
        for (let j = 0; j < NV; j++)
          for (let i = 0; i < NU; i++) {
            const q = o + j * (NU + 1) + i
            if (r & 1) index.push(q, q + 1, q + NU + 2, q, q + NU + 2, q + NU + 1)
            else index.push(q, q + 1, q + NU + 1, q + 1, q + NU + 2, q + NU + 1)
          }
      }
    const n = (nx + 1) * (ny + 1)
    this.index = new Uint16Array(index)
    this.data = new Float32Array(this.out.length * VERT)
    this.p = new Float32Array(n * 3)
    this.X = new Float32Array(n)
    this.Z = new Float32Array(n)
    this.A = new Float32Array(n)
    this.Y = new Float32Array(n)
    this.W = new Float32Array(n)
    this.E = new Float32Array(n)
  }

  // paper rests on paper: a carried panel is held up by the one it came off, wherever it lies over it
  private rest(P: Float32Array, H: Float32Array, from: number, under: number, step: number, size: number) {
    for (let a = under - size - 1; a >= 0; a--) {
      const k = from + a * step
      let top = -1
      for (let b = under - size; b < under; b++) {
        const q = from + b * step
        const r = q + step
        const lo = Math.min(P[q], P[r])
        const hi = Math.max(P[q], P[r])
        if (P[k] < lo || P[k] > hi || hi - lo < 1e-4) continue
        top = Math.max(top, mix(H[q], H[r], (P[k] - P[q]) / (P[r] - P[q])))
      }
      if (H[k] < top + LAYER) H[k] = top + LAYER
    }
  }

  private pose(now: Pose, at0: Place) {
    const { cols, rows, pw, ph, w, h } = this.g
    const { nx, ny, X, Z, A, Y, W, E, p } = this
    const T = foldsAt(now, cols)
    const R = rows * LAYER
    const way = now.lean * 0.5 + 0.5
    const turned = (q: number, lag: number) => {
      const v = clamp(q * (1 + PEEL) - PEEL * clamp(lag))
      return mix(1 - swing(1 - v), swing(v), way)
    }
    // the edge in the hand goes first and the rest of the panel follows it round. A panel that carries others keeps
    // its edge up until last, or they would pass through it.
    const follow = (u: number, side: number, carries: boolean) => mix(u, 1 - u, carries ? 1 : way) * 0.8 + side * 0.2
    const flat = 0.022 + 0.085 * now.ease // a fresh fold stands up, then relaxes
    const flutter = Math.exp(-now.land * 5.5) * Math.sin(now.land * 17) * 0.2
    const c1 = T[1]

    // across: from the panel that stays put, out to the cover
    for (let j = 0; j <= ny; j++) {
      const r = Math.min(rows - 1, Math.floor(j / NV))
      const f = CUT[j - r * NV]
      const side = (rows - 1 - r) & 1 ? f : 1 - f
      const at = j * (nx + 1)
      X[at + nx] = w
      Z[at + nx] = 0
      for (let i = nx - 1; i >= 0; i--) {
        const c = Math.floor(i / NU)
        const d = cols - 1 - c
        const l = i - c * NU
        const dx = pw * (CUT[l + 1] - CUT[l])
        const u = 1 - (CUT[l] + CUT[l + 1]) / 2
        let a = 0
        let k = 1
        let up = 0
        if (d & 1) {
          k = turned(T[d], follow(u, side, d < cols - 1))
          up = Math.PI * (1 - k)
          a = up + flat * k
        } else if (d) a = -flat * turned(T[d - 1], 1)
        // carried through the air it hangs a little between the fold and the hand
        if (d > 1) a -= 0.3 * hump(c1 * 1.05) * Math.cos((Math.PI * (d - 2 + u)) / (cols - 2)) * (d & 1 ? k : 1)
        E[at + i] = k
        A[at + i] = up
        X[at + i] = X[at + i + 1] - dx * Math.cos(a)
        Z[at + i] = Z[at + i + 1] + dx * Math.sin(a)
      }
      if (cols > 2 && c1 > 0 && c1 < 1) this.rest(X, Z, at, (cols - 1) * NU, 1, NU)
    }
    // then up: the same, from the bottom row
    for (let i = 0; i <= nx; i++) {
      const c = Math.min(cols - 1, Math.floor(i / NU))
      const side = ((c + CUT[i - c * NU]) / cols - 0.72) ** 2 * 1.9
      Y[ny * (nx + 1) + i] = h
      W[ny * (nx + 1) + i] = 0
      for (let j = ny - 1; j >= 0; j--) {
        const r = Math.floor(j / NV)
        const e = rows - 1 - r
        const l = j - r * NV
        const dy = ph * (CUT[l + 1] - CUT[l])
        const v = 1 - (CUT[l] + CUT[l + 1]) / 2
        const at = j * (nx + 1) + i
        let b = 0
        if (e & 1) {
          const k = turned(T.r, follow(v, side, true))
          b = Math.PI * (1 - k) + flat * k
        } else if (e) b = -flat * turned(T.r, 1) - 0.34 * hump(T.r * 1.04) * Math.cos(Math.PI * v) + flutter * v * v * (0.6 + side)
        Y[at] = Y[at + nx + 1] - dy * Math.cos(b)
        W[at] = Math.max(0, W[at + nx + 1] + dy * Math.sin(b))
      }
      if (T.r > 0 && T.r < 1) this.rest(Y, W, i, (rows - 1) * NV, nx + 1, NV)
    }

    // lay it down: the folded one a little turned, the open one straight
    const all = swing(now.s * 0.98 + 0.01)
    const turn = mix(-0.05, 0, all)
    const C = Math.cos(turn)
    const S = Math.sin(turn)
    const er = turned(T.r, 1)
    const kx = cols > 2 ? mix(swing(T[3]) / 3, 1, swing(c1)) : swing(c1)
    const ky = travel(now.s)
    const zoom = mix(at0.zoom, 1, all)
    const ox = mix(at0.rx, at0.cx, swing(now.s)) - (w / 2 - pw / 2) * (1 - kx) * zoom
    const oy = mix(at0.ry, at0.cy, ky) - (h / 2 - ph / 2) * (1 - ky) * zoom
    this.eye = [mix(at0.rx, at0.cx, swing(now.s)), mix(at0.ry, at0.cy, ky)]
    const far: number[] = []
    for (let d = 1; d < cols; d += 2) far[d] = turned(T[d], 1)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const at = j * (nx + 1) + i
        const c9 = Math.min(cols - 1, Math.floor(i / NU))
        const c0 = i && i % NU === 0 && i < nx ? c9 - 1 : c9
        const r9 = Math.min(rows - 1, Math.floor(j / NV))
        const r0 = j && j % NV === 0 && j < ny ? r9 - 1 : r9
        let x = 0
        let z = 0
        let n = 0
        // a fold belongs to the panels on both sides, so it sits halfway between their layers
        for (let c = c0; c <= c9; c++)
          for (let r = r0; r <= r9; r++) {
            const d = cols - 1 - c
            const lo = at - i + c * NU
            const a = (A[Math.max(lo, at - 1)] + A[Math.min(lo + NU - 1, at)]) / 2
            const k = E[Math.min(lo + NU - 1, at)]
            const t = W[at] + (rows - 1 - r) * LAYER * (1 - er)
            let lift = 0
            for (let q = 1; q <= d; q += 2) lift += 2 * R * (1 - (q === d ? k : far[q]))
            x += Math.sin(a) * t
            z += Math.cos(a) * t + lift
            n++
          }
        const lx = (X[at] + x / n - w / 2) * zoom
        const ly = (Y[at] - h / 2) * zoom
        const q = at * 3
        p[q] = ox + lx * C - ly * S
        p[q + 1] = oy + lx * S + ly * C
        p[q + 2] = 1.2 + (Math.max(0, Z[at]) + z / n) * zoom
      }
  }

  shape(now: Pose, place: Place) {
    this.pose(now, place)
    const { p, out, data } = this
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9]
    for (let i = 0; i < out.length; i++) {
      const v = out[i]
      const o = i * VERT
      const [k, L, Q, N, D] = [v[0] * 3, v[1] * 3, v[2] * 3, v[3] * 3, v[4] * 3]
      const ax = p[Q] - p[L]
      const ay = p[Q + 1] - p[L + 1]
      const az = p[Q + 2] - p[L + 2]
      const bx = p[D] - p[N]
      const by = p[D + 1] - p[N + 1]
      const bz = p[D + 2] - p[N + 2]
      const X = ay * bz - az * by
      const Y = az * bx - ax * bz
      const Z = ax * by - ay * bx
      const q = Math.hypot(X, Y, Z) || 1
      data[o] = p[k]
      data[o + 1] = p[k + 1]
      data[o + 2] = p[k + 2]
      data[o + 3] = X / q
      data[o + 4] = Y / q
      data[o + 5] = Z / q
      data[o + 6] = v[5]
      data[o + 7] = v[6]
      const sx = p[k] + p[k + 2] * 0.2
      const sy = p[k + 1] + p[k + 2] * 0.42
      x0 = Math.min(x0, sx)
      x1 = Math.max(x1, sx)
      y0 = Math.min(y0, sy)
      y1 = Math.max(y1, sy)
    }
    this.ray = [x0 - 56, y0 - 50, x1 - x0 + 112, y1 - y0 + 112]
  }
}
