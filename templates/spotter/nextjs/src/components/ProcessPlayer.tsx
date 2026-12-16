"use client"

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react"
import { site, tel } from "@/data/site"
import s from "./Process.module.css"

type Line = { who: string; text: string; dur: number }
type Step = { title: string; meta: string; lines: Line[]; dur: number; voice: boolean; bars: number[] }

export default function ProcessPlayer({ steps }: { steps: Step[] }) {
  const total = steps.reduce((a, x) => a + x.dur, 0)
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((a, x) => a + x.dur, 0))
  const cols = { "--cols": `50px ${steps.map((x) => `${x.dur.toFixed(2)}fr`).join(" ")}` } as CSSProperties

  // The time runs outside React: each frame only moves the bars. React hears about it when the line changes.
  const time = useRef(0)
  const wave = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLParagraphElement>(null)
  const [playing, setPlaying] = useState(false)
  const [[step, line], setShown] = useState([0, 0])

  const go = (t: number) => {
    time.current = t
    wave.current?.childNodes.forEach((seg, i) => (seg as HTMLElement).style.setProperty("--p", String(Math.min(1, Math.max(0, (t - starts[i]) / steps[i].dur)))))
    const at = steps.findIndex((x, i) => t < starts[i] + x.dur)
    const n = at < 0 ? steps.length - 1 : at
    let left = t - starts[n]
    let l = 0
    while (l < steps[n].lines.length - 1 && left >= steps[n].lines[l].dur) left -= steps[n].lines[l++].dur
    setShown((was) => (was[0] === n && was[1] === l ? was : [n, l]))
  }

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const t = Math.min(total, time.current + (now - last) / 1000)
      last = now
      go(t)
      if (t >= total) setPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    words.current?.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 320, easing: "ease-out" })
  }, [step, line])

  const toggle = () => {
    if (!playing && time.current >= total) go(0)
    setPlaying(!playing)
  }
  const jump = (i: number) => go(starts[Math.max(0, Math.min(steps.length - 1, i))] + 0.001)
  const click = (e: MouseEvent) => {
    const i = [...wave.current!.children].findIndex((seg) => seg.contains(e.target as Node))
    if (i < 0) return
    const r = wave.current!.children[i].getBoundingClientRect()
    go(starts[i] + steps[i].dur * Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)))
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") jump(step + 1)
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") jump(step - 1)
    else if (e.key === " " || e.key === "Enter") toggle()
    else return
    e.preventDefault()
  }

  const now = steps[step].lines[line]
  return (
    <section className={`panel panel--ink ${s.process} ${playing ? s.isPlaying : ""}`} aria-labelledby="process-title">
      <div className="wrap">
        <div className={s.processHead}>
          <h2 id="process-title">{site.process.title}</h2>
          <p>{site.process.note}</p>
        </div>

        <div className={s.processNow} aria-live="polite">
          <p className={s.processWho}>{now.who}</p>
          <p className={s.processLine} ref={words}>
            {now.text}
          </p>
        </div>

        <div className={s.track} style={cols}>
          <button className={s.play} type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
            <svg className={s.iPlay} viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
              <path d="M5.2 3.3a1 1 0 0 1 1.5-.86l8 5.17a1.67 1.67 0 0 1 0 2.8l-8 5.15A1 1 0 0 1 5.2 14.7z" />
            </svg>
            <svg className={s.iPause} viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
              <rect x="4" y="3" width="3.6" height="12" rx="1" />
              <rect x="10.4" y="3" width="3.6" height="12" rx="1" />
            </svg>
          </button>
          <div className={s.wave} role="slider" tabIndex={0} aria-label="Move through the process" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={steps[step].title} onClick={click} onKeyDown={key} ref={wave}>
            {steps.map((x) => (
              <div className={x.voice ? s.seg : `${s.seg} ${s.segDots}`} key={x.title}>
                {[s.bars, `${s.bars} ${s.barsLit}`].map((layer) => (
                  <div className={layer} aria-hidden="true" key={layer}>
                    {x.bars.map((h, i) => (
                      <span style={x.voice ? { height: h } : undefined} key={i} />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <ol className={s.labels} style={cols}>
          {steps.map((x, i) => (
            <li className={i === step ? s.isOn : undefined} key={x.title}>
              <span className={s.labelsTitle}>{x.title}</span>
              <span className={s.labelsMeta}>{x.meta}</span>
            </li>
          ))}
        </ol>

        <div className={s.processCta}>
          <a className="btn btn--light" href={tel}>
            Call {site.phone}
          </a>
        </div>
      </div>
    </section>
  )
}
