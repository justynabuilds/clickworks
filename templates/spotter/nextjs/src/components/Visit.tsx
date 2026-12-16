import { site } from "@/data/site"
import { Day } from "./Status"
import s from "./Visit.module.css"

// Bars sit on one scale from the earliest opening to the latest closing.
const hour = (t: string) => {
  const [h, m] = t.split(".").map(Number)
  return h + (m || 0) / 60
}
const open = site.hours.filter((h) => h.open)
const from = Math.min(...open.map((h) => hour(h.open)))
const to = Math.max(...open.map((h) => hour(h.close)))
const at = (n: number) => `${(n / (to - from)) * 100}%`
// Monday first, as people read a week
const week = [...site.hours.slice(1), site.hours[0]].map((h, i) => ({ ...h, index: (i + 1) % 7 }))

export default function Visit() {
  return (
    <section id="hours" className="panel panel--soft" aria-labelledby="visit-title">
      <div className={`wrap ${s.visitGrid}`}>
        <div className={s.visitText}>
          <h2 id="visit-title" className={`h2 ${s.visitAddress}`}>
            {site.street},
            <br />
            {site.area} {site.postcode}
          </h2>
          <p className="lead">{site.visit.body}</p>
          <a className="btn btn--light btn--small" href={site.mapsUrl}>
            Get directions
          </a>
          <p className={s.visitHint}>
            <b>{site.visit.hint}</b>
            <br />
            {site.visit.hintBody}
          </p>
        </div>

        <ol className={s.week} aria-label="Opening hours">
          {week.map((d) => (
            <Day key={d.day} index={d.index} className={s.day} todayClass={s.isToday} label={d.open ? `${d.long}: ${d.open} – ${d.close}` : `${d.long}: Closed`}>
              <span className={s.dayName} aria-hidden="true">
                <span className={s.dayShort}>{d.day}</span>
                <span className={s.dayToday}>Today</span>
              </span>
              <span className={s.dayTrack} aria-hidden="true">
                {d.open ? (
                  <span className={s.dayBar} style={{ top: at(hour(d.open) - from), height: at(hour(d.close) - hour(d.open)) }}>
                    <span>{d.open}</span>
                    <span>{d.close}</span>
                  </span>
                ) : (
                  <span className={s.dayClosed}>Closed</span>
                )}
              </span>
            </Day>
          ))}
        </ol>
      </div>
    </section>
  )
}
