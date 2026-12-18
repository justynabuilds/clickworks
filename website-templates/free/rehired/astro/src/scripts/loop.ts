// Keep scrolling and the page comes round to the top again, like the drum. There is one copy of the
// page above and one below, and the scroll is kept inside the real one. A jump always lands on the
// same words, so it can't be seen.
import { after, all } from "./tools"

export interface Loop { page: HTMLElement; /** 0 until the copies are in. */ height: number; turn: () => void }

const copy = (page: HTMLElement) => {
  const el = page.cloneNode(true) as HTMLElement
  el.dataset.copy = ""
  el.setAttribute("aria-hidden", "true")
  for (const x of all("[id]", el)) x.removeAttribute("id")
  for (const x of all("[data-on]", el)) x.removeAttribute("data-on")
  for (const x of all("a, button", el)) x.tabIndex = -1
  return el
}

export function loop(page: HTMLElement, signal: AbortSignal): Loop {
  const state: Loop = {
    page,
    height: 0,
    turn() {
      const { height } = state
      if (!height) return
      const home = scrollY + page.getBoundingClientRect().top
      if (scrollY < home - height / 2) scrollTo(0, scrollY + height)
      else if (scrollY >= home + height / 2) scrollTo(0, scrollY - height)
    },
  }
  let copies: HTMLElement[] = []
  let timer = 0
  let own = 0
  let started = false
  const move = (y: number) => {
    own = Date.now()
    scrollTo(0, y)
  }
  const build = () => {
    copies.forEach((el) => el.remove())
    copies = [copy(page), copy(page)]
    page.before(copies[0])
    page.after(copies[1])
    state.height = copies[1].getBoundingClientRect().top - page.getBoundingClientRect().top
  }
  const refresh = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      const top = page.getBoundingClientRect().top
      build()
      const shift = page.getBoundingClientRect().top - top
      if (Math.abs(shift) > 1) move(scrollY + shift)
    }, 450)
  }
  // Copied again when the page changes size, and once the headline has filled.
  const filled = new MutationObserver(refresh)
  const size = new ResizeObserver(() => page.offsetHeight !== Math.round(state.height) && refresh())

  // The copies go in on the visitor's first move, not while the page loads: putting a page above the
  // one on screen then would count as a jump, even though nobody sees it.
  const first = ["wheel", "touchstart", "pointerdown", "keydown"]
  const begin = () => {
    if (started) return
    started = true
    first.forEach((type) => removeEventListener(type, begin))
    const y = scrollY
    build()
    move(y + state.height)
    filled.observe(page, { subtree: true, attributeFilter: ["data-fill"] })
    size.observe(page)
  }
  first.forEach((type) => addEventListener(type, begin, { signal, passive: true }))
  addEventListener("scroll", () => Date.now() - own > 150 && begin(), { signal, passive: true })

  // A visit starts at the top. Only a link to a section keeps its place.
  const settle = () => {
    if (!started && scrollY > 2) move(0)
  }
  let timers: number[] = []
  if (location.hash) begin()
  else {
    history.scrollRestoration = "manual"
    settle()
    timers = [120, 500, 1200].map((ms) => window.setTimeout(settle, ms))
    addEventListener("load", settle, { signal, once: true })
  }

  after(signal, () => {
    clearTimeout(timer)
    timers.forEach(clearTimeout)
    filled.disconnect()
    size.disconnect()
    if (!started) return
    const { height } = state
    state.height = 0
    copies.forEach((el) => el.remove())
    scrollTo(0, Math.max(0, scrollY - height))
  })
  return state
}
