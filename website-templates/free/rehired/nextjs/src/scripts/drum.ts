// The drum turns as the page is read: the next job at the top, back through each job, and on round
// to the next one again. Everything printed beside it can be clicked.
import type { Career } from "../lib/career"
import { companyName } from "./company"
import { drawing, jobAt, monthName, wrap, type Hit, type Span, type Target, type View } from "./drum-drawing"
import { drawLight } from "./light"
import { loop } from "./loop"
import { slide } from "./slide"
import { after, calm, clamp, colour, note, one } from "./tools"

const lensAt = 0.46 // how far down the screen the lens sits
const monthOf = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5)) - 1
const longest = 24 // a jump of more than this many months is followed more slowly

export function drum(signal: AbortSignal) {
  const root = one(".drum")
  const canvas = root?.querySelector("canvas")
  const light = one(".light")
  const page = one(".page")
  const column = one(".top")
  if (!root || !canvas || !light || !page || !column) return
  const { jobs: list, next, rest, loop: loops } = JSON.parse(root.dataset.career!) as Career

  const today = new Date()
  const thisMonth = today.getFullYear() * 12 + today.getMonth()
  const jobs: Span[] = list
    .map(({ id, name, start, end, work }) => ({
      id, name, from: monthOf(start), to: end ? monthOf(end) : thisMonth,
      work: rest ? [] : work.map((w) => ({ title: w.title, month: monthOf(w.month), href: w.href })),
      el: one(`[data-job="${id}"]`, page) ?? undefined,
    }))
    .sort((a, b) => b.from - a.from)
  if (!jobs.length) return
  const first = Math.floor(Math.min(...jobs.map((job) => job.from)) / 12) * 12
  const last = Math.max(...jobs.map((job) => job.to))
  const plate = last + 1
  const middle = plate + next.months / 2
  // On a page about one piece of work the drum shows that piece alone, and stays on its month.
  const still = rest && (rest.month ? monthOf(rest.month) + 0.5 : middle)
  if (rest?.month && rest.title) jobs.find((job) => Math.floor(still!) >= job.from && Math.floor(still!) <= job.to)?.work.push({ title: rest.title, month: monthOf(rest.month) })

  const name = companyName()
  const v: View = {
    width: 0, height: 0, size: "desktop", left: 0, right: 0, line: 0, radius: 0,
    jobs, first, last, plate, plateLength: next.months, total: plate + next.months - first,
    now: Math.min(last + 0.97, thisMonth + (today.getDate() - 1) / 31),
    next: { title: name || next.title, note: next.note, reading: monthName(monthOf(next.from)) },
    rest, colours: { ink: [0, 0, 0], muted: [0, 0, 0], drum: [0, 0, 0] }, font: getComputedStyle(root).fontFamily,
    shown: middle, reading: null, hover: null, calm: calm(),
  }
  const paint = drawing(canvas)
  const ring = loops && !rest ? loop(page, signal) : null
  let target = middle
  let frame = 0
  let spinning = false
  let showing = false // a cover is in the light
  let hits: Hit[] = []
  let before = middle
  let glow = 0
  let appear = 0

  // ---------- sizes and colours ----------
  const measure = () => {
    const w = root.offsetWidth
    const size = w < 120 ? "phone" : w < 400 ? "tablet" : "desktop"
    const line = Math.round(root.offsetHeight * lensAt) + 0.5
    Object.assign(v, {
      width: w, height: root.offsetHeight, size, line, radius: root.offsetHeight * 0.56, calm: calm(),
      left: { phone: 10, tablet: 16, desktop: 32 }[size],
      right: { phone: w - 10, tablet: w - 8, desktop: 200 }[size],
      colours: { ink: colour("ink"), muted: colour("muted"), drum: colour("drum") },
    })
    const { left, right } = column.getBoundingClientRect()
    const lens = { phone: v.right - 14, tablet: v.right - 20, desktop: v.right - 24 }[size]
    drawLight({ from: lens, textAt: left, to: right, y: line, size })
  }

  // ---------- drawing ----------
  const draw = () => {
    const speed = Math.abs(v.shown - before)
    before = v.shown
    const done = paint(v)
    hits = done.hits
    // The light brightens a little while the drum turns.
    const ease = (was: number, want: number, rate: number) => (v.calm || Math.abs(want - was) < 0.004 ? want : was + (want - was) * rate)
    const wantGlow = v.calm ? 0 : Math.min(1, speed / 0.12)
    const wantLight = root.hasAttribute("data-ready") ? 1 : 0
    glow = ease(glow, wantGlow, speed > 0.002 ? 0.12 : 0.05)
    appear = ease(appear, wantLight, 0.05)
    light.style.opacity = String((showing ? 1 : 0.85 + 0.15 * glow) * appear)
    return done.moving || glow !== wantGlow || appear !== wantLight
  }
  const step = () => {
    frame = 0
    if (!spinning) {
      const off = target - v.shown
      v.shown = Math.abs(off) < 0.01 ? target : v.shown + off * (Math.abs(off) > longest ? 0.085 : 0.14)
    }
    settle()
    const moving = draw()
    if (moving || spinning || v.shown !== target) run()
  }
  const run = () => {
    frame ||= requestAnimationFrame(step)
  }

  // ---------- what is being read ----------
  /** How far down the page the lens is, from the top of the page it is on. */
  const reach = () => {
    const top = page.getBoundingClientRect().top
    const span = ring?.height || page.offsetHeight
    return { top, span, at: ring?.height ? (((v.line - top) % span) + span) % span : v.line - top }
  }
  const settle = () => {
    const { top, at } = reach()
    const hero = !rest && at < (jobs[0].el?.getBoundingClientRect().top ?? 0) - top
    const month = wrap(v, v.shown)
    v.reading = hero || month > last + 0.5 ? null : jobAt(v, month)
  }
  const readingMonth = () => {
    if (still !== undefined) return still
    const { top, span, at } = reach()
    const parts = jobs.filter((job) => job.el).map((job) => {
      const box = job.el!.getBoundingClientRect()
      return { start: box.top - top, end: box.bottom - top, newest: job.to + 0.9, oldest: job.from }
    })
    if (!parts.length) return middle
    const between = (from: number, to: number, a: number, b: number) => a + (b - a) * clamp((at - from) / Math.max(1, to - from), 0, 1)
    const opening = Math.min(v.line, parts[0].start - 1)
    if (at < parts[0].start) return between(opening, parts[0].start, middle, parts[0].newest)
    for (const [i, part] of parts.entries()) {
      if (at < part.end) return between(part.start, part.end, part.newest, part.oldest)
      const older = parts[i + 1]
      if (older && at < older.start) return between(part.end, older.start, part.oldest, older.newest)
    }
    const { end, oldest } = parts[parts.length - 1]
    if (!ring?.height) {
      // No copies yet, or never: reach the next job by the bottom of the page.
      const bottom = document.documentElement.scrollHeight - innerHeight
      const crossed = scrollY + end - at
      return oldest + (middle - v.total - oldest) * (bottom > crossed ? clamp((scrollY - crossed) / (bottom - crossed), 0, 1) : 1)
    }
    const contact = Math.max(end, (one("#contact", page)?.getBoundingClientRect().top ?? top + end) - top)
    return at < contact ? between(end, contact, oldest, first - 0.5) : between(contact, span, first - 0.5, middle - v.total)
  }
  const update = () => {
    ring?.turn()
    const month = readingMonth()
    // Always the short way round.
    target = spinning ? month : month + v.total * Math.round((v.shown - month) / v.total)
    if (v.calm || rest) v.shown = target
    run()
  }

  /** One full turn that lands on the next job, for a link that names the company. */
  const spin = () => {
    const began = performance.now()
    spinning = true
    const turn = () => {
      const t = Math.min(1, (performance.now() - began) / 1800)
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
      v.shown = target - v.total * (1 - eased)
      spinning = t < 1
      run()
      if (spinning && !signal.aborted) requestAnimationFrame(turn)
    }
    requestAnimationFrame(turn)
  }

  // ---------- pointing and clicking ----------
  const hitAt = (e: MouseEvent): { key?: string; to: Target } | null => {
    if (rest) return null
    const { clientX: x, clientY: y } = e
    const label = hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)
    if (label) return label
    if (x < v.left || x > v.right || Math.abs(y - v.line) > v.radius * 0.97) return null
    const month = wrap(v, v.shown + (Math.asin(clamp((v.line - y) / v.radius, -1, 1)) / (Math.PI * 2)) * v.total)
    return { to: month > last + 0.5 ? { next: true } : { month: Math.floor(month) + 0.5 } }
  }
  /** Scrolls until the lens is on a month, by the shortest way round. */
  const go = (to: Target) => {
    if ("href" in to) return location.assign(to.href)
    let y: number
    if ("next" in to) y = (one("#contact", page)?.getBoundingClientRect().top ?? 0) + 24
    else {
      const near = jobs.filter((job) => job.el).map((job) => ({ job, off: Math.max(job.from - to.month, to.month - job.to - 1, 0) })).sort((a, b) => a.off - b.off)[0]
      if (!near) return
      const box = near.job.el!.getBoundingClientRect()
      const newest = near.job.to + 0.9
      y = box.top + clamp((newest - to.month) / (newest - near.job.from), 0, 1) * box.height
    }
    let by = y - v.line + 1
    if (ring?.height) by -= ring.height * Math.round(by / ring.height)
    scrollBy({ top: by, behavior: v.calm ? "auto" : "smooth" })
  }
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return
    const hit = hitAt(e)
    root.style.cursor = hit ? "pointer" : ""
    v.hover = hit?.key ?? null
    run()
  }, { signal })
  root.addEventListener("pointerleave", () => {
    v.hover = null
    run()
  }, { signal })
  root.addEventListener("click", (e) => {
    const hit = hitAt(e)
    if (hit) go(hit.to)
  }, { signal })

  // ---------- starting ----------
  slide(signal, () => ({ drum: v.right, words: column.getBoundingClientRect().left, y: v.line }), (on) => {
    showing = on
    run()
  })
  const refit = () => {
    measure()
    update()
  }
  addEventListener("scroll", update, { signal, passive: true })
  addEventListener("resize", refit, { signal })
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", refit, { signal })
  // So you can change the theme while the page is open.
  const theme = new MutationObserver(refit)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
  after(signal, () => {
    theme.disconnect()
    cancelAnimationFrame(frame)
    root.removeAttribute("data-ready")
  })

  // Nothing is shown until it is right: wait for the typeface, place the drum, then fade it in once.
  // Between the pages of the site it is simply there.
  document.fonts.load(`16px ${v.font}`).catch(() => {}).then(() => {
    if (signal.aborted) return
    const seen = note.get("seen")
    note.set("seen", "yes")
    measure()
    v.shown = target = before = readingMonth()
    settle()
    root.dataset.ready = seen ? "now" : ""
    if (seen) appear = 1
    draw()
    run()
    if (name && !rest && !v.calm && note.get("turned") !== name) {
      note.set("turned", name)
      setTimeout(spin, 250)
    }
  })
}
