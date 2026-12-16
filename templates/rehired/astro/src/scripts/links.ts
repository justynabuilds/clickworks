// The band of marks that passes through a link. It listens to the whole page, so the copies made by
// the loop behave like the real one, and a pass always finishes even if the pointer leaves.
import { calm, one } from "./tools"

export function links(signal: AbortSignal) {
  const pass = (e: Event) => {
    const link = (e.target as Element).closest?.("a, button")
    const from = (e as MouseEvent).relatedTarget as Node | null
    if (!link || (from && link.contains(from)) || calm()) return
    const words = link.matches(".tick") ? (link as HTMLElement) : one(".tick", link)
    if (!words || words.hasAttribute("data-on")) return
    words.dataset.on = ""
    setTimeout(() => words.removeAttribute("data-on"), 1410)
  }
  document.addEventListener("mouseover", pass, { signal, passive: true })
  document.addEventListener("focusin", pass, { signal })
}
