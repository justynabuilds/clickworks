// Everything drawn once into canvases: seeded random, value noise, paper with fibres and tooth, grain and foam.

import { TS } from "./layout"
import type { RGB } from "./color"

export function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function cv(w: number, h: number) {
  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  return canvas
}
export function sized(canvas: HTMLCanvasElement, w: number, h: number) {
  canvas.style.width = w + "px"
  canvas.style.height = h + "px"
  return canvas
}
export function into(el: HTMLCanvasElement, src: HTMLCanvasElement, w: number, h: number) {
  el.width = src.width
  el.height = src.height
  sized(el, w, h)
  el.getContext("2d")!.drawImage(src, 0, 0)
}
// Rotated sheets keep the paper edge inside the bitmap, so it is smoothed rather than stair-stepped.
export function bleed(canvas: HTMLCanvasElement, w: number, h: number, px = 2) {
  const out = cv(canvas.width + px * 2 * TS, canvas.height + px * 2 * TS)
  out.getContext("2d")!.drawImage(canvas, px * TS, px * TS)
  out.style.cssText = `position:absolute;left:${-px}px;top:${-px}px;width:${w + px * 2}px;height:${h + px * 2}px;max-width:none`
  return out
}
export function valueNoise(w: number, h: number, cell: number, rand: () => number) {
  const gw = Math.ceil(w / cell) + 2
  const gh = Math.ceil(h / cell) + 2
  const grid = new Float32Array(gw * gh).map(() => rand())
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const fx = x / cell
      const fy = y / cell
      const ix = fx | 0
      const iy = fy | 0
      const tx = fx - ix
      const ty = fy - iy
      const sx = tx * tx * (3 - 2 * tx)
      const sy = ty * ty * (3 - 2 * ty)
      const a = grid[iy * gw + ix]
      const b = grid[iy * gw + ix + 1]
      const c = grid[(iy + 1) * gw + ix]
      const d = grid[(iy + 1) * gw + ix + 1]
      out[y * w + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
    }
  return out
}
// Paper fibre clouds: faint in reflected light, strong when the lamp shines through.
export function formation(w: number, h: number, seed: number) {
  const rand = rng(seed)
  const Wd = w * TS
  const Hd = h * TS
  const coarse = valueNoise(Wd, Hd, 26 * TS, rand)
  const medium = valueNoise(Wd, Hd, 8 * TS, rand)
  const fine = valueNoise(Wd, Hd, 2.5 * TS, rand)
  const form = new Float32Array(Wd * Hd)
  for (let i = 0; i < form.length; i++) form[i] = coarse[i] * 0.45 + medium[i] * 0.35 + fine[i] * 0.2
  return form
}
// Surface tooth: a fine height field lit from the top left, sized so it survives at screen resolution.
// Every sheet of the same size shares it, so it's computed once.
const toothCache = new Map<string, Float32Array>()
function toothShade(Wd: number, Hd: number) {
  const key = Wd + "x" + Hd
  const hit = toothCache.get(key)
  if (hit) return hit
  const rand = rng(991)
  const fine = valueNoise(Wd, Hd, 1.3 * TS, rand)
  const coarse = valueNoise(Wd, Hd, 4.5 * TS, rand)
  const hgt = new Float32Array(Wd * Hd)
  const out = new Float32Array(Wd * Hd)
  for (let i = 0; i < hgt.length; i++) hgt[i] = fine[i] * 0.62 + coarse[i] * 0.38
  for (let y = 0, p = 0; y < Hd; y++)
    for (let x = 0; x < Wd; x++, p++) {
      const dx = hgt[p + (x < Wd - 1 ? 1 : 0)] - hgt[p - (x > 0 ? 1 : 0)]
      const dy = hgt[p + (y < Hd - 1 ? Wd : 0)] - hgt[p - (y > 0 ? Wd : 0)]
      out[p] = -(dx * 0.6 + dy * 0.8) * 70
    }
  toothCache.set(key, out)
  return out
}
export function paperCanvas(w: number, h: number, rgb: RGB, form: Float32Array, amt: number, seed: number, fibre = true, relief = 1) {
  const rand = rng(seed)
  const Wd = w * TS
  const Hd = h * TS
  const canvas = cv(Wd, Hd)
  const ctx = canvas.getContext("2d")!
  const image = ctx.createImageData(Wd, Hd)
  const px = image.data
  const shade = toothShade(Wd, Hd)
  for (let y = 0, i = 0, p = 0; y < Hd; y++)
    for (let x = 0; x < Wd; x++, p++, i += 4) {
      const n = (form[p] - 0.5) * amt + shade[p] * relief + (rand() - 0.5) * 6
      px[i] = rgb[0] + n
      px[i + 1] = rgb[1] + n
      px[i + 2] = rgb[2] + n * 0.95
      px[i + 3] = 255
    }
  ctx.putImageData(image, 0, 0)
  if (fibre) {
    ctx.lineCap = "round"
    for (let i = 0; i < (w * h) / 60; i++) {
      const x = rand() * Wd
      const y = rand() * Hd
      const len = (1.5 + rand() * 5) * TS
      const angle = rand() * 6.28
      const bend = (rand() - 0.5) * len * 0.6
      const ex = x + Math.cos(angle) * len
      const ey = y + Math.sin(angle) * len
      ctx.strokeStyle = rand() < 0.6 ? `rgba(90,82,66,${0.025 + rand() * 0.045})` : `rgba(255,255,252,${0.1 + rand() * 0.14})`
      ctx.lineWidth = (0.2 + rand() * 0.35) * TS
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo((x + ex) / 2 - Math.sin(angle) * bend, (y + ey) / 2 + Math.cos(angle) * bend, ex, ey)
      ctx.stroke()
    }
  }
  return canvas
}
export function noiseURL(size: number, amp: number, seed: number) {
  const rand = rng(seed)
  const canvas = cv(size, size)
  const ctx = canvas.getContext("2d")!
  const image = ctx.createImageData(size, size)
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * amp
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL()
}
// The white pad under the lid: open-cell foam, a little grey from use.
export function foamURL() {
  const rand = rng(8)
  const size = 240
  const canvas = cv(size, size)
  const ctx = canvas.getContext("2d")!
  // only the specks, on nothing: the pad's own colour shows through, so the foam follows the theme
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${0.02 + rand() * 0.04})` : `rgba(255,255,255,${0.15 + rand() * 0.2})`
    ctx.beginPath()
    ctx.arc(rand() * size, rand() * size, 0.4 + rand() * 1.4, 0, 7)
    ctx.fill()
  }
  return canvas.toDataURL()
}

/** Where an element is right now, moving or not: its place and its turn. */
export function pose(el: HTMLElement) {
  const m = new DOMMatrix(getComputedStyle(el).transform)
  return { x: m.e, y: m.f, r: (Math.atan2(m.b, m.a) * 180) / Math.PI }
}
