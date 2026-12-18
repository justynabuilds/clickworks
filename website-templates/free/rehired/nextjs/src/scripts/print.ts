// Download PDF opens the browser's print window with the one page CV, src/components/PrintedCv.tsx.
// It is measured against the smallest likely paper (Letter, with Safari's own margins), and every
// size shrinks a little if it would spill.
import { one } from "./tools"

const tallest = 254 // mm
const narrowest = "190mm"

function fit() {
  const cv = one(".cv")
  if (!cv) return
  cv.style.setProperty("--fit", "1")
  cv.style.width = narrowest
  cv.dataset.measure = ""
  let scale = 1
  // Twice, in case the first guess still spills.
  for (let i = 0; i < 2; i++) {
    const tall = (cv.getBoundingClientRect().height * 25.4) / 96
    if (tall <= tallest) break
    scale = Math.max(0.7, ((scale * tallest) / tall) * 0.99)
    cv.style.setProperty("--fit", scale.toFixed(4))
  }
  cv.removeAttribute("data-measure")
  cv.style.width = ""
}

export function print(signal: AbortSignal) {
  addEventListener("beforeprint", fit, { signal })
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest("[data-print]")) window.print()
  }, { signal })
}
