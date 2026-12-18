// [your company] fills with ink, from fine marks to solid letters, when the page opens.
import { after, calm, one } from "./tools"

export function heading(signal: AbortSignal) {
  const words = one(".measured")
  if (!words || calm()) return
  const timers = [setTimeout(() => (words.dataset.fill = ""), 300), setTimeout(() => (words.dataset.fill = "done"), 1580)]
  after(signal, () => timers.forEach(clearTimeout))
}
