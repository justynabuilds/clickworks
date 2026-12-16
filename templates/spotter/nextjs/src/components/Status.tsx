"use client"

import { useSyncExternalStore, type ReactNode } from "react"
import { status, type Status } from "@/lib/hours"

// Every open or closed sign on the page reads the same clock. It looks again once a minute.
let current: Status | null = null
const signs = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
const look = () => {
  const next = status()
  if (current && next.short === current.short && next.day === current.day) return
  current = next
  signs.forEach((paint) => paint())
}
const subscribe = (paint: () => void) => {
  signs.add(paint)
  if (!timer) {
    look()
    timer = setInterval(look, 60_000)
  }
  return () => {
    signs.delete(paint)
    if (!signs.size) {
      clearInterval(timer)
      timer = undefined
    }
  }
}
/** Null until the page is in the visitor's browser: the built page can't know what time they open it. */
const useStatus = () => useSyncExternalStore(subscribe, () => current, () => null)

/** A dot and "Open until 20.00", or when it opens next. */
export function OpenSign() {
  const s = useStatus()
  return (
    <>
      <span className={s && !s.open ? "dot is-closed" : "dot"} />
      <span>{s?.short ?? "Open today"}</span>
    </>
  )
}

/** The big time in the booking panel. */
export function OpenTime({ className }: { className: string }) {
  const s = useStatus()
  return (
    <>
      <p className="lead">{s?.lead ?? "I’m open until"}</p>
      <p className={className}>{s?.time ?? "20.00"}</p>
    </>
  )
}

/** One day in the week. Today gets its own look. */
export function Day({ index, className, todayClass, label, children }: { index: number; className: string; todayClass: string; label: string; children: ReactNode }) {
  const s = useStatus()
  return (
    <li className={s?.day === index ? `${className} ${todayClass}` : className} aria-label={label}>
      {children}
    </li>
  )
}
