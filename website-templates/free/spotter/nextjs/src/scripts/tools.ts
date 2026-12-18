export const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(selector))
export const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches
export const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
/** Runs when the page is left, so nothing keeps going. */
export const after = (signal: AbortSignal, stop: () => void) => signal.addEventListener("abort", stop, { once: true })

/** Groups any number of calls into one per frame. */
export function perFrame(run: (time: number) => void, signal: AbortSignal) {
  let frame = 0
  after(signal, () => cancelAnimationFrame(frame))
  return () => {
    frame ||= requestAnimationFrame((time) => {
      frame = 0
      run(time)
    })
  }
}

/** The clock from src/lib/clock.ts, which runs in the head of the page. */
export interface Now { date: string; day: number; minutes: number; today: [number, number] | null; open: boolean; line: string; short: string }
interface Clock {
  week: ([number, number] | null)[]
  names: { day: string; long: string }[]
  time: (minutes: number) => string
  add: (date: string, days: number) => string
  words: (date: string, month: "long" | "short") => string
  shut: (date: string) => boolean
  show: () => Now
}
export const clock = () => (window as unknown as { spotter: Clock }).spotter
