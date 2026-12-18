// The light that falls through the lens and across the paper to the words being read. It leaves as
// tall as the lens and widens on the way, then fades out over the text. It sits behind the page, so
// the ink is never washed out.
import { clamp, colour, one, rgba } from "./tools"

interface Beam { from: number; textAt: number; to: number; y: number; size: "phone" | "tablet" | "desktop" }

const shapes = { phone: { start: 12, spread: 34, tall: 180 }, tablet: { start: 15, spread: 48, tall: 240 }, desktop: { start: 17, spread: 64, tall: 300 } }
const steps: [number, number][] = [[0, 0], [0.2, 0.18], [0.36, 0.62], [0.5, 1], [0.64, 0.62], [0.8, 0.18], [1, 0]]

export function drawLight({ from, textAt, to, y, size }: Beam) {
  const canvas = one<HTMLCanvasElement>(".light")
  const ctx = canvas?.getContext("2d")
  if (!canvas || !ctx) return
  const { start, spread, tall } = shapes[size]
  const width = Math.max(1, Math.round(to - from))
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(tall * dpr)
  Object.assign(canvas.style, { width: `${width}px`, height: `${tall}px`, left: `${from}px`, top: `${y - tall / 2}px` })
  ctx.scale(dpr, dpr)
  const light = colour("light")
  const turn = clamp((textAt - from) / width, 0.15, 0.85)
  const band = (x: number, half: number, strength: number) => {
    const shade = ctx.createLinearGradient(0, tall / 2 - half * 2.2, 0, tall / 2 + half * 2.2)
    for (const [at, alpha] of steps) shade.addColorStop(at, rgba(light, alpha * strength))
    ctx.fillStyle = shade
    ctx.fillRect(x, tall / 2 - half * 2.2, 1, half * 4.4)
  }
  for (let x = 0; x < width; x++) {
    const t = x / width
    const past = clamp((t - turn) / (1 - turn), 0, 1)
    const strength = 1 - past * past * (3 - 2 * past)
    const half = start + spread * t ** 0.85
    band(x, half * 0.55, 0.92 * strength) // a bright middle
    band(x, half * 1.25, 0.32 * strength) // and a wide, faint edge
  }
}
