"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import s from "./Hero.module.css"

/** Turns over on a click or tap, and leans towards the pointer on a computer. */
export default function BusinessCard({ front, back }: { front: ReactNode; back: ReactNode }) {
  const card = useRef<HTMLButtonElement>(null)
  const inner = useRef<HTMLSpanElement>(null)
  const [turned, setTurned] = useState(false)

  useEffect(() => {
    const hero = card.current!.closest("section")!
    const fine = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)")
    const limit = (n: number) => Math.max(-1, Math.min(1, n))
    const lean = (x: number, y: number) => {
      inner.current!.style.setProperty("--rx", `${y * -10}deg`)
      inner.current!.style.setProperty("--ry", `${x * 14}deg`)
    }
    const move = (e: PointerEvent) => {
      if (!fine.matches) return
      const r = card.current!.getBoundingClientRect()
      lean(limit((e.clientX - (r.left + r.width / 2)) / innerWidth), limit((e.clientY - (r.top + r.height / 2)) / innerHeight))
    }
    const leave = () => lean(0, 0)
    hero.addEventListener("pointermove", move)
    hero.addEventListener("pointerleave", leave)
    return () => {
      hero.removeEventListener("pointermove", move)
      hero.removeEventListener("pointerleave", leave)
    }
  }, [])

  return (
    <button className={s.card3d} type="button" aria-label="Turn the card over" aria-pressed={turned} onClick={() => setTurned(!turned)} ref={card}>
      <span className={s.card3dInner} ref={inner} style={{ transform: `rotateX(var(--rx, 0deg)) rotateY(calc(var(--ry, 0deg) + ${turned ? 180 : 0}deg))` }}>
        <span className={s.face}>{front}</span>
        <span className={`${s.face} ${s.faceBack}`}>{back}</span>
      </span>
    </button>
  )
}
