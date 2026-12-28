"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import type { BurnSwitchColors, BurnSwitchElement, ThemeChangeDetail } from "../element/index"

export interface BurnSwitchProps {
  /** Start in this theme. Leave out to read it from the page (or the saved choice). */
  theme?: "light" | "dark"
  /** Selector of the element that carries the theme. Default "html". */
  target?: string
  /** Attribute set on the target. Default "data-theme". Use "class" to toggle a "dark" class. */
  attribute?: string
  /** Milliseconds for the fire to cross the page. Default 2600. */
  duration?: number
  /** A tap for the switch, and light, uneven ones while the page burns. Off by default. */
  sound?: boolean
  /** localStorage key to remember the choice under. */
  storageKey?: string
  /** Width in px. Default 116. */
  size?: number
  /** Accessible name. Default "Dark mode". */
  label?: string
  /** Colours in the light theme: rim, knob, inside, flame, focus. Leave a key out to keep its default. */
  colors?: Partial<BurnSwitchColors>
  /** The same keys, for the dark theme. */
  darkColors?: Partial<BurnSwitchColors>
  disabled?: boolean
  onThemeChange?: (theme: "light" | "dark") => void
  className?: string
  style?: CSSProperties
}

export function BurnSwitch(props: BurnSwitchProps) {
  const ref = useRef<BurnSwitchElement>(null)
  const handlers = useRef(props)
  handlers.current = props

  // The custom element touches the DOM when it loads, so it's imported in the browser only.
  useEffect(() => {
    void import("../element/index")
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = (e: Event) => handlers.current.onThemeChange?.((e as CustomEvent<ThemeChangeDetail>).detail.theme)
    el.addEventListener("themechange", on)
    return () => el.removeEventListener("themechange", on)
  }, [])

  return (
    <burn-switch
      ref={ref}
      theme={props.theme}
      target={props.target}
      attribute={props.attribute}
      duration={props.duration}
      sound={props.sound || undefined}
      storage-key={props.storageKey}
      size={props.size}
      label={props.label}
      colors={props.colors && JSON.stringify(props.colors)}
      dark-colors={props.darkColors && JSON.stringify(props.darkColors)}
      disabled={props.disabled || undefined}
      class={props.className}
      style={props.style}
    />
  )
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "burn-switch": {
        ref?: React.Ref<BurnSwitchElement>
        class?: string
        style?: React.CSSProperties
        theme?: string
        target?: string
        attribute?: string
        duration?: number
        sound?: boolean
        "storage-key"?: string
        size?: number
        label?: string
        colors?: string
        "dark-colors"?: string
        disabled?: boolean
      }
    }
  }
}
