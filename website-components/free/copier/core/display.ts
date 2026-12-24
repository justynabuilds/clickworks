// The orange dot-matrix display behind black glass. Long messages scroll, COPYING blinks.
// It only animates while the copier is on screen and the tab is visible.

import { css, lum, mix, WHITE, type RGB } from "./color"
import { TS } from "./layout"
import { MX, matrixColumns } from "./matrix"
import { sized } from "./textures"

type Msg = { cols: boolean[][]; scroll: boolean; t0: number; blink: boolean }

export function createDisplay(matrix: HTMLCanvasElement, opts: { accent: RGB; reduced: () => boolean }) {
  // the dots have to glow on black glass, so a deep colour is lit further
  let lit = 0.3
  // a black, grey or white accent has only its brightness to be read by, so it lights up nearly white
  const bright = Math.max(...opts.accent) - Math.min(...opts.accent) > 40 ? 0.42 : 0.82
  while (lum(mix(opts.accent, WHITE, lit)) < bright && lit < 0.9) lit += 0.05
  const accentHi = mix(opts.accent, WHITE, lit)
  matrix.width = MX.w * TS
  matrix.height = MX.h * TS
  sized(matrix, MX.w, MX.h)
  let msg: Msg = { cols: [], scroll: false, t0: 0, blink: false }
  let raf = 0
  // between steps it sleeps: a message moves 14 times a second, and a blink is slower still
  let timer: ReturnType<typeof setTimeout> | undefined
  // what the display shows now, so it's drawn only when that changes
  let drawn = ""
  let onScreen = true

  function show(text: string, options: { blink?: boolean } = {}) {
    const cols = matrixColumns(text)
    msg = { cols, scroll: cols.length > MX.cols, t0: performance.now(), blink: !!options.blink && !opts.reduced() }
    drawn = ""
    wake()
  }

  /** Draws in the next frame, whatever it was waiting for. */
  function wake() {
    clearTimeout(timer)
    if (!raf) raf = requestAnimationFrame(draw)
  }

  function draw(now: number) {
    raf = 0
    clearTimeout(timer)
    const scrolls = msg.scroll && !opts.reduced()
    // A scrolling or blinking message sets an alarm for its next step. A static one doesn't.
    if (onScreen && (scrolls || msg.blink)) {
      const since = now - msg.t0
      const due = Math.min(scrolls ? 70 - (since % 70) : Infinity, msg.blink ? 420 - (since % 420) : Infinity)
      timer = setTimeout(() => draw(performance.now()), Math.ceil(due))
    }
    const lit = !msg.blink || Math.floor((now - msg.t0) / 420) % 2 === 0
    const step = msg.scroll ? Math.floor((now - msg.t0) / 70) : 0
    if (drawn === `${step} ${lit}`) return
    drawn = `${step} ${lit}`
    const ctx = matrix.getContext("2d")!
    ctx.setTransform(TS, 0, 0, TS, 0, 0)
    ctx.clearRect(0, 0, MX.w, MX.h)
    const oy = (MX.h - MX.rows * MX.pitch) / 2 + 0.3
    const ox = (MX.w - MX.cols * MX.pitch) / 2 + 0.3
    const dot = MX.pitch - 0.55
    const cols = msg.cols
    let start = 0
    if (msg.scroll) start = (step % (cols.length + 14)) - 4
    else start = -Math.floor((MX.cols - cols.length) / 2)
    for (let x = 0; x < MX.cols; x++) {
      const col = cols[x + start]
      for (let y = 0; y < MX.rows; y++) {
        const onDot = lit && col && col[y]
        if (onDot) {
          ctx.shadowColor = css(opts.accent, 0.6)
          ctx.shadowBlur = 1.6 * TS
          ctx.fillStyle = css(accentHi)
        } else {
          ctx.shadowBlur = 0
          ctx.fillStyle = css(accentHi, 0.055)
        }
        ctx.beginPath()
        ctx.arc(ox + x * MX.pitch + dot / 2, oy + y * MX.pitch + dot / 2, dot * 0.46, 0, 7)
        ctx.fill()
      }
    }
  }

  /** Pause the marquee while `el` is off screen or the tab is hidden. Returns a cleanup. */
  function watch(el: Element) {
    let inView = true
    const seen = () => {
      onScreen = inView && !document.hidden
      if (onScreen) wake()
      else clearTimeout(timer)
    }
    const io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true
      seen()
    })
    io.observe(el)
    document.addEventListener("visibilitychange", seen)
    return () => {
      io.disconnect()
      document.removeEventListener("visibilitychange", seen)
    }
  }

  const stop = () => {
    cancelAnimationFrame(raf)
    clearTimeout(timer)
  }

  return { show, watch, stop }
}
