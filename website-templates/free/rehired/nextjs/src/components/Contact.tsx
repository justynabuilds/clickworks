import type { CSSProperties } from "react"
import { letter, site } from "@/data/site"
import { bracket } from "@/lib/career"

const { before, inside, after } = bracket(site.contact)

/** The address is an ordinary email link. With JavaScript it opens the letter instead. */
export default function Contact() {
  return (
    <section className="contact column" id="contact">
      <p className="t-small">{before}<span data-company="owner">{inside}</span>{after}</p>
      <a className="email" href={`mailto:${site.email}`} style={{ "--letters": site.email.length } as CSSProperties}>
        <span className="email__address tick tick--large">{site.email}</span>
        <span className="email__sent" aria-hidden="true">{`Sent to ${letter.firstName}`}</span>
      </a>
    </section>
  )
}
