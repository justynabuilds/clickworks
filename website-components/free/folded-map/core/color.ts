// Any CSS colour as numbers, by painting it, so a colour from the site can be checked against the paper it's drawn on.
type RGB = [number, number, number]

let cx: CanvasRenderingContext2D | null | undefined
function rgb(color: string): RGB | null {
  if (cx === undefined) {
    const c = document.createElement("canvas")
    c.width = c.height = 1
    cx = c.getContext("2d", { willReadFrequently: true })
  }
  if (!cx) return null
  cx.clearRect(0, 0, 1, 1)
  cx.fillStyle = "rgb(0 0 0 / 0)"
  cx.fillStyle = color
  cx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data
  return a < 128 ? null : [r, g, b]
}
const light = (c: RGB) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [light(a), light(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** `color`, moved towards `ink` only as far as it takes to be seen on `paper` (3:1, the least for a drawn line).
 * `whole`: all the way there instead, so a brand colour on itself gives the clean ink and nothing muddy between. */
export function readable(color: string, paper: string, ink: string, whole = false): string {
  const [c, p, i] = [rgb(color), rgb(paper), rgb(ink)]
  if (!c || !p || !i) return color
  if (whole) return contrast(c, p) >= 3 ? color : ink
  for (let t = 0; t <= 1; t += 0.1) {
    const m = c.map((v, k) => Math.round(v + (i[k] - v) * t)) as RGB
    if (contrast(m, p) >= 3) return t ? `rgb(${m.join(" ")})` : color
  }
  return ink
}
