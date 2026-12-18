// Everything printed or drawn on paper and glass: the slip (front, back, and backlit by the lamp),
// each toner copy, the dust on the glass and the rulers. Drawn once into canvases at 3x.

import { BLACK, WHITE, css, mix, type RGB } from "./color"
import { GH, GW, OX, OY, PH, PW, SH, SW, TS, fitValue } from "./layout"
import type { FontSpec } from "./fonts"
import { cv, formation, paperCanvas, rng, sized, valueNoise } from "./textures"

export type SheetOptions = {
  label: string
  value: string
  accent: RGB
  paper: RGB
  ink: RGB
  valueFont: FontSpec
  labelFont: FontSpec
}

function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, track: number) {
  let cx = x
  for (const ch of text) {
    ctx.fillText(ch, cx, y)
    cx += ctx.measureText(ch).width + track
  }
}

export function createSheets(opts: SheetOptions) {
  const valueFont = (size: number) => `${opts.valueFont.style} ${opts.valueFont.weight} ${size}px ${opts.valueFont.family}`
  // The typed value sets its own size so the whole address fits the slip in any font. Below 12px it
  // condenses instead of shrinking further, so long values stay readable.
  const width100 = (() => {
    const ctx = cv(1, 1).getContext("2d")!
    ctx.font = valueFont(100)
    return ctx.measureText(opts.value || " ").width || 1
  })()
  const { size: valueSize, condense: valueCondense } = fitValue(width100)
  const accentHi = mix(opts.accent, WHITE, 0.3)
  const litPaper = mix(opts.accent, WHITE, 0.86)
  const litDust = mix(opts.accent, WHITE, 0.62)
  const labelInk = mix(opts.ink, opts.paper, 0.55)
  /** Paper fibre clouds shared by the slip's front, back and backlit views. */
  const form = formation(SW, SH, 21)

  // The printing on the original, in its own coordinates.
  function slipText(ctx: CanvasRenderingContext2D, look: { label: string; ink: string; alpha: number; spread?: boolean }) {
    const rand = rng(11)
    ctx.save()
    ctx.textBaseline = "alphabetic"
    ctx.globalAlpha = look.alpha
    ctx.fillStyle = look.label
    ctx.font = `${opts.labelFont.style} ${opts.labelFont.weight} 9.4px ${opts.labelFont.family}`
    tracked(ctx, opts.label.toUpperCase(), 18, 27, 1.3)
    ctx.font = valueFont(valueSize)
    const chars = [...opts.value]
    const xs = chars.map((_, i) => ctx.measureText(chars.slice(0, i).join("")).width)
    ctx.translate(18, 0)
    ctx.scale(valueCondense, 1)
    chars.forEach((ch, i) => {
      const dx = (rand() - 0.5) * 0.35
      const dy = (rand() - 0.5) * 0.4
      const pressure = 0.86 + rand() * 0.14
      ctx.globalAlpha = look.alpha * pressure
      ctx.fillStyle = look.ink
      ctx.fillText(ch, xs[i] + dx, 62 + dy)
      if (look.spread) {
        ctx.globalAlpha = look.alpha * 0.35
        ctx.fillText(ch, xs[i] + dx + 0.35, 62 + dy + 0.2)
      }
    })
    ctx.restore()
  }

  function mirroredText(blur: number, alpha: number) {
    const canvas = cv(SW * TS, SH * TS)
    const ctx = canvas.getContext("2d")!
    ctx.filter = blur ? `blur(${blur * TS}px)` : "none"
    ctx.setTransform(-TS, 0, 0, TS, SW * TS, 0)
    slipText(ctx, { label: "#000", ink: "#000", alpha })
    return canvas
  }

  function edges(ctx: CanvasRenderingContext2D) {
    const edge = (x0: number, y0: number, x1: number, y1: number, k: number) => {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1)
      grad.addColorStop(0, `rgba(30,30,30,${k})`)
      grad.addColorStop(1, "rgba(30,30,30,0)")
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, SW, SH)
    }
    edge(SW, 0, SW - 7, 0, 0.12)
    edge(0, SH, 0, SH - 6, 0.14)
    edge(0, 0, 5, 0, 0.06)
  }

  /** The slip face up, as it lies on the desk. */
  function front() {
    const canvas = paperCanvas(SW, SH, opts.paper, form, 14, 4, true, 0.6)
    const ctx = canvas.getContext("2d")!
    const type = cv(canvas.width, canvas.height)
    const typeCtx = type.getContext("2d")!
    typeCtx.scale(TS, TS)
    slipText(typeCtx, { label: css(labelInk), ink: css(opts.ink), alpha: 1 })
    const mask = cv(canvas.width, canvas.height)
    const maskCtx = mask.getContext("2d")!
    const maskData = maskCtx.createImageData(mask.width, mask.height)
    const rand = rng(9)
    for (let i = 0; i < maskData.data.length; i += 4) maskData.data[i + 3] = (0.8 + rand() * 0.2) * 255
    maskCtx.putImageData(maskData, 0, 0)
    typeCtx.setTransform(1, 0, 0, 1, 0, 0)
    typeCtx.globalCompositeOperation = "destination-in"
    typeCtx.drawImage(mask, 0, 0)
    ctx.drawImage(type, 0, 0)
    ctx.scale(TS, TS)
    const sheen = ctx.createLinearGradient(0, 0, SW, SH)
    sheen.addColorStop(0, "rgba(255,255,255,0.08)")
    sheen.addColorStop(1, "rgba(0,0,0,0.05)")
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, SW, SH)
    return canvas
  }

  /** The slip face down on the glass: plain back with faint mirrored show-through. */
  function back() {
    const canvas = paperCanvas(SW, SH, mix(opts.paper, BLACK, 0.075), form, 14, 5, true, 0.6)
    const ctx = canvas.getContext("2d")!
    ctx.drawImage(mirroredText(0.6, 0.035), 0, 0)
    ctx.scale(TS, TS)
    const sheen = ctx.createLinearGradient(0, 0, SW, SH)
    sheen.addColorStop(0, "rgba(255,255,255,0.10)")
    sheen.addColorStop(0.5, "rgba(255,255,255,0)")
    sheen.addColorStop(1, "rgba(0,0,0,0.10)")
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, SW, SH)
    edges(ctx)
    return canvas
  }

  /** The slip with the lamp behind it: fibres and mirrored type glow through. */
  function lit() {
    const canvas = paperCanvas(SW, SH, litPaper, form, 46, 6, false, 0.3)
    const ctx = canvas.getContext("2d")!
    ctx.globalCompositeOperation = "multiply"
    ctx.drawImage(mirroredText(0.55, 0.62), 0, 0)
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 0.5
    ctx.drawImage(mirroredText(0, 0.25), 0, 0)
    return canvas
  }

  // The copier paper and the open-glass toner field are built once, ahead of the first copy.
  let baseSheet: HTMLCanvasElement | null = null
  let toner: HTMLCanvasElement | null = null
  function copyBase() {
    if (!baseSheet) baseSheet = paperCanvas(PW, PH, mix(opts.paper, [242, 242, 238], 0.6), formation(PW, PH, 301), 10, 401, false, 0.7)
    return baseSheet
  }
  function tonerField() {
    if (toner) return toner
    const rand = rng(555)
    const Wd = PW * TS
    const Hd = PH * TS
    const field = cv(Wd, Hd)
    const fieldCtx = field.getContext("2d")!
    const image = fieldCtx.createImageData(Wd, Hd)
    const px = image.data
    const mottle = valueNoise(Wd, Hd, 9 * TS, rand)
    const band = rand() * 6.28
    for (let y = 0; y < Hd; y++) {
      const row = 0.8 + 0.05 * Math.sin(y / TS / 6 + band)
      for (let x = 0; x < Wd; x++) {
        if (x >= OX * TS && x < (OX + SW) * TS && y >= OY * TS && y < (OY + SH) * TS) continue
        const i = (y * Wd + x) * 4
        const a = row + (mottle[y * Wd + x] - 0.5) * 0.18 + (rand() - 0.5) * 0.3
        px[i] = 22
        px[i + 1] = 22
        px[i + 2] = 24
        px[i + 3] = Math.max(0, Math.min(1, a)) * 255
      }
    }
    fieldCtx.putImageData(image, 0, 0)
    return (toner = field)
  }

  /** Copy number n. With the lid open the empty glass prints as a toner border; every copy differs. */
  function copy(n: number, lidOpen: boolean) {
    const rand = rng(1000 + n * 17)
    const Wd = PW * TS
    const Hd = PH * TS
    const canvas = cv(Wd, Hd)
    const ctx = canvas.getContext("2d")!
    ctx.drawImage(copyBase(), 0, 0)
    if (lidOpen) {
      // Flipped per copy so no two toner fields match.
      ctx.save()
      ctx.translate(n % 2 ? Wd : 0, n % 3 === 0 ? Hd : 0)
      ctx.scale(n % 2 ? -1 : 1, n % 3 === 0 ? -1 : 1)
      ctx.drawImage(tonerField(), 0, 0)
      ctx.restore()
    }
    ctx.save()
    ctx.scale(TS, TS)
    // The copier picks up the edge of the original.
    ctx.strokeStyle = lidOpen ? "rgba(35,35,37,0.4)" : "rgba(60,60,62,0.22)"
    ctx.lineWidth = lidOpen ? 0.7 : 0.5
    ctx.strokeRect(OX + 0.35, OY + 0.35, SW - 0.7, SH - 0.7)
    if (!lidOpen) {
      ctx.fillStyle = "rgba(60,60,62,0.10)"
      ctx.fillRect(OX + SW - 1, OY + 2, 1.4, SH)
      ctx.fillRect(OX + 2, OY + SH - 0.6, SW, 1.2)
    }
    const shade = ctx.createLinearGradient(OX, OY, OX + SW, OY)
    shade.addColorStop(0, "rgba(0,0,0,0.06)")
    shade.addColorStop(0.25, "rgba(0,0,0,0)")
    shade.addColorStop(1, "rgba(0,0,0,0.04)")
    ctx.fillStyle = shade
    ctx.fillRect(OX, OY, SW, SH)
    ctx.restore()
    // The type, in toner, a hair off square.
    const type = cv(SW * TS, SH * TS)
    const typeCtx = type.getContext("2d")!
    typeCtx.scale(TS, TS)
    slipText(typeCtx, { label: "#1d1d1f", ink: "#121214", alpha: 1, spread: true })
    const mask = cv(type.width, type.height)
    const maskCtx = mask.getContext("2d")!
    const maskData = maskCtx.createImageData(mask.width, mask.height)
    for (let i = 0; i < maskData.data.length; i += 4) maskData.data[i + 3] = (rand() < 0.05 ? 0.5 : 0.88 + rand() * 0.12) * 255
    maskCtx.putImageData(maskData, 0, 0)
    typeCtx.setTransform(1, 0, 0, 1, 0, 0)
    typeCtx.globalCompositeOperation = "destination-in"
    typeCtx.drawImage(mask, 0, 0)
    ctx.save()
    ctx.translate(OX * TS, OY * TS)
    ctx.rotate((rand() - 0.5) * 0.004)
    ctx.drawImage(type, 0, 0)
    ctx.restore()
    ctx.save()
    ctx.scale(TS, TS)
    for (let i = 0; i < (lidOpen ? 46 : 26); i++) {
      const near = rand() < 0.6
      const x = near ? OX + 16 + rand() * 215 : rand() * PW
      const y = near ? OY + 44 + rand() * 26 : rand() * PH
      ctx.fillStyle = `rgba(18,18,20,${0.2 + rand() * 0.5})`
      ctx.beginPath()
      ctx.arc(x, y, 0.2 + rand() * (near ? 0.3 : 0.5), 0, 7)
      ctx.fill()
    }
    if (rand() < 0.6) {
      const x = OX + 20 + rand() * (SW - 40)
      ctx.fillStyle = `rgba(30,30,32,${0.06 + rand() * 0.07})`
      ctx.fillRect(x, 0, 0.6, PH)
    }
    // A warm sheet straight off the fuser isn't flat.
    const wave = ctx.createLinearGradient(0, 0, PW, 0)
    const phase = rand()
    for (let k = 0; k <= 6; k++) wave.addColorStop(k / 6, `rgba(${k % 2 ? "255,255,255" : "0,0,0"},${0.025 + 0.02 * Math.sin(k + phase * 6)})`)
    ctx.fillStyle = wave
    ctx.fillRect(0, 0, PW, PH)
    ctx.restore()
    return canvas
  }

  /** Dust, hairs and a thumbprint on the glass; `lit` is the version the lamp lights up. */
  function dust(lit: boolean) {
    const rand = rng(77)
    const canvas = cv(GW * TS, GH * TS)
    const ctx = canvas.getContext("2d")!
    ctx.scale(TS, TS)
    for (let i = 0; i < 70; i++) {
      const x = rand() * GW
      const y = rand() * GH
      const r = 0.25 + rand() * rand() * 0.9
      ctx.fillStyle = lit ? css(litDust, 0.35 + rand() * 0.6) : `rgba(255,255,255,${0.04 + rand() * 0.07})`
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fill()
    }
    for (let i = 0; i < 5; i++) {
      const x = rand() * GW
      const y = rand() * GH
      const angle = rand() * 6.28
      const len = 3 + rand() * 7
      ctx.strokeStyle = lit ? css(litDust, 0.45) : "rgba(255,255,255,0.05)"
      ctx.lineWidth = 0.35
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + Math.cos(angle) * len * 0.5 + 1.5, y + Math.sin(angle) * len * 0.5, x + Math.cos(angle) * len, y + Math.sin(angle) * len)
      ctx.stroke()
    }
    // A thumbprint where someone pressed a sheet flat.
    ctx.save()
    ctx.translate(300, 96)
    ctx.rotate(-0.5)
    ctx.lineWidth = 0.5
    for (let k = 0; k < 11; k++) {
      ctx.strokeStyle = lit ? css(litDust, 0.16 - k * 0.01) : `rgba(255,255,255,${0.028 - k * 0.002})`
      ctx.beginPath()
      ctx.ellipse(0, 0, 2 + k * 1.2, 3 + k * 1.55, 0, 0.2, Math.PI * 1.85)
      ctx.stroke()
    }
    ctx.restore()
    return canvas
  }

  /** Printed rulers along the top and left edge of the glass. */
  function rulers(canvas: HTMLCanvasElement) {
    canvas.width = GW * TS
    canvas.height = GH * TS
    sized(canvas, GW, GH)
    const ctx = canvas.getContext("2d")!
    ctx.scale(TS, TS)
    const tick = css(accentHi, 0.3)
    const major = css(accentHi, 0.42)
    for (let x = 6, i = 1; x < GW - 4; x += 6, i++) {
      ctx.fillStyle = i % 5 === 0 ? major : tick
      ctx.fillRect(x, 0, 0.55, i % 5 === 0 ? 5 : 2.5)
    }
    for (let y = 6, i = 1; y < GH - 4; y += 6, i++) {
      ctx.fillStyle = i % 5 === 0 ? major : tick
      ctx.fillRect(0, y, i % 5 === 0 ? 5 : 2.5, 0.55)
    }
    ctx.font = '600 5px "Geist", "Inter", sans-serif'
    ctx.fillStyle = css(accentHi, 0.38)
    ctx.fillText("A6", 258, 10)
    ctx.fillText("A5", 330, 10)
    ctx.save()
    ctx.translate(10, 112)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText("A6", 0, 0)
    ctx.restore()
  }

  return { front, back, lit, copy, dust, rulers, copyBase, tonerField }
}
