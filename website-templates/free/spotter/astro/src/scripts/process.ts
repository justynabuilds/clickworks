// Plays the steps as one row of sound bars. A phone rings, two people talk, then it goes quiet.
// It plays while on screen, and can be paused, dragged through, or stepped with the arrow keys.
import { after, all, calm, clamp, one } from "./tools"

type Sound = "ring" | "talk" | "quiet"
interface Chapter { from: number; to: number; sound: Sound }
interface Line { el: HTMLElement; chapter: number; visitor: boolean; from: number; to: number; time: number }

const GAP = 0.012

export function process(signal: AbortSignal) {
  const root = one(".player")
  const bars = one<HTMLCanvasElement>(".player__bars")
  const toggle = one<HTMLButtonElement>(".player__toggle")
  const ctx = bars?.getContext("2d")
  if (!root || !bars || !toggle || !ctx) return
  const points = all<HTMLButtonElement>(".player__point", root)

  // Each step gets its share of the row. Inside it, a line's share follows its length,
  // and it stays on screen long enough to read.
  const shares = points.map((el) => Number(el.dataset.share))
  const whole = shares.reduce((a, b) => a + b, 0)
  const chapters: Chapter[] = []
  const lines: Line[] = []
  points.forEach((el, chapter) => {
    const before = shares.slice(0, chapter).reduce((a, b) => a + b, 0)
    const from = before / whole + (chapter ? GAP / 2 : 0)
    const to = (before + shares[chapter]) / whole - (chapter < points.length - 1 ? GAP / 2 : 0)
    const sound = el.dataset.sound as Sound
    chapters.push({ from, to, sound })
    const own = all(`.player__line[data-step="${chapter}"]`, root).map((el) => {
      const visitor = el.classList.contains("soft")
      const letters = el.querySelector("p")!.textContent!.trim().length
      return { el, visitor, letters, weight: visitor && sound === "talk" ? 24 : 6.7 + letters * 0.11 }
    })
    const weight = own.reduce((sum, line) => sum + line.weight, 0)
    let at = from
    for (const line of own) {
      const end = at + ((to - from) * line.weight) / weight
      lines.push({ el: line.el, chapter, visitor: line.visitor, from: at, to: end, time: clamp(2000 + line.letters * 38, 2800, 6000) })
      at = end
    }
  })
  const total = lines.reduce((sum, line) => sum + line.time, 0)

  let at = 0
  let time = 0
  let last = 0
  let frame = 0
  let playing = false
  let ended = false
  let paused = false
  let visible = false
  let hover: number | null = null
  let shown = -1
  let width = 0
  let height = 0
  let count = 1
  let shape: { x: number; i: number; tall: number; soft: boolean }[] = []

  const lineAt = (x: number) => lines.find((line) => x < line.to) ?? lines[lines.length - 1]
  const placeOf = (ms: number) => {
    let left = ms
    for (const line of lines) {
      if (left <= line.time) return line.from + (line.to - line.from) * (left / line.time)
      left -= line.time
    }
    return 1
  }
  const timeOf = (x: number) => {
    let sum = 0
    for (const line of lines) {
      if (x <= line.to) return sum + line.time * Math.max(0, (x - line.from) / (line.to - line.from))
      sum += line.time
    }
    return total
  }

  const draw = (now: number) => {
    if (!width) return
    ctx.clearRect(0, 0, width, height)
    const step = width / count
    const thick = Math.min(2.5, step * 0.42)
    for (const bar of shape) {
      // The bars around the playhead breathe a little.
      const near = Math.abs(bar.x - at) * count
      const f = 1 - near / 14
      const breath = playing && !calm() && near < 14 ? 1 + f * f * (3 - 2 * f) * (0.28 * Math.sin(now * 0.011 + bar.i * 1.7) + 0.16 * Math.sin(now * 0.023 + bar.i * 0.6)) : 1
      const tall = Math.max(thick, bar.tall * breath * (height - 6))
      ctx.globalAlpha = bar.x <= at ? (bar.soft ? 0.62 : 1) : hover !== null && bar.x <= hover ? 0.44 : 0.26
      ctx.beginPath()
      ctx.roundRect((bar.i + 0.5) * step - thick / 2, (height - tall) / 2, thick, tall, thick / 2)
      ctx.fill()
    }
  }

  const measure = () => {
    width = bars.clientWidth
    height = bars.clientHeight
    if (!width) return
    const scale = Math.min(devicePixelRatio || 1, 3)
    bars.width = Math.round(width * scale)
    bars.height = Math.round(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.fillStyle = getComputedStyle(bars).color
    count = Math.max(30, Math.floor(width / (width < 520 ? 5 : 6)))
    // Seeded, so the row never changes between visits.
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    shape = []
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) / count
      const grain = 0.35 + 0.65 * random()
      const chapter = chapters.find((c) => x >= c.from && x <= c.to)
      if (!chapter) continue
      const along = (x - chapter.from) / (chapter.to - chapter.from)
      const syllable = 0.5 + 0.5 * Math.sin(x * 190 + Math.sin(x * 47) * 3)
      const phrase = 0.55 + 0.45 * Math.sin(x * 61 + 1.3)
      if (chapter.sound === "quiet") shape.push({ x, i, tall: 0.05, soft: true })
      else if (chapter.sound === "ring") shape.push({ x, i, tall: 0.1 + 0.34 * Math.max(0, Math.sin(along * Math.PI * 6)) ** 2, soft: false })
      else if (lineAt(x).visitor) shape.push({ x, i, tall: 0.17 + 0.2 * grain * phrase, soft: true })
      else {
        const edge = Math.min(1, Math.min(along, 1 - along) * 14)
        shape.push({ x, i, tall: Math.max(0.06, (0.14 + 0.86 * (syllable * 0.55 + grain * 0.45) ** 1.25 * (0.5 + 0.5 * phrase)) * edge), soft: false })
      }
    }
    draw(performance.now())
  }

  const sync = () => {
    const line = lineAt(at)
    bars.setAttribute("aria-valuenow", String(Math.round(at * 100)))
    if (lines.indexOf(line) === shown) return
    shown = lines.indexOf(line)
    bars.setAttribute("aria-valuetext", line.el.querySelector("p")!.textContent!.trim())
    lines.forEach((l) => l.el.classList.toggle("on", l === line))
    points.forEach((el, i) => {
      el.classList.toggle("on", i === line.chapter)
      if (i === line.chapter) el.setAttribute("aria-current", "step")
      else el.removeAttribute("aria-current")
    })
  }
  const button = () => {
    const state = ended ? "ended" : playing ? "playing" : "paused"
    toggle.dataset.state = state
    toggle.setAttribute("aria-label", { ended: "Play again", playing: "Pause", paused: "Play" }[state])
  }
  const step = (now: number) => {
    time = Math.min(total, time + Math.min(64, now - last))
    last = now
    at = placeOf(time)
    if (time === total) {
      playing = false
      ended = true
      button()
    } else frame = requestAnimationFrame(step)
    sync()
    draw(now)
  }
  const play = () => {
    if (playing) return
    if (ended) at = time = 0
    ended = false
    playing = true
    last = performance.now()
    button()
    frame = requestAnimationFrame(step)
  }
  const stop = () => {
    playing = false
    cancelAnimationFrame(frame)
    button()
    draw(performance.now())
  }
  const seek = (x: number) => {
    at = clamp(x, 0, 0.999)
    time = timeOf(at)
    ended = false
    button()
    sync()
    draw(performance.now())
  }
  const auto = () => visible && !document.hidden && !paused && !ended && !calm()

  toggle.addEventListener("click", () => {
    paused = playing
    if (playing) stop()
    else play()
  }, { signal })
  points.forEach((el, i) =>
    el.addEventListener("click", () => {
      seek(chapters[i].from + 0.0005)
      if (calm()) return
      paused = false
      play()
    }, { signal }),
  )

  const under = (e: PointerEvent) => {
    const r = bars.getBoundingClientRect()
    return (e.clientX - r.left) / r.width
  }
  bars.addEventListener("pointerdown", (e) => {
    bars.setPointerCapture(e.pointerId)
    seek(under(e))
  }, { signal })
  bars.addEventListener("pointermove", (e) => {
    if (bars.hasPointerCapture(e.pointerId)) return seek(under(e))
    if (e.pointerType !== "mouse") return
    hover = under(e)
    if (!playing) draw(performance.now())
  }, { signal })
  bars.addEventListener("pointerleave", () => {
    hover = null
    if (!playing) draw(performance.now())
  }, { signal })
  bars.addEventListener("keydown", (e) => {
    const i = lines.indexOf(lineAt(at))
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: lines.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    seek(lines[clamp(next, 0, lines.length - 1)].from + 0.0005)
  }, { signal })

  const size = new ResizeObserver(measure)
  size.observe(bars)
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (auto()) play()
    else if (playing && !visible) stop()
  }, { threshold: 0.4 })
  seen.observe(root)
  document.addEventListener("visibilitychange", () => {
    if (auto()) play()
    else if (playing) stop()
  }, { signal })
  after(signal, () => {
    size.disconnect()
    seen.disconnect()
    cancelAnimationFrame(frame)
  })
  button()
  sync()
}
