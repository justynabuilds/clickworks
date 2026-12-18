"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import type { CopiedDetail, PhotoCopierElement } from "../element/index"

export type CopierColours = {
  accent?: string
  body?: string
  tray?: string
  paper?: string
  ink?: string
  shadow?: string
  /** Shadow strength in %, 0 to 200. */
  strength?: number
}

export interface CopierProps extends CopierColours {
  /** Typed on the slip and copied to the clipboard. */
  value?: string
  /** Small printed label above the value. Default "Email". */
  label?: string
  /** Engraved on the lid. Empty hides it. */
  mark?: string
  theme?: "dark" | "light" | "auto"
  /** Colours in the light theme. Any CSS colour. Leave a key out to keep its default. */
  colors?: Partial<CopierColours>
  /** Colours in the dark theme. */
  darkColors?: Partial<CopierColours>
  /** The machine's width in px. It shrinks to fit a narrower space. */
  size?: number
  valueFont?: string
  valueWeight?: number
  valueStyle?: "normal" | "italic"
  labelFont?: string
  labelWeight?: number
  labelStyle?: "normal" | "italic"
  sound?: boolean
  haptics?: boolean
  /** "stay": copies stay where they're dropped. "clear": they slide away after copying. */
  copies?: "stay" | "clear"
  /** Render a still, non-interactive state (for thumbnails). */
  still?: "rest" | "tray"
  /** The finish: "pearl" (default) has the sheen and soft shadows, "soft" keeps a little of both, "flat" has neither, for flat sites. */
  finish?: "pearl" | "soft" | "flat"
  onCopied?: (detail: CopiedDetail) => void
  className?: string
  style?: CSSProperties
}

const COLOUR_KEYS = ["accent", "body", "tray", "paper", "ink", "shadow", "strength"] as const

let lumCtx: CanvasRenderingContext2D | null | undefined
/** Brightness of any CSS colour (rgb, lab, oklch...), measured by painting it. Null when transparent. */
function luminance(color: string): number | null {
  if (lumCtx === undefined) {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    lumCtx = canvas.getContext("2d", { willReadFrequently: true })
  }
  if (!lumCtx || !color) return null
  lumCtx.clearRect(0, 0, 1, 1)
  lumCtx.fillStyle = "rgba(0, 0, 0, 0)"
  lumCtx.fillStyle = color
  lumCtx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = lumCtx.getImageData(0, 0, 1, 1).data
  return a < 128 ? null : 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * The page's theme, for theme="auto": the page's own background first, then a data-theme
 * attribute or a dark/light class on <html> (next-themes, shadcn and most theme switches set
 * one), and only then the visitor's system setting. Follows changes to any of them.
 */
function pageTheme(): "light" | "dark" {
  const root = document.documentElement
  // What the page actually shows wins, so two theme systems that disagree can't fool it.
  for (const el of [document.body, root]) {
    if (!el) continue
    const lum = luminance(getComputedStyle(el).backgroundColor)
    if (lum !== null) return lum < 128 ? "dark" : "light"
  }
  const set = root.getAttribute("data-theme") || root.getAttribute("data-mode")
  if (set === "dark" || set === "light") return set
  if (root.classList.contains("dark")) return "dark"
  if (root.classList.contains("light")) return "light"
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function usePageTheme(theme: string | undefined): "light" | "dark" {
  const mode = (theme || "").toLowerCase()
  const [resolved, setResolved] = useState<"light" | "dark">(mode === "dark" ? "dark" : "light")
  useEffect(() => {
    if (mode !== "auto") return setResolved(mode === "dark" ? "dark" : "light")
    let later = 0
    const update = () => setResolved(pageTheme())
    // Read again once a background transition has had time to finish.
    const changed = () => {
      update()
      clearTimeout(later)
      later = window.setTimeout(update, 450)
    }
    update()
    const watch = { attributes: true, attributeFilter: ["class", "data-theme", "data-mode", "style"] }
    const observer = new MutationObserver(changed)
    observer.observe(document.documentElement, watch)
    if (document.body) observer.observe(document.body, watch)
    const mq = matchMedia("(prefers-color-scheme: dark)")
    mq.addEventListener("change", update)
    return () => {
      clearTimeout(later)
      observer.disconnect()
      mq.removeEventListener("change", update)
    }
  }, [mode])
  return resolved
}

export function Copier(props: CopierProps) {
  const ref = useRef<PhotoCopierElement>(null)
  const handler = useRef(props.onCopied)
  handler.current = props.onCopied
  const pageThemeNow = usePageTheme(props.theme === "auto" ? "auto" : undefined)

  // The custom element touches the DOM when it loads, so it's imported in the browser only.
  useEffect(() => {
    void import("../element/index")
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onCopied = (e: Event) => handler.current?.((e as CustomEvent<CopiedDetail>).detail)
    el.addEventListener("copied", onCopied)
    return () => el.removeEventListener("copied", onCopied)
  }, [])

  const flag = (on: boolean | undefined) => (on === undefined ? undefined : on ? "on" : "off")
  const colours: Record<string, string | number | undefined> = {}
  for (const key of COLOUR_KEYS) {
    colours[key] = props[key]
    colours[`light-${key}`] = props.colors?.[key]
    colours[`dark-${key}`] = props.darkColors?.[key]
  }
  return (
    <photo-copier
      ref={ref}
      class={props.className}
      style={props.style}
      finish={props.finish}
      size={props.size}
      value={props.value}
      label={props.label}
      mark={props.mark}
      theme={props.theme === "auto" ? pageThemeNow : props.theme}
      {...colours}
      value-font={props.valueFont}
      value-weight={props.valueWeight}
      value-style={props.valueStyle}
      label-font={props.labelFont}
      label-weight={props.labelWeight}
      label-style={props.labelStyle}
      sound={flag(props.sound)}
      haptics={flag(props.haptics)}
      copies={props.copies}
      still={props.still}
    />
  )
}

type ColourAttr = (typeof COLOUR_KEYS)[number]
type ColourAttrs = { [K in ColourAttr | `light-${ColourAttr}` | `dark-${ColourAttr}`]?: string | number }

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "photo-copier": ColourAttrs & {
        ref?: React.Ref<PhotoCopierElement>
        class?: string
        style?: React.CSSProperties
        value?: string
        label?: string
        mark?: string
        theme?: string
        finish?: string
        size?: number
        "value-font"?: string
        "value-weight"?: number
        "value-style"?: string
        "label-font"?: string
        "label-weight"?: number
        "label-style"?: string
        sound?: string
        haptics?: string
        copies?: string
        still?: string
      }
    }
  }
}
