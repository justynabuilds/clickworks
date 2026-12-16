// Draws the drum: a matte white roller lit from above, with every quarter since your first job
// printed round it, a bead for each piece of work, a pressed plate for the next job, and the lens.
// Months are counted from year 0, so January 2027 is 2027 * 12.
import { clamp, mix, rgba, type Colour } from "./tools"

export type Target = { month: number } | { next: true } | { href: string }
export interface Span { id: string; name: string; from: number; to: number; work: { title: string; month: number; href?: string }[]; el?: HTMLElement }
export interface View {
  width: number
  height: number
  size: "phone" | "tablet" | "desktop"
  left: number
  right: number
  /** The height of the lens, and the radius of the drum. */
  line: number
  radius: number
  jobs: Span[]
  first: number
  last: number
  /** The plate for the next job starts here and is this many months long. */
  plate: number
  plateLength: number
  total: number
  now: number
  next: { title: string; note: string; reading: string }
  rest?: { reading?: string }
  colours: { ink: Colour; muted: Colour; drum: Colour }
  font: string
  /** The month under the lens, the job being read, and the label being pointed at. */
  shown: number
  reading: number | null
  hover: string | null
  calm: boolean
}
export interface Hit { key: string; to: Target; x: number; y: number; w: number; h: number }

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const monthName = (m: number) => `${months[((Math.floor(m) % 12) + 12) % 12]} ${Math.floor(Math.floor(m) / 12)}`
export const wrap = (v: View, m: number) => ((((m - v.first) % v.total) + v.total) % v.total) + v.first
export const jobAt = (v: View, m: number) => {
  const at = wrap(v, m)
  const i = v.jobs.findIndex((job) => at >= job.from && at < job.to + 1)
  return i < 0 ? null : i
}

const brightness = ([r, g, b]: Colour) => (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255
const black: Colour = [0, 0, 0]
const white = (alpha: number) => `rgba(255, 255, 255, ${alpha})`

/** Labels and brightness glide to where they should be. These keep where they are now. */
export function drawing(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!
  const current: Record<string, number> = {}

  return function paint(v: View) {
    const dpr = Math.min(2.5, devicePixelRatio || 1)
    const wide = Math.round(v.width * dpr)
    const tall = Math.round(v.height * dpr)
    if (canvas.width !== wide || canvas.height !== tall) Object.assign(canvas, { width: wide, height: tall })
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, v.width, v.height)

    const { left, right, line, radius, total, jobs } = v
    const phone = v.size === "phone"
    const tablet = v.size === "tablet"
    const desktop = v.size === "desktop"
    const hits: Hit[] = []
    let moving = false

    // Dark print on a pale drum, light print on a dark one. White highlights are much softer on a dark drum.
    const { ink, muted, drum } = v.colours
    const dark = brightness(drum) < 0.45
    const print = dark === brightness(ink) > 0.55 ? ink : dark ? ([241, 241, 236] as Colour) : ([15, 15, 15] as Colour)
    const quiet = dark === brightness(muted) > (dark ? 0.3 : 0.4) ? muted : dark ? ([140, 140, 133] as Colour) : ([111, 111, 105] as Colour)
    const faint = mix(drum, print, dark ? 0.3 : 0.37)
    const shine = dark ? 0.22 : 1
    const shadow = (alpha: number) => rgba(black, alpha * (dark ? 3.2 : 1))

    const ease = (key: string, want: number, rate: number) => {
      const was = current[key] ?? want
      const next = v.calm || Math.abs(want - was) < 0.004 ? want : was + (want - was) * rate
      if (next !== want) moving = true
      return (current[key] = next)
    }
    const type = (size: number) => (ctx.font = `${size}px ${v.font}`)
    const snap = (n: number) => Math.round(n * dpr) / dpr
    /** Where a month is on the front of the drum: its height, and how much it faces us (1 at the lens, 0 at the edge). */
    const place = (m: number) => {
      const off = (((((m - v.shown + total / 2) % total) + total) % total) - total / 2) / total
      return { facing: Math.cos(off * Math.PI * 2), y: line - radius * Math.sin(off * Math.PI * 2) }
    }
    /** Printed on the drum, so squashed by its curve. */
    const printed = (text: string, x: number, y: number, facing: number, size: number, fill: string, align: CanvasTextAlign = "left") => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(1, Math.max(0.05, facing))
      type(size)
      ctx.textAlign = align
      ctx.textBaseline = "middle"
      ctx.fillStyle = fill
      ctx.fillText(text, 0, 0)
      ctx.restore()
    }
    /** Beside the drum, on the paper. It keeps its shape, and turns to full ink while it is pointed at. */
    const label = (text: string, y: number, size: number, base: Colour, alpha: number, key?: string, to?: Target) => {
      const x = right + 18
      const want = key && v.hover === key && alpha > 0.3 ? 1 : 0
      const on = key ? ease(`hover ${key}`, want, want ? 0.16 : 0.1) : 0
      type(size)
      ctx.textAlign = "left"
      ctx.textBaseline = "alphabetic"
      ctx.fillStyle = rgba(mix(base, ink, on), alpha + (1 - alpha) * on)
      ctx.fillText(text, snap(x), snap(y + size * 0.36))
      if (key && to && alpha > 0.3) hits.push({ key, to, x: x - 4, y: y - size * 0.75, w: ctx.measureText(text).width + 8, h: size * 1.5 })
    }

    // The porcelain. Every row is shaded by its angle to the light.
    const top = Math.max(0, line - radius)
    const high = Math.min(v.height, line + radius) - top
    const down = (from: number, to: number, stops: number, shade: (at: number, angle: number) => string) => {
      const fill = ctx.createLinearGradient(0, from, 0, to)
      for (let k = 0; k <= stops; k++) fill.addColorStop(k / stops, shade(k / stops, Math.asin(clamp(1 - (k / stops) * 2, -1, 1))))
      return fill
    }
    const tone = (by: number) => `rgb(${drum.map((c) => Math.min(255, c * by)).join(", ")})`
    const contact = ctx.createLinearGradient(right, 0, right + 18, 0)
    contact.addColorStop(0, shadow(0.09))
    contact.addColorStop(0.35, shadow(0.035))
    contact.addColorStop(1, shadow(0))
    ctx.fillStyle = contact
    ctx.fillRect(right, top, 18, high)
    ctx.fillStyle = down(line - radius, line + radius, 40, (_, angle) => {
      const facing = Math.cos(angle) ** 1.1
      const lit = Math.max(0, Math.cos(angle - 0.42))
      return tone(dark ? 0.66 + 0.34 * facing + 0.05 * lit ** 10 : 0.77 + 0.23 * facing + 0.02 * lit ** 20)
    })
    ctx.fillRect(left, top, right - left, high)
    // Where the light catches it: this stays put while the drum turns under it.
    const sheenAt = line - radius * Math.sin(0.62)
    ctx.fillStyle = down(sheenAt - 35, sheenAt + 35, 2, (at) => white(at === 0.5 ? (dark ? 0.035 : 0.5) : 0))
    ctx.fillRect(left, sheenAt - 35, right - left, 70)
    // A fine steel ring at each end.
    const ring = phone ? 2 : 4
    ctx.fillStyle = down(line - radius, line + radius, 20, (_, angle) => {
      const glint = Math.max(0, Math.cos(angle - 0.5)) ** 18
      const steel = dark ? 58 + 34 * Math.cos(angle) + 40 * glint : 150 + 70 * Math.cos(angle) + 60 * glint
      return `rgb(${steel - 4}, ${steel}, ${steel + 3})`
    })
    ctx.fillRect(left, top, ring, high)
    ctx.fillRect(right - ring, top, ring, high)
    ctx.fillStyle = white(dark ? 0.075 : 0.75)
    ctx.fillRect(left, top, 1, high)
    ctx.fillRect(right - ring, top, 1, high)
    ctx.fillStyle = shadow(0.12)
    ctx.fillRect(left + ring - 1, top, 1, high)
    ctx.fillRect(right - 1, top, 1, high)

    // The plate for the next job, pressed into the drum. Its top edge is in shadow and its lower edge catches the light.
    const seen: number[] = []
    for (let m = v.plate + 0.6; m <= v.plate + v.plateLength - 0.6; m += 0.5) {
      const at = place(m)
      if (at.facing > 0.02) seen.push(at.y)
    }
    if (seen.length > 1) {
      const y0 = Math.min(...seen)
      const y1 = Math.max(...seen)
      const x = left + (phone ? ring + 2 : 14)
      const w = right - (phone ? ring + 2 : 18) - x
      const upper = place(v.plate + v.plateLength - 0.6).facing
      const lower = place(v.plate + 0.6).facing
      ctx.beginPath()
      ctx.roundRect(x, y0, w, y1 - y0, phone ? 3 : 4)
      ctx.fillStyle = rgba(black, dark ? 0.042 : 0.03)
      ctx.fill()
      if (upper > 0.02) {
        ctx.fillStyle = rgba(black, upper * (dark ? 0.156 : 0.13))
        ctx.fillRect(x + 3, snap(y0), w - 6, 1)
      }
      if (lower > 0.02) {
        ctx.fillStyle = white(0.95 * lower * shine)
        ctx.fillRect(x + 3, snap(y1) - 1, w - 6, 1)
      }
    }

    // At the top of the page every job is drawn in full. After that, only the one being read.
    const strength = jobs.map((job, i) => ease(`strength ${job.id}`, v.reading === null || v.reading === i ? 1 : 0, 0.12))
    const read = jobs.map((job, i) => ease(`read ${job.id}`, v.reading === i ? 1 : 0, 0.12))

    // A mark for every quarter, and a longer one with the number for every year.
    for (let m = v.first; m < v.plate; m += 3) {
      const { facing, y } = place(m)
      if (facing <= 0.04) continue
      const year = m % 12 === 0
      const job = jobs.findLastIndex((j) => m >= j.from && m < j.to + 1)
      const length = phone ? (year ? Math.min(16, right - left - 10) : 7) : tablet ? (year ? 40 : 18) : year ? 58 : 26
      const x = right - (phone ? 5 : tablet ? 12 : 14) - length
      const alpha = facing ** 0.8
      const at = snap(y) + 0.5 / dpr
      ctx.fillStyle = white(0.5 * alpha * shine)
      ctx.fillRect(x, at + 0.5, length, 1)
      ctx.fillStyle = job < 0 ? rgba(faint, alpha * 0.8) : rgba(mix(faint, print, strength[job]), alpha)
      ctx.fillRect(x, at - 0.5, length, 1)
      if (!year) continue
      if (phone) {
        const full = String(m / 12)
        printed(right - left > 50 ? full : `’${full.slice(2)}`, left + 7, y, facing, 9.5, rgba(quiet, alpha))
      } else {
        const numberAt = tablet ? x - 8 : right - 80
        printed(String(m / 12), numberAt, y + 1, facing, 13, white(0.7 * alpha * shine), "right")
        printed(String(m / 12), numberAt, y, facing, 13, rgba(quiet, alpha), "right")
      }
    }

    // A bead of the same porcelain for each piece of work. Its name shows while its job is being read.
    jobs.forEach((job, i) => {
      let highest = Infinity
      for (const piece of job.work) {
        const { facing, y } = place(piece.month)
        if (facing <= 0.08) continue
        const alpha = facing ** 0.8
        const solid = alpha * (0.5 + 0.5 * strength[i])
        const r = phone ? 2.8 : 3.9
        ctx.save()
        ctx.translate(right - (phone ? 5 : 9), y)
        ctx.scale(1, facing)
        ctx.shadowColor = shadow(0.32 * solid)
        ctx.shadowBlur = 1.8 * dpr
        ctx.shadowOffsetY = 1.2 * dpr
        const glaze = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 0, 0, 0, r * 1.1)
        const shaded = (a: number, b: number, c: number) => rgba([drum[0] * a, drum[1] * b, drum[2] * c].map(Math.round) as Colour, solid)
        glaze.addColorStop(0, white(solid * shine))
        glaze.addColorStop(0.55, shaded(0.945, 0.945, 0.93))
        glaze.addColorStop(1, shaded(0.73, 0.74, 0.727))
        ctx.fillStyle = glaze
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowColor = "transparent"
        ctx.fillStyle = white(solid * shine)
        ctx.beginPath()
        ctx.arc(-r * 0.35, -r * 0.4, r * 0.32, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        highest = Math.min(highest, y)
        if (desktop && read[i] > 0.01) label(piece.title, y, 12.5, ink, alpha * read[i], `${job.id} ${piece.title}`, piece.href ? { href: piece.href } : { month: piece.month + 0.5 })
      }
      if (!desktop || v.rest) return
      const { facing, y } = place(job.to + 1)
      // The name sits above its newest piece of work, never on top of it.
      if (facing > 0.1) label(job.name, read[i] > 0.01 ? Math.min(y, highest - 18) : y, 13.5, mix(muted, ink, read[i]), facing ** 0.8, job.id, { month: job.to + 0.45 })
    })
    if (desktop && !v.rest) {
      const { facing, y } = place(v.plate + v.plateLength / 2)
      if (facing > 0.1) {
        label(v.next.title, y, 15, ink, facing ** 0.8, "next", { next: true })
        label(v.next.note, y + 18, 12.5, muted, facing ** 0.8)
      }
    }

    // The lens. Under it the drum shows every month, magnified, and the date is read through the glass.
    const at = wrap(v, v.shown)
    const date = v.rest?.reading ?? (Math.abs(at - v.now) < 0.5 ? "Now" : at > v.last + 0.5 ? v.next.reading : monthName(at))
    const x = left + (phone ? -8 : tablet ? 8 : 16)
    const w = right - left - (phone ? -16 : tablet ? 16 : 28)
    const h = phone ? 30 : 38
    const y = line - h / 2
    const pill = (inset: number) => {
      ctx.beginPath()
      ctx.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, h / 2 - inset)
    }
    ctx.save()
    ctx.shadowColor = shadow(0.14)
    ctx.shadowBlur = 9 * dpr
    ctx.shadowOffsetY = 3 * dpr
    pill(0)
    ctx.fillStyle = tone(0.997)
    ctx.fill()
    ctx.restore()
    ctx.save()
    pill(0)
    ctx.clip()
    const dateSize = tablet ? 14 : 16
    const dateIn = tablet ? 12 : 16
    const edge = tablet ? 12 : 18
    type(dateSize)
    const room = phone ? 0 : Math.max(tablet ? 0 : 8, w - edge - dateIn - ctx.measureText(date).width - 10)
    for (let m = Math.floor(v.shown) - 4; room && m <= Math.ceil(v.shown) + 4; m++) {
      const month = wrap(v, m)
      const my = line + (place(m).y - line) * 1.8
      if (month > v.last || my < y - 2 || my > y + h + 2) continue
      const length = Math.min(room, month % 12 === 0 ? 30 : month % 3 === 0 ? 20 : 10)
      const mx = x + w - edge - length
      ctx.fillStyle = white(0.8 * shine)
      ctx.fillRect(mx, snap(my) + 1, length, 1)
      ctx.fillStyle = rgba(jobAt(v, m) === null ? faint : print, 1)
      ctx.fillRect(mx, snap(my), length, month % 3 === 0 ? 1.5 : 1)
    }
    if (phone) {
      let size = 11.5
      while (size > 7.5 && (type(size), ctx.measureText(date).width > w - 22)) size -= 0.5
      printed(date, x + w / 2, line + 0.5, 1, size, rgba(print, 1), "center")
    } else printed(date, x + dateIn, line + 0.5, 1, dateSize, rgba(print, 1))
    const glass = ctx.createLinearGradient(0, y, 0, y + h)
    glass.addColorStop(0, white(dark ? 0.06 : 0.8))
    glass.addColorStop(0.28, white(0))
    glass.addColorStop(0.78, rgba(black, 0))
    glass.addColorStop(1, shadow(0.09))
    ctx.fillStyle = glass
    ctx.fillRect(x, y, w, h)
    ctx.restore()
    ctx.lineWidth = 1
    pill(0.5)
    ctx.strokeStyle = white(dark ? 0.07 : 0.95)
    ctx.stroke()
    pill(-0.5)
    ctx.strokeStyle = shadow(0.09)
    ctx.stroke()
    if (!phone && !dark) {
      ctx.fillStyle = white(0.95)
      ctx.beginPath()
      ctx.ellipse(x + 26, y + 6.5, 11, 1.7, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    return { hits, moving }
  }
}
