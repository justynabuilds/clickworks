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
  let onScreen = true

  function show(text: string, options: { blink?: boolean } = {}) {
    const cols = matrixColumns(text)
    msg = { cols, scroll: cols.length > MX.cols, t0: performance.now(), blink: !!options.blink && !opts.reduced() }
    if (!raf) raf = requestAnimationFrame(draw)
  }

  function draw(now: number) {
    const ctx = matrix.getContext("2d")!
    ctx.setTransform(TS, 0, 0, TS, 0, 0)
    ctx.clearRect(0, 0, MX.w, MX.h)
    const oy = (MX.h - MX.rows * MX.pitch) / 2 + 0.3
    const ox = (MX.w - MX.cols * MX.pitch) / 2 + 0.3
    const dot = MX.pitch - 0.55
    const cols = msg.cols
    let start = 0
    if (msg.scroll) start = (Math.floor((now - msg.t0) / 70) % (cols.length + 14)) - 4
    else start = -Math.floor((MX.cols - cols.length) / 2)
    const lit = !msg.blink || Math.floor((now - msg.t0) / 420) % 2 === 0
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
    // A scrolling or blinking message keeps the loop alive. A static one stops it.
    raf = onScreen && ((msg.scroll && !opts.reduced()) || msg.blink) ? requestAnimationFrame(draw) : 0
  }

  /** Pause the marquee while `el` is off screen or the tab is hidden. Returns a cleanup. */
  function watch(el: Element) {
    let inView = true
    const wake = () => {
      onScreen = inView && !document.hidden
      if (onScreen && !raf) raf = requestAnimationFrame(draw)
    }
    const io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true
      wake()
    })
    io.observe(el)
    document.addEventListener("visibilitychange", wake)
    return () => {
      io.disconnect()
      document.removeEventListener("visibilitychange", wake)
    }
  }

  const stop = () => cancelAnimationFrame(raf)

  return { show, watch, stop }
}
