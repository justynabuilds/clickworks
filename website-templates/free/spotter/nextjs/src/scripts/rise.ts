// Sections rise into place once, the first time they come into view.
import { after, all } from "./tools"

export function rise(signal: AbortSignal) {
  // Tall panels start as soon as their top shows, small ones a little later.
  for (const [kind, threshold] of [["", 0.15], ["tall", 0.08]] as const) {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue
          target.classList.add("is-in")
          seen.unobserve(target)
        }
      },
      { threshold },
    )
    all(`[data-rise="${kind}"]`).forEach((el) => seen.observe(el))
    after(signal, () => seen.disconnect())
  }
}
