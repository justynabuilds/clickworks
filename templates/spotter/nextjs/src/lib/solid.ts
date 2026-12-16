// The shape of the card. Its thickness is one drawing rather than strips in 3D, because thin strips
// break into dashes when you see them edge on. Each layer (paper, ink, paper) is the outline of a
// slab seen from where you stand, painted from far to near behind the face.

type Point = [x: number, y: number]

const WIDTH = 55
const HEIGHT = 85
const THICK = 5
const CORNER = 7
const DISTANCE = WIDTH * 10
const DEGREE = Math.PI / 180

/** Straight sides and squircle corners, clockwise from the top right. */
const outline: Point[] = (() => {
  const FACETS = 24
  const SAMPLES = 72
  const corners: [number, number][] = [[WIDTH - CORNER, CORNER], [WIDTH - CORNER, HEIGHT - CORNER], [CORNER, HEIGHT - CORNER], [CORNER, CORNER]]
  return corners.flatMap(([cx, cy], quarter) => {
    // Sampled finely, then picked at even distances along the curve.
    const fine: Point[] = Array.from({ length: SAMPLES + 1 }, (_, k) => {
      const angle = (k / SAMPLES + quarter) * (Math.PI / 2)
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      const reach = CORNER / (c ** 4 + s ** 4) ** 0.25
      return [cx + reach * s, cy - reach * c]
    })
    const along = [0]
    for (let k = 1; k <= SAMPLES; k++) along.push(along[k - 1] + Math.hypot(fine[k][0] - fine[k - 1][0], fine[k][1] - fine[k - 1][1]))
    return Array.from({ length: FACETS + 1 }, (_, k) => fine[along.findIndex((d) => d >= (k / FACETS) * along[SAMPLES])] ?? fine[SAMPLES])
  })
})()

/** The outline around a set of points. */
function hull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Point[]) => {
    const edge: Point[] = []
    for (const p of list) {
      while (edge.length > 1) {
        const [o, a] = edge.slice(-2)
        if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) > 0) break
        edge.pop()
      }
      edge.push(p)
    }
    return edge.slice(0, -1)
  }
  return `M${[...half(sorted), ...half(sorted.reverse())].map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L")}Z`
}

/** The three layers of the edge for a card tilted `x`, turned `y` degrees and lifted towards you. */
function layers(x: number, y: number, lift: number) {
  const [cx, sx, cy, sy] = [Math.cos(x * DEGREE), Math.sin(x * DEGREE), Math.cos(y * DEGREE), Math.sin(y * DEGREE)]
  const ring = (z: number) =>
    outline.map(([px, py]): Point => {
      const dx = px - WIDTH / 2
      const dy = py - HEIGHT / 2
      const back = -dx * sy + z * cy
      const scale = DISTANCE / (DISTANCE - (dy * sx + back * cx + lift))
      return [(dx * cy + z * sy) * scale + WIDTH / 2, (dy * cx - back * sx) * scale + HEIGHT / 2]
    })
  const near = cy < 0 ? -1 : 1
  const [a, b, c, d] = [-1, -0.48, 0.48, 1].map((at) => ring((at * near * THICK) / 2))
  return [hull([...a, ...b]), hull([...b, ...c]), hull([...c, ...d])]
}

/** Everything the card needs to be drawn at one moment. `turn` runs from 0 (front) to π (back). */
export function pose(turn: number, tiltX: number, tiltY: number, unit: number) {
  const half = Math.min(Math.max(turn, 0), Math.PI)
  const x = 9 - 7.5 * ((1 - Math.cos(half)) / 2) + tiltX
  const y = turn / DEGREE + tiltY
  const rise = Math.abs(Math.sin(turn))
  const turned = `rotateX(${x.toFixed(3)}deg) rotateY(${y.toFixed(3)}deg)`
  const shade = (facing: number) => ((1 - Math.max(facing, 0)) * 0.22).toFixed(3)
  return {
    layers: layers(x, y, (rise * 30) / unit),
    box: `perspective(calc(var(--u) * ${DISTANCE})) translateZ(${(rise * 30).toFixed(1)}px) ${turned}`,
    drop: `perspective(calc(var(--u) * ${DISTANCE})) translate3d(0, calc(var(--u) * 0.6), -30px) ${turned}`,
    dropOpacity: (1 - rise * 0.3).toFixed(3),
    front: shade(Math.cos(turn)),
    back: shade(-Math.cos(turn)),
  }
}

/** The card at rest, for the first paint. */
export const start = {
  pose: pose(0, 0, 0, 274 / WIDTH),
  cut: `polygon(${outline.map(([x, y]) => `${((x / WIDTH) * 100).toFixed(3)}% ${((y / HEIGHT) * 100).toFixed(3)}%`).join(", ")})`,
  edge: outline.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" "),
}
