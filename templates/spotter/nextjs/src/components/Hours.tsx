import { site } from "@/data/site"
import { bar, toTime, week, weekdays } from "@/lib/clock"

const { visit } = site

export default function Hours() {
  return (
    <section className="band hours" id="hours" aria-labelledby="hours-title">
      <div className="panel" data-rise="tall">
        <div className="inner">
          <div className="hours__place">
            <div className="hours__address">
              <h2 className="t-section" id="hours-title">{site.street}, {site.area} {site.postcode}</h2>
              <p className="t-lede">{visit.body}</p>
              <a className="btn btn--line btn--small" href={site.mapsUrl} target="_blank" rel="noopener">Get directions</a>
            </div>
            <div className="hours__note t-small">
              <p className="t-medium">{visit.hint}</p>
              <p>{visit.hintBody}</p>
            </div>
          </div>
          <div className="chart">
            <p className="chart__notice" role="status" data-closed={JSON.stringify(site.closedDates)} hidden />
            <ul className="chart__days">
              {weekdays.map((day) => {
                const span = week[day]
                const size = span && bar(span)
                return (
                  <li key={day} className="chart__day" data-day={day} data-shut={span ? undefined : ""}>
                    <p className="chart__name">{site.hours[day].day}</p>
                    <div className="chart__lane">
                      {span && size && <p className="chart__bar" style={{ "--from": size.from, "--long": size.long }}><span>{toTime(span[0])}</span><span>{toTime(span[1])}</span></p>}
                      <p className="chart__shut">Closed</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
