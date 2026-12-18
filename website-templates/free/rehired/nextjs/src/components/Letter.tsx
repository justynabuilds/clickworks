import { letter, site } from "@/data/site"

const names = { gmail: "Gmail", outlook: "Outlook", mail: "Mail" }

/** The letter that unfolds from the email address. It is moved and sent by src/scripts/letter.ts. */
export default function Letter() {
  const { endpoint, apps, replies, topics, timeZone, greeting } = letter
  return (
    <div className="letter" data-endpoint={endpoint} data-time-zone={timeZone} data-city={site.city} data-greeting={greeting}>
      <span className="letter__address" aria-hidden="true">{site.email}</span>
      <span className="letter__veil" />
      <span className="letter__beam" />
      <div className="letter__sheet" role="dialog" aria-modal="true" aria-label={`Write to ${site.email}`}>
        <form className="letter__form" noValidate>
          <div className="letter__head">
            <span className="letter__bead" />
            <span className="letter__soft">To</span>
            <button className="letter__to" type="button" aria-label={`Copy ${site.email}`}>
              <span>{site.email}</span>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7.5 5.5h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM10.5 5.5V4.3a1.8 1.8 0 0 0-1.8-1.8H4.3a1.8 1.8 0 0 0-1.8 1.8v4.4a1.8 1.8 0 0 0 1.8 1.8h1.2" />
                <path d="m3.5 8.4 2.9 2.8 6.1-6.4" />
              </svg>
            </button>
            <span className="letter__time" />
          </div>
          <input className="letter__subject" name="subject" type="text" placeholder="Subject" aria-label="Subject" autoComplete="off" />
          <div className="letter__topics" role="group" aria-label="Topics">
            {topics.map((topic) => (
              <button key={topic.label} type="button" aria-pressed="false" data-subject={topic.subject} data-start={topic.start}>
                <span className="tick">{topic.label}</span>
              </button>
            ))}
          </div>
          <textarea className="letter__message" name="message" rows={5} placeholder="Write your message" aria-label="Message" />
          <div className="letter__bar">
            <div className="letter__row">
              <span className="letter__note">{replies}</span>
              {apps.map((app) => <button key={app} className="letter__app" type="button" data-app={app}><span className="tick">{names[app]}</span></button>)}
              <button className="letter__send" type="button" data-next=""><span className="tick">Send</span><Arrow /></button>
            </div>
            <div className="letter__row" inert>
              <label htmlFor="letter-from">Where should I reply?</label>
              <input id="letter-from" name="email" type="email" placeholder="you@email.com" aria-label="Where should I reply?" autoComplete="email" required />
              <button className="letter__send" type="submit"><span className="tick">Send</span><Arrow /></button>
            </div>
          </div>
        </form>
      </div>
      <span className="sr-only" role="status" />
    </div>
  )
}

const Arrow = () => (
  <svg className="letter__arrow" viewBox="0 0 9 9" fill="none" stroke="currentColor" strokeWidth="1.15" aria-hidden="true">
    <path d="M1.2 7.8 7.6 1.4M2.6 1.4h5v5" />
  </svg>
)
