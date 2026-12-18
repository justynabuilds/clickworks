// The burn, as pure maths: the shape of the fire front, the hole it leaves, its timing, and the switch's poses.
// No DOM here, so all of it runs (and is tested) in Node.

/** Wave counts around the circle. Their sum gives the front its ragged, irregular edge. */
export const WAVES = [3, 5, 7, 11, 17, 23, 31] as const

export interface FrontSeed {
  /** One phase per wave, so every burn has a different outline. */
  phase: number[]
  /** How fast each wave drifts while the fire runs. */
  drift: number[]
}

export type Point = [number, number]
export type Theme = "light" | "dark"

export function makeSeed(random: () => number = Math.random): FrontSeed {
  return {
    phase: WAVES.map(() => random() * Math.PI * 2),
    drift: WAVES.map(() => (random() - 0.5) * 1.6),
  }
}

/** Distance of the fire front from its origin at a given angle. Never below zero, never further than radius + amp. */
export function front(seed: FrontSeed, angle: number, radius: number, amp: number, time: number): number {
  let n = 0
  let w = 0
  for (let j = 0; j < WAVES.length; j++) {
    const wt = 1 / (j + 1.4)
    n += Math.sin(angle * WAVES[j] + seed.phase[j] + time * seed.drift[j]) * wt
    w += wt
  }
  return Math.max(0, radius + amp * (n / w))
}

/** The front as a closed polygon around (ox, oy). `inset` pulls it inward, so the clipped page stays under the charred band. */
export function ring(seed: FrontSeed, ox: number, oy: number, radius: number, amp: number, time: number, inset = 0, points = 260): Point[] {
  const out: Point[] = []
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2
    const r = Math.max(0, front(seed, a, radius, amp, time) - inset)
    out.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r])
  }
  return out
}

export function pathOf(points: Point[]): string {
  if (!points.length) return ""
  return "M" + points.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z"
}

/** A clip-path that keeps the whole viewport except the hole the fire has made. */
export function holeClip(width: number, height: number, points: Point[]): string {
  return `path(evenodd, "M0 0H${Math.ceil(width)}V${Math.ceil(height)}H0Z${pathOf(points)}")`
}

/** Distance from a point to the furthest corner of the viewport: the radius the fire must reach. */
export function farthest(ox: number, oy: number, width: number, height: number): number {
  return Math.max(Math.hypot(ox, oy), Math.hypot(width - ox, oy), Math.hypot(ox, height - oy), Math.hypot(width - ox, height - oy))
}

export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** Fire catches slowly, then runs. */
export const burnEase = (t: number): number => {
  t = clamp01(t)
  return t < 0.12 ? 0.28 * (t / 0.12) ** 2 * 0.12 : Math.pow(t, 1.65)
}

export interface BurnFrame {
  /** Radius of the front, px. */
  radius: number
  /** How ragged the front is, px. */
  amp: number
  /** Time fed to the front's drift. */
  time: number
}

/**
 * Where the front is at progress t (0..1) of a transition.
 * To dark the fire grows ragged as it spreads; to light the light opens out softly and evenly.
 */
export function burnFrame(to: Theme, t: number, seconds: number, maxDistance: number): BurnFrame {
  if (to === "dark") {
    const e = burnEase(t)
    const amp = 8 + Math.min(80, maxDistance * 0.08) * Math.min(1, e * 3)
    return { radius: e * (maxDistance + amp * 2 + 60) + 4, amp, time: seconds * 2.2 }
  }
  const e = easeInOutCubic(clamp01(t))
  const amp = 10 + 18 * e
  return { radius: e * (maxDistance + amp * 2 + 130), amp, time: seconds * 1.1 }
}

/** Parses the colours getComputedStyle returns (rgb(), rgba(), the space syntax) and hex. Values 0..1, or null. */
export function parseColor(css: string): [number, number, number, number] | null {
  const s = css.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3,8})$/.exec(s)
  if (hex) {
    let h = hex[1]
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("")
    if (h.length !== 6 && h.length !== 8) return null
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255
    return [n(0), n(2), n(4), h.length === 8 ? n(6) : 1]
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(s)
  if (!fn) return null
  const parts = fn[1].replace(/\//g, " ").replace(/,/g, " ").split(/\s+/).filter(Boolean)
  if (parts.length < 3) return null
  const ch = (v: string) => (v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v) / 255)
  const a = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3])
  const out: [number, number, number, number] = [ch(parts[0]), ch(parts[1]), ch(parts[2]), a]
  return out.some((v) => Number.isNaN(v)) ? null : out
}

// ---------- the switch ----------

/** Everything the fire switch draws from. x: knob position (0 left, 1 right). flame: fire height. surge: flames may leave the track. ember: glow of the coal bed. warm: firelight on the knob. */
export interface SwitchPose {
  x: number
  flame: number
  surge: number
  ember: number
  warm: number
}

export const LIGHT_POSE: SwitchPose = { x: 0, flame: 0.34, surge: 0, ember: 0.55, warm: 0.3 }
export const DARK_POSE: SwitchPose = { x: 1, flame: 0.14, surge: 0, ember: 1, warm: 0.6 }
/** The peak of the flip to dark: the knob is across and the fire roars out of the track. */
export const SURGE_POSE: SwitchPose = { x: 1, flame: 1.45, surge: 1, ember: 1, warm: 1 }

export interface SwitchStep {
  to: Partial<SwitchPose>
  ms: number
  /** Easing per value; values not listed use easeInOutCubic. */
  ease?: Partial<Record<keyof SwitchPose, (t: number) => number>>
}

const smooth = (a: number, b: number) => (t: number) => {
  const k = clamp01((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const linear = (t: number) => t

/** Flip to dark, in three beats: the surge (the page starts burning at its end), a held roar, then it burns down to embers. */
export const TO_DARK: SwitchStep[] = [
  { to: SURGE_POSE, ms: 560, ease: { flame: smooth(0, 0.7), surge: smooth(0.1, 0.6) } },
  { to: { flame: 1.1 }, ms: 500, ease: { flame: linear } },
  { to: { flame: DARK_POSE.flame, surge: 0, warm: DARK_POSE.warm }, ms: 2200, ease: { flame: smooth(0, 1), surge: smooth(0, 0.5) } },
]
/** Flip back: the embers settle into the small calm fire as the knob slides home. */
export const TO_LIGHT: SwitchStep[] = [{ to: LIGHT_POSE, ms: 700 }]

/** Index of the step whose end starts the page transition. */
export const BURN_STARTS_AFTER: Record<Theme, number> = { dark: 0, light: -1 }

/** Pose partway through a step. */
export function stepPose(from: SwitchPose, step: SwitchStep, t: number): SwitchPose {
  const k = clamp01(t)
  const out = { ...from }
  for (const key of Object.keys(step.to) as (keyof SwitchPose)[]) {
    const e = (step.ease?.[key] ?? easeInOutCubic)(k)
    out[key] = from[key] + ((step.to[key] as number) - from[key]) * e
  }
  return out
}
