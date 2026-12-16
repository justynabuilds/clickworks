import { after, all, calm, one, perFrame } from "./tools"

const NEAR_TOP = 120
const TRAVEL = 10

export function nav(signal: AbortSignal) {
  bar(signal)
  dock(signal)
  fade(signal)
}

// The bar slides away on the way down the page and comes back on the way up.
function bar(signal: AbortSignal) {
  const bar = one(".nav__bar")
  const button = one<HTMLButtonElement>(".nav__menu")
  const panel = one(".nav__panel")
  const close = one(".nav__close")
  if (!bar || !button || !panel || !close) return

  let last = Math.max(0, scrollY)
  let run = 0
  let openedAt = 0
  const isOpen = () => button.getAttribute("aria-expanded") === "true"
  const away = (yes: boolean) => bar.toggleAttribute("data-away", yes)
  const menu = (open: boolean) => {
    openedAt = scrollY
    button.setAttribute("aria-expanded", String(open))
    panel.toggleAttribute("data-open", open)
    close.toggleAttribute("data-open", open)
  }
  after(signal, () => {
    menu(false)
    away(false)
  })

  button.addEventListener("click", () => menu(!isOpen()), { signal })
  close.addEventListener("click", () => menu(false), { signal })
  panel.addEventListener("click", (e) => (e.target as Element).closest("a") && menu(false), { signal })
  bar.addEventListener("focusin", () => away(false), { signal })
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return
    menu(false)
    button.focus()
  }, { signal })
  // On the home page the name goes back to the top without loading the page again.
  one(".nav__brand")?.addEventListener("click", (e) => {
    if (location.pathname !== "/" || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" })
    if (location.hash) history.replaceState(history.state, "", "/")
  }, { signal })

  addEventListener("scroll", () => {
    const y = Math.max(0, scrollY)
    const moved = y - last
    last = y
    if (isOpen()) {
      if (Math.abs(y - openedAt) > TRAVEL) menu(false)
      return
    }
    if (y < NEAR_TOP) {
      run = 0
      return away(false)
    }
    // The bounce at the very end of a phone page is not a scroll up.
    if (y >= document.documentElement.scrollHeight - innerHeight - 4) return
    run = moved * run > 0 ? run + moved : moved
    if (Math.abs(run) > TRAVEL) away(run > 0)
  }, { passive: true, signal })
}

// The Call button at the bottom turns white while an ink panel passes behind it.
function dock(signal: AbortSignal) {
  const call = one(".dock .btn")
  const panels = all(".panel--ink")
  const form = one(".form")
  if (!call) return
  const inside = (el: Element | null, x: number, y: number) => {
    const r = el?.getBoundingClientRect()
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  }
  const check = perFrame(() => {
    const r = call.getBoundingClientRect()
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
    call.toggleAttribute("data-on-dark", panels.some((el) => inside(el, x, y)) && !inside(form, x, y))
  }, signal)
  // Only looks while a panel is on screen, so the rest of the scroll costs nothing.
  const near = new Set<Element>()
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) near[e.isIntersecting ? "add" : "delete"](e.target)
    check()
  })
  panels.forEach((el) => watch.observe(el))
  addEventListener("scroll", () => near.size && check(), { passive: true, signal })
  addEventListener("resize", check, { signal })
  after(signal, () => watch.disconnect())
}

// The soft edge at the bottom: no white tint over anything coloured, and gone at the end of the page.
function fade(signal: AbortSignal) {
  const fade = one(".fade")
  if (!fade) return
  let height = 0
  const check = () => fade.toggleAttribute("data-hidden", innerHeight + scrollY > height - 110)
  const size = new ResizeObserver(() => {
    height = document.documentElement.scrollHeight
    check()
  })
  size.observe(document.body)
  addEventListener("scroll", check, { passive: true, signal })

  const coloured = all(".hero__stage, .panel, .print, .tile")
  const under = new Set<Element>()
  let watch: IntersectionObserver
  const place = () => {
    watch?.disconnect()
    under.clear()
    watch = new IntersectionObserver((entries) => {
      for (const e of entries) under[e.isIntersecting ? "add" : "delete"](e.target)
      fade.toggleAttribute("data-over", under.size > 0)
    }, { rootMargin: `${fade.offsetHeight * 0.75 - innerHeight}px 0px 0px` })
    coloured.forEach((el) => watch.observe(el))
    check()
  }
  place()
  addEventListener("resize", place, { signal })
  after(signal, () => {
    size.disconnect()
    watch.disconnect()
  })
}
