import { site, tel } from "@/data/site"
import BusinessCard from "@/components/BusinessCard"
import Stars from "@/components/Stars"

const { hero, heroReview: review, rating } = site

export default function Hero() {
  return (
    <section className="hero">
      <div className="hero__stage">
        <img className="hero__photo" src={hero.photo.src} alt={hero.photoAlt} width="2048" height="1365" fetchPriority="high" />
        <div className="hero__shade" />
        <div className="hero__shade hero__shade--low" />
        <div className="hero__inner">
          <div className="hero__words">
            <div className="hero__title" data-rise="now" style={{ "--wait": "0.05s" }}>
              <h1 className="t-hero">{hero.title}</h1>
              <a className="btn btn--line" href={tel}>Call {site.phone}</a>
            </div>
            <div className="hero__turn" data-rise="now" style={{ "--wait": "0.2s" }}>
              <button className="btn btn--text" type="button" data-turn-card="">Turn the card over</button>
            </div>
          </div>
          <div className="hero__card" data-rise="now" style={{ "--wait": "0.12s" }}>
            <BusinessCard />
            <div className="hero__ground" aria-hidden="true"><i /><i /></div>
            <a className="btn btn--line hero__save" href="/contact.vcf" download data-save-card="">Save to your phone</a>
          </div>
          <div className="hero__proof" data-rise="now" style={{ "--wait": "0.2s" }}>
            <figure className="hero__review">
              <blockquote className="t-tile">“{review.quote}”</blockquote>
              <figcaption className="who t-caption"><span>{review.name}</span><span aria-hidden="true">·</span><span>{review.when}</span></figcaption>
              <div className="hero__rating">
                <Stars />
                <a className="link-on-ink t-small t-medium" href={site.googleReviews} target="_blank" rel="noopener">{rating.score} from {rating.count} Google reviews</a>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  )
}
