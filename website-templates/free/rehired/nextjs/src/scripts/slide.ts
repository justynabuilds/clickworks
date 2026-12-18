// Point at a piece of work and its cover is thrown into the light, between the drum and the words.
import { after, calm, clamp } from "./tools"

interface Place { /** Where the labels start, where the words start, and the height of the lens. */ drum: number; words: number; y: number }

export function slide(signal: AbortSignal, place: () => Place, lit: (on: boolean) => void) {
  const el = document.createElement("div")
  const img = document.createElement("img")
  el.className = "slide"
  el.ariaHidden = "true"
  img.alt = ""
  el.append(img)
  document.body.append(el)
  let shown = ""
  let timer = 0

  const hide = () => {
    if (!shown) return
    clearTimeout(timer)
    shown = ""
    el.removeAttribute("data-on")
    lit(false)
  }
  const show = (e: Event) => {
    const src = (e.target as Element).closest?.<HTMLElement>("a[data-cover]")?.dataset.cover
    if (!src || innerWidth < 1000) return hide()
    if (src === shown) return
    const { drum, words, y } = place()
    const right = words - 44
    const width = clamp(right - drum - 130, 150, 210)
    const height = Math.round(width * 0.68)
    Object.assign(el.style, { left: `${Math.max(drum + 32, right - width)}px`, top: `${Math.round(y - height / 2)}px`, width: `${width}px`, height: `${height}px` })
    shown = src
    img.removeAttribute("data-sharp")
    img.src = src
    el.dataset.on = ""
    lit(true)
    // It comes into focus a beat after the light lands on it.
    clearTimeout(timer)
    timer = window.setTimeout(() => (img.dataset.sharp = ""), calm() ? 0 : 90)
  }
  document.addEventListener("mouseover", show, { signal, passive: true })
  document.addEventListener("focusin", show, { signal })
  addEventListener("scroll", hide, { signal, passive: true })

  // Fetched once the page is quiet, so the first one is already sharp.
  const early = setTimeout(() => {
    if (innerWidth < 1000) return
    for (const link of document.querySelectorAll<HTMLElement>(".page:not([data-copy]) a[data-cover]")) new Image().src = link.dataset.cover!
  }, 2500)
  after(signal, () => {
    clearTimeout(early)
    clearTimeout(timer)
    el.remove()
  })
}
