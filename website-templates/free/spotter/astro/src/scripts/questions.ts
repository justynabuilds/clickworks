// One answer open at a time, growing and shrinking to its real height.
import { all, calm } from "./tools"

export function questions(signal: AbortSignal) {
  const heads = all<HTMLButtonElement>(".question")
  const answer = (head: Element) => head.parentElement!.nextElementSibling as HTMLElement

  const set = (head: HTMLButtonElement, open: boolean) => {
    const box = answer(head)
    if ((head.getAttribute("aria-expanded") === "true") === open) return
    const from = box.offsetHeight
    head.setAttribute("aria-expanded", String(open))
    box.toggleAttribute("data-open", open)
    box.style.transition = "none"
    box.style.height = `${from}px`
    const to = open ? box.scrollHeight : 0
    void box.offsetHeight
    box.style.transition = ""
    box.style.height = calm() && open ? "auto" : `${to}px`
  }
  for (const head of heads) {
    head.addEventListener("click", () => {
      const open = head.getAttribute("aria-expanded") !== "true"
      heads.forEach((other) => set(other, other === head && open))
    }, { signal })
    const box = answer(head)
    box.addEventListener("transitionend", (e) => {
      if (e.target === box && e.propertyName === "height" && box.hasAttribute("data-open")) box.style.height = "auto"
    }, { signal })
  }
}
