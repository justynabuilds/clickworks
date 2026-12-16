import { site } from "@/data/site"
import Icon from "./Icon"
import Stars from "./Stars"
import s from "./Reviews.module.css"

export default function Reviews() {
  return (
    <section id="reviews" className="section wrap" aria-labelledby="reviews-title">
      <div className={s.head}>
        <div>
          <span className="kicker">
            <Icon name="star" size={14} />
          </span>
          <h2 id="reviews-title" className="h2">
            What clients say
          </h2>
        </div>
        <a className={s.more} href={site.googleReviews}>
          Read all {site.rating.count} on Google
        </a>
      </div>

      <div className={s.grid}>
        <div className={`${s.score} rise`}>
          <p className={s.scoreNum}>{site.rating.score}</p>
          <div>
            <Stars size={18} />
            <p className={s.scoreFrom}>from {site.rating.count} Google reviews</p>
          </div>
        </div>
        {site.reviews.map((r) => (
          <figure className={`${s.review} paper-card rise`} key={r.name}>
            <blockquote className="h3">“{r.quote}”</blockquote>
            <figcaption className="small">
              {r.name} · {r.when}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
