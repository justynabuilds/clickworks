"use client"

import Link from "next/link"
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { site, tel } from "@/data/site"
import Icon from "./Icon"
import s from "./Booking.module.css"

const options = [...site.services.map((v) => ({ label: v.pick, detail: v.pickDetail })), { label: "I have a question first", detail: "" }]

/** Three short steps. Set formEndpoint in src/data/site.ts and it sends; until then it only shows how it works. */
export default function BookingForm() {
  const form = useRef<HTMLFormElement>(null)
  const thanks = useRef<HTMLDivElement>(null)
  const arrow = useRef(false)
  const [step, setStep] = useState(1)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sent, setSent] = useState(false)

  const panel = (n: number) => form.current!.querySelector<HTMLElement>(`[data-step-panel="${n}"]`)!
  const valid = (n: number) => [...panel(n).querySelectorAll<HTMLInputElement>("input, textarea")].every((el) => el.reportValidity())
  const go = (n: number) => {
    if (n > step && !valid(step)) return
    setStep(n)
  }

  // The earliest day is today, wherever and whenever the page is opened.
  useEffect(() => {
    form.current!.querySelector<HTMLInputElement>('input[type="date"]')!.min = new Date().toLocaleDateString("en-CA")
  }, [])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    if (sent) thanks.current?.focus()
    else panel(step).querySelector("legend")?.focus({ preventScroll: true })
  }, [step, sent])

  // The arrow keys move through the first choices; Enter takes the one they stopped on.
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    const el = e.target as HTMLElement
    arrow.current = e.key.startsWith("Arrow")
    if (e.key === "Enter" && step < 3 && el.tagName === "INPUT") {
      e.preventDefault()
      go(step + 1)
    }
  }
  const onPick = () => {
    if (!arrow.current) setTimeout(() => setStep(2), 180)
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setFailed(false)
    setSending(true)
    try {
      if (site.formEndpoint) {
        const res = await fetch(site.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        if (!res.ok) throw new Error(String(res.status))
      }
      setSent(true)
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className={s.formcard}>
      <form className={s.form} method="post" action={site.formEndpoint || undefined} data-step={step} hidden={sent} onSubmit={onSubmit} onKeyDown={onKeyDown} onPointerDown={() => (arrow.current = false)} ref={form}>
        <div className={s.formcardTop}>
          <button type="button" className={s.back} onClick={() => setStep(step - 1)}>
            <Icon name="arrow-left" size={16} /> Back
          </button>
          <p className={s.progress} aria-live="polite">
            <span>Step {step} of 3</span>
            <span className={s.progressBars} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </p>
        </div>

        <fieldset className={s.step} data-step-panel="1">
          <legend className={s.q} tabIndex={-1}>
            What would you like to start with?
          </legend>
          <div className={s.choices}>
            {options.map((o) => (
              <label className={s.choice} key={o.label}>
                <input type="radio" name="start" value={o.label} required onChange={onPick} />
                <span className={s.choiceLabel}>{o.label}</span>
                {o.detail ? <span className={s.choiceDetail}>{o.detail}</span> : null}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={s.step} data-step-panel="2">
          <legend className={s.q} tabIndex={-1}>
            When suits you?
          </legend>
          <div className={s.choices}>
            <label className={s.choice}>
              <input type="radio" name="when" value="As soon as you can" defaultChecked />
              <span className={s.choiceLabel}>As soon as you can</span>
            </label>
            <label className={s.choice}>
              <input type="radio" name="when" value="On a day" />
              <span className={s.choiceLabel}>Or pick a day</span>
              <input
                className={s.date}
                type="date"
                name="day"
                aria-label="Pick a day"
                onChange={(e) => (e.currentTarget.parentElement!.querySelector<HTMLInputElement>('input[type="radio"]')!.checked = true)}
              />
            </label>
          </div>
          <p className={`${s.q} ${s.qSmall}`} id="reply-by">
            How can I reach you?
          </p>
          <div className={s.segmented} role="radiogroup" aria-labelledby="reply-by">
            {["Call me", "Text me", "WhatsApp me"].map((r, i) => (
              <label key={r}>
                <input type="radio" name="reply" value={r} defaultChecked={i === 0} />
                <span>{r}</span>
              </label>
            ))}
          </div>
          <button type="button" className={`btn btn--ink ${s.next} ${s.nextStep}`} onClick={() => go(3)}>
            Next
          </button>
        </fieldset>

        <fieldset className={s.step} data-step-panel="3">
          <legend className={s.q} tabIndex={-1}>
            Where can I reach you?
          </legend>
          <div className={s.fields}>
            <label className={s.field}>
              <span>Your name</span>
              <input name="name" autoComplete="name" required />
            </label>
            <label className={s.field}>
              <span>Phone number</span>
              <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required />
            </label>
            <label className={s.field}>
              <span>Postcode</span>
              <input name="postcode" autoComplete="postal-code" />
            </label>
            <label className={`${s.field} ${s.fieldWide}`}>
              <span>What would you like to work on?</span>
              <textarea name="message" rows={3} />
            </label>
          </div>
          <label className={s.consent}>
            <input type="checkbox" name="consent" required />{" "}
            <span>
              I agree to be contacted about this. <Link href="/privacy">How I use your details</Link>
            </span>
          </label>
          <button type="submit" className={`btn btn--ink ${s.next}`} disabled={sending}>
            Call me back
          </button>
          {failed ? (
            <p className={s.formcardError} role="alert">
              That didn’t send. Please call me on <a href={tel}>{site.phone}</a>.
            </p>
          ) : null}
        </fieldset>

        <p className={s.formcardNote}>Takes under a minute. I only use your number to get back to you.</p>
      </form>

      {sent ? (
        <div className={s.thanks} tabIndex={-1} ref={thanks}>
          <p className={s.thanksFrom}>{site.business}</p>
          <p className={s.thanksBig}>
            Thanks.
            <br />
            I’ll call you.
          </p>
          <p className="body">Need me sooner? {site.phone}</p>
          <a className="btn btn--ink" href={tel}>
            Call me
          </a>
          {site.formEndpoint ? null : <p className={s.thanksDemo}>This form is a demo, so nothing was sent.</p>}
        </div>
      ) : null}
    </div>
  )
}
