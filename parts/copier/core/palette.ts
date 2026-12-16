// The default palettes, and the CSS variables the machine's styles read. No DOM, so it is unit-tested.

import { BLACK, WHITE, css, lum, mix, parseColor, type RGB } from "./color"

export type Theme = "light" | "dark" | "auto"

export type Palette = {
  body: string
  tray: string
  accent: string
  paper: string
  ink: string
  shadow: string
  /** Shadow strength in %, 0 to 200. */
  strength: number
}

export const PALETTES: Record<"light" | "dark", Palette> = {
  // The same pearl as the telescope: near-white body, white paper, cool blue-black shadow.
  light: {
    body: "rgb(246, 247, 249)",
    tray: "rgb(246, 247, 249)",
    accent: "rgb(226, 72, 31)",
    paper: "rgb(255, 255, 255)",
    ink: "rgb(20, 20, 21)",
    shadow: "rgb(16, 18, 40)",
    strength: 60,
  },
  dark: {
    body: "rgb(42, 43, 47)",
    tray: "rgb(42, 43, 47)",
    accent: "rgb(226, 72, 31)",
    paper: "rgb(244, 245, 247)",
    ink: "rgb(20, 20, 21)",
    shadow: "rgb(0, 0, 0)",
    strength: 100,
  },
}

export const COLOUR_KEYS = ["body", "tray", "accent", "paper", "ink", "shadow", "strength"] as const

/** The `colors` and `dark-colors` attributes, a JSON object each, as one theme's attribute reader. */
export function withColours(theme: "light" | "dark", attr: (name: string) => string | null) {
  let set: Record<string, unknown> = {}
  try {
    set = JSON.parse(attr(theme === "dark" ? "dark-colors" : "colors") || "{}") ?? {}
  } catch {}
  return (name: string) => attr(name) ?? (name.startsWith(`${theme}-`) && set[name.slice(theme.length + 1)] != null ? String(set[name.slice(theme.length + 1)]) : null)
}

/**
 * The palette for one theme, read from attributes. Like the two palettes in the Framer panel:
 * `light-accent` / `dark-accent` set a colour for one theme only, `accent` sets it for both,
 * and anything left unset comes from the theme's default.
 */
export function paletteFor(theme: "light" | "dark", attr: (name: string) => string | null): Palette {
  const palette: Palette = { ...PALETTES[theme] }
  for (const key of COLOUR_KEYS) {
    const value = [attr(`${theme}-${key}`), attr(key)].find((x) => x !== null && x.trim() !== "")
    if (value === undefined || value === null) continue
    if (key === "strength") {
      const n = parseFloat(value)
      if (Number.isFinite(n)) palette.strength = n
    } else palette[key] = value
  }
  return palette
}

export type Resolved = { body: RGB; tray: RGB; accent: RGB; paper: RGB; ink: RGB; shadow: RGB; strength: number }

/** Parses a palette into numbers; the tray falls back to the body colour. */
export function resolve(palette: Palette): Resolved {
  const body = parseColor(palette.body, [44, 44, 46])
  return {
    body,
    tray: parseColor(palette.tray, body),
    accent: parseColor(palette.accent, [226, 72, 31]),
    paper: parseColor(palette.paper, [244, 242, 236]),
    ink: parseColor(palette.ink, [35, 35, 39]),
    shadow: parseColor(palette.shadow, [0, 0, 0]),
    strength: Math.max(0, Math.min(2, (Number.isFinite(palette.strength) ? palette.strength : 100) / 100)),
  }
}

/** Every --cp-* variable the styles use, derived from the palette. */
export function cssVars(r: Resolved, valueFontFamily: string): Record<string, string> {
  const { shadow, strength: s } = r
  const lightBody = lum(r.body) > 0.5
  // The shade inside the tray softens as the tray gets lighter, so a white tray doesn't get a black band.
  const trayShade = 1 - 0.62 * Math.max(0, Math.min(1, (lum(r.tray) - 0.25) / 0.6))
  return {
    "--cp-b": css(r.body),
    "--cp-t": css(r.tray),
    "--cp-wi1": css(shadow, 0.5 * trayShade),
    "--cp-wi2": css(shadow, 0.24 * trayShade),
    "--cp-oh1": css(shadow, 0.6 * trayShade),
    "--cp-oh2": css(shadow, 0.26 * trayShade),
    "--cp-oh3": css(shadow, 0.07 * trayShade),
    "--cp-a": css(r.accent),
    // the mark pressed into Start: darker than the button, or lighter on a button that is nearly black already
    "--cp-mark": lum(r.accent) < 0.22 ? css(mix(r.accent, WHITE, 0.62)) : css(mix(r.accent, BLACK, 0.6)),
    "--cp-s1": css(shadow, 0.45 * s),
    "--cp-s2": css(shadow, 0.3 * s),
    "--cp-s3": css(shadow, 0.5 * s),
    "--cp-ps": `0 0.5px 1px ${css(shadow, 0.16 * s)}, 0 2px 5px -1px ${css(shadow, 0.12 * s)}, 0 14px 28px -12px ${css(shadow, 0.25 * s)}`,
    "--cp-ps-lift": `0 2px 4px ${css(shadow, 0.1 * s)}, 0 18px 30px -12px ${css(shadow, 0.3 * s)}, 0 44px 60px -26px ${css(shadow, 0.36 * s)}`,
    "--cp-eng": lightBody ? "rgba(0,0,0,0.36)" : "rgba(255,255,255,0.28)",
    "--cp-engs": lightBody ? "0 0.5px 0 rgba(255,255,255,0.7)" : "0 -0.5px 0 rgba(0,0,0,0.6)",
    "--cp-vf": valueFontFamily,
  }
}
