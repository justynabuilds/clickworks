// The copies: each one slides out into the tray, and taking one out (drag it off the tray, click it,
// or press Enter on it) copies the value. In the tray only the top copy comes out.

import { PH, PW } from "./layout"
import type { Sfx } from "./sound"
import { bleed, pose, rng } from "./textures"

type Page = { el: HTMLDivElement; x: number; y: number; r: number; out: boolean }
type PageDrag = { sx: number; sy: number; hx: number; hy: number; x0: number; y0: number; lx: number; vx: number; tilt: number; k: number; moved: boolean }

export type CopiesContext = {
  /** The machine element the copies live in; they slide out under the overhang. */
  machine: HTMLElement
  overhang: HTMLElement
  draw: (n: number, lidOpen: boolean) => HTMLCanvasElement
  value: string
  keepCopies: boolean
  sfx: Sfx
  wake: () => unknown
  later: (f: () => void, ms: number) => ReturnType<typeof setTimeout>
  on: <E extends Event>(el: EventTarget, ev: string, fn: (e: E) => void) => void
  reduced: () => boolean
  deskScale: () => number
  /** Puts the value on the clipboard and tells everyone. */
  copy: () => void
  /** Called once a new copy has landed in the tray. */
  landed: () => void
}

// The tray in page coordinates. A page sits at left 70, top 236 inside the machine.
const TRAY = { l: 38 - 70, r: 382 - 70, t: 226 - 236, b: 394 - 236 }

export function createCopies(ctx: CopiesContext) {
  const pages: Page[] = []
  let made = 0
  const pageT = (p: Page, extra = "") => `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg) ${extra}`
  const inTray = (p: Page) => {
    const cx = p.x + PW / 2
    const cy = p.y + PH / 2
    return cx > TRAY.l && cx < TRAY.r && cy > TRAY.t && cy < TRAY.b + 20
  }

  /** Print a copy into the tray. `lidOpen` decides the toner border; `animate` slides it out of the machine. */
  function eject(lidOpen: boolean, animate: boolean) {
    made++
    const n = made
    const el = document.createElement("div")
    el.className = "cp-page"
    const canvas = bleed(ctx.draw(n, lidOpen), PW, PH)
    canvas.setAttribute("aria-hidden", "true")
    el.appendChild(canvas)
    el.setAttribute("role", "button")
    el.tabIndex = 0
    el.setAttribute("aria-label", `Copy ${ctx.value} to the clipboard`)
    const inTrayCount = pages.filter((p) => !p.out).length
    const rand = rng(n * 91)
    const rot = (rand() - 0.5) * 4
    const dx = (rand() - 0.5) * 12
    const dy = Math.min(inTrayCount, 4) * 2.4
    const p: Page = { el, x: dx, y: dy, r: rot, out: false }
    pages.push(p)
    ctx.machine.insertBefore(el, ctx.overhang)
    bind(p)
    el.style.transform = pageT(p)
    const slideMs = animate && !ctx.reduced() ? 820 : 0
    if (slideMs) {
      ctx.sfx.feed()
      el.animate(
        [
          { transform: "translate(0px, -112px) rotate(0deg)" },
          { transform: `translate(${dx * 0.7}px, ${dy + 5}px) rotate(${rot * 0.5}deg)`, offset: 0.64, easing: "cubic-bezier(.25,.6,.3,1)" },
          { transform: pageT(p) },
        ],
        { duration: slideMs, easing: "cubic-bezier(.25,.7,.3,1)" }
      )
    }
    ctx.later(ctx.landed, slideMs)
  }

  /** With copies="clear", a copy that has done its job slides away. */
  function retire(p: Page) {
    if (ctx.keepCopies) return
    ctx.later(() => {
      p.el.animate([{ transform: pageT(p), opacity: 1 }, { transform: pageT(p, "translateY(24px)"), opacity: 0 }], { duration: ctx.reduced() ? 1 : 300, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" })
      ctx.later(() => {
        p.el.remove()
        pages.splice(pages.indexOf(p), 1)
      }, ctx.reduced() ? 10 : 320)
    }, 1600)
  }

  function bind(p: Page) {
    const el = p.el
    let drag: PageDrag | null = null
    ctx.on(el, "pointerdown", (e: PointerEvent) => {
      if (!p.out && pages.filter((x) => !x.out).slice(-1)[0] !== p) return // In the tray only the top copy comes out.
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      ctx.wake()
      drag = { sx: e.clientX, sy: e.clientY, hx: p.x, hy: p.y, x0: p.x, y0: p.y, lx: e.clientX, vx: 0, tilt: 0, k: ctx.deskScale(), moved: false }
    })
    ctx.on(el, "pointermove", (e: PointerEvent) => {
      if (!drag) return
      const dx = (e.clientX - drag.sx) / drag.k
      const dy = (e.clientY - drag.sy) / drag.k
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true
        el.classList.add("cp-held")
        // Taken wherever it is, also while it still slides, and lifted from there.
        const now = pose(el)
        el.getAnimations().forEach((a) => a.cancel())
        drag.x0 = now.x - dx
        drag.y0 = now.y - dy
        if (!ctx.reduced()) el.animate([{ transform: `rotate(${now.r - p.r}deg) scale(${1 / 1.035})` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.23,1,.32,1)", composite: "add" })
        ctx.sfx.paper()
      }
      if (!drag.moved) return
      // The sheet tilts with the speed of the drag, like paper held at one corner.
      drag.vx = drag.vx * 0.7 + (e.clientX - drag.lx) * 0.3
      drag.lx = e.clientX
      drag.tilt += (Math.max(-7, Math.min(7, drag.vx * 0.5)) - drag.tilt) * 0.3
      p.x = drag.x0 + dx
      p.y = drag.y0 + dy
      el.style.transform = pageT(p, `rotate(${drag.tilt}deg) scale(1.035)`)
    })
    const up = (e: PointerEvent) => {
      if (!drag) return
      const done = drag
      drag = null
      el.classList.remove("cp-held")
      if (!done.moved) {
        // A click copies without moving the sheet; a touch the browser took back does nothing.
        if (e.type !== "pointerup") return
        ctx.copy()
        if (!ctx.reduced()) el.animate([{ transform: "none" }, { transform: "translateY(-2px) scale(1.012)" }, { transform: "none" }], { duration: 260, easing: "ease-out", composite: "add" })
        return
      }
      ctx.sfx.settle()
      const from = el.style.transform
      if (e.type === "pointerup" && !p.out && !inTray(p)) {
        // Pulled out of the tray, it stays on the desk and the value is copied.
        p.out = true
        el.classList.add("cp-out")
        p.r += done.tilt * 0.4
        ctx.copy()
        retire(p)
      } else if (!p.out) {
        // Dropped back inside the tray, it slides home.
        p.x = done.hx
        p.y = done.hy
      }
      el.style.transform = pageT(p)
      el.animate([{ transform: from }, { transform: pageT(p) }], { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" })
    }
    ctx.on(el, "pointerup", up)
    ctx.on(el, "pointercancel", up)
    ctx.on(el, "keydown", (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        ctx.copy()
      }
    })
  }

  return { eject }
}
