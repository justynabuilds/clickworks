// The business card leans towards the pointer and turns over, on springs.
import { pose } from "../lib/solid"
import { after, all, calm, clamp, one, perFrame } from "./tools"

type Side = 0 | 1
type Mode = "call" | "save"

export function card(signal: AbortSignal) {
  const root = one(".card")
  if (!root) return
  const part = (name: string) => root.querySelector<HTMLElement>(`.card__${name}`)!
  const [box, drop, front, back] = [part("box"), part("drop"), part("face--front .card__shade"), part("face--back .card__shade")]
  const layers = Array.from(root.querySelectorAll(".card__plies path"))

  let side: Side = 0
  // Where the card is, how fast it is going and where it is heading: the turn, then the two tilts.
  const turn = { at: 0, speed: 0, to: 0 }
  const tiltX = { at: 0, speed: 0, to: 0 }
  const tiltY = { at: 0, speed: 0, to: 0 }
  let unit = 1
  let last = 0

  const draw = () => {
    const p = pose(turn.at, tiltX.at, tiltY.at, unit)
    box.style.transform = p.box
    drop.style.transform = p.drop
    drop.style.opacity = p.dropOpacity
    front.style.opacity = p.front
    back.style.opacity = p.back
    layers.forEach((path, i) => path.setAttribute("d", p.layers[i]))
  }
  const spring = (s: typeof turn, pull: number, drag: number, time: number) => {
    s.speed += (pull * (s.to - s.at) - drag * s.speed) * time
    s.at += s.speed * time
  }
  const still = (s: typeof turn, near: number, slow: number) => Math.abs(s.to - s.at) < near && Math.abs(s.speed) < slow
  const move = perFrame((time) => {
    const step = Math.min(0.032, last ? (time - last) / 1000 : 0.016) / 2
    last = time
    for (let i = 0; i < 2; i++) {
      spring(turn, 46, 13.5, step)
      spring(tiltX, 40, 12.5, step)
      spring(tiltY, 40, 12.5, step)
    }
    if (still(turn, 0.0006, 0.002) && still(tiltX, 0.003, 0.01) && still(tiltY, 0.003, 0.01)) {
      for (const s of [turn, tiltX, tiltY]) Object.assign(s, { at: s.to, speed: 0 })
      last = 0
    } else move()
    draw()
  }, signal)

  const turnTo = (next: Side) => {
    side = next
    turn.to = side * Math.PI
    if (calm()) {
      turn.at = turn.to
      draw()
    } else move()
  }
  const show = (mode: Mode) => {
    const r = root.getBoundingClientRect()
    if (r.top < 70 || r.bottom > innerHeight) root.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" })
    const same = side === 1 && (root.dataset.mode || "call") === mode
    root.dataset.mode = mode
    turnTo(same ? 0 : 1)
  }

  const size = new ResizeObserver(() => {
    unit = root.offsetWidth / 55
    root.style.setProperty("--u", `${unit}px`)
    root.toggleAttribute("data-live", true)
    draw()
  })
  size.observe(root)
  after(signal, () => size.disconnect())

  root.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || calm()) return
    const r = root.getBoundingClientRect()
    const reach = side ? 0.3 : 1
    tiltY.to = clamp((e.clientX - r.left) / (r.width / 2) - 1, -1, 1) * 2 * reach
    tiltX.to = -clamp((e.clientY - r.top) / (r.height / 2) - 1, -1, 1) * 1.5 * reach
    move()
  }, { signal })
  root.addEventListener("pointerleave", () => {
    tiltX.to = tiltY.to = 0
    move()
  }, { signal })

  part("turn").addEventListener("click", () => turnTo(side ? 0 : 1), { signal })
  for (const el of all("[data-turn-card]")) el.addEventListener("click", () => turnTo(side ? 0 : 1), { signal })
  // A phone saves the contact file. On a computer the card turns to a code to scan instead.
  for (const el of all("[data-save-card]")) {
    el.addEventListener("click", (e) => {
      if (matchMedia("(pointer: coarse)").matches) return
      e.preventDefault()
      show("save")
    }, { signal })
  }
}
