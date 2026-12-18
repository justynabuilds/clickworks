// Sizes the phone number in the footer so its first and last digits land on the edges, whatever the number.
import { after, all } from "./tools"

export function fit(signal: AbortSignal) {
  for (const line of all("[data-fit]")) {
    const box = line.parentElement!
    const size = () => {
      const text = line.textContent!.trim()
      const style = getComputedStyle(line)
      const ctx = document.createElement("canvas").getContext("2d")!
      ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`
      const all = ctx.measureText(text)
      const first = ctx.measureText(text[0])
      const last = ctx.measureText(text.at(-1)!)
      const spacing = parseFloat(style.letterSpacing) / parseFloat(style.fontSize)
      const left = -first.actualBoundingBoxLeft / 100
      const right = (last.width - last.actualBoundingBoxRight) / 100
      const px = box.clientWidth / (all.width / 100 + (text.length - 1) * spacing - left - right)
      line.style.fontSize = `${px}px`
      line.style.marginLeft = `${-left * px}px`
    }
    const watch = new ResizeObserver(size)
    watch.observe(box)
    document.fonts.ready.then(() => signal.aborted || size())
    after(signal, () => watch.disconnect())
  }
}
