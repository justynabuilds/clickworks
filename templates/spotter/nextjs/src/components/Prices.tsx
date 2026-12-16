import { site } from "@/data/site"
import Icon from "./Icon"
import s from "./Prices.module.css"

export default function Prices() {
  return (
    <section id="prices" className="section wrap" aria-labelledby="prices-title">
      <div className={s.head}>
        <div>
          <span className="kicker">
            <Icon name="tag" size={14} />
          </span>
          <h2 id="prices-title" className="h2">
            What it costs
          </h2>
        </div>
        <p className="lead">{site.pricesIntro}</p>
      </div>

      <div className={s.table} role="table" aria-label="Prices">
        <div className={s.pillar} aria-hidden="true" />
        <div className={`${s.row} ${s.rowHead}`} role="row">
          <span role="columnheader">What you book</span>
          <span role="columnheader" className={s.colDetail}>
            What’s included
          </span>
          <span role="columnheader" className={s.price}>
            Price
          </span>
        </div>
        {site.services.map((v) => (
          <div className={s.row} role="row" key={v.name}>
            <span role="cell" className={s.name}>
              {v.name}
              <span className={s.detailMobile}>{v.detail}</span>
            </span>
            <span role="cell" className={s.colDetail}>
              {v.detail}
            </span>
            <span role="cell" className={s.price}>
              {v.price}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
