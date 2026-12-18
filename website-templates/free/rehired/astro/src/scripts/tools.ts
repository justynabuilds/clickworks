export const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(selector))
export const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches
export const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
/** Runs when the page is left, so nothing keeps going. */
export const after = (signal: AbortSignal, stop: () => void) => signal.addEventListener("abort", stop, { once: true })

export type Colour = [number, number, number]
/** One of the theme's colours, read from src/styles/themes.css. */
export function colour(name: string): Colour {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
  if (hex[0] === "#") {
    const full = hex.length < 7 ? hex.slice(1, 4).replace(/./g, "$&$&") : hex.slice(1, 7)
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Colour
  }
  return (hex.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number) as Colour
}
export const rgba = ([r, g, b]: Colour, alpha: number) => `rgba(${r}, ${g}, ${b}, ${alpha})`
export const mix = (p: Colour, q: Colour, t: number): Colour => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]

/** Remembered until the tab is closed. Private windows can refuse, and then it is simply forgotten. */
export const note = {
  get: (key: string) => { try { return sessionStorage.getItem(key) ?? "" } catch { return "" } },
  set: (key: string, value: string) => { try { sessionStorage.setItem(key, value) } catch {} },
}
