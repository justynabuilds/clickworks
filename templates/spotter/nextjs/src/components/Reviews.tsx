import { site } from "@/data/site"
import SectionTitle from "@/components/SectionTitle"
import Stars from "@/components/Stars"

const { rating, reviews } = site

export default function Reviews() {
  return (
    <section className="section reviews" id="reviews" aria-labelledby="reviews-title">
      <div className="inner">
        <div className="reviews__head" data-rise="">
          <SectionTitle icon="star" id="reviews-title">What clients say</SectionTitle>
          <a className="link t-small" href={site.googleReviews} target="_blank" rel="noopener">Read all {rating.count} on Google</a>
        </div>
        <div className="reviews__row">
          <div data-rise="">
            <div className="rating">
              <p className="t-display">{rating.score}</p>
              <div>
                <Stars />
                <p className="t-caption">from {rating.count} Google reviews</p>
              </div>
            </div>
          </div>
          {reviews.map((review, i) => (
            <div key={review.name} data-rise="" style={{ "--wait": `${(i + 1) * 0.08}s` }}>
              <figure className="review">
                <blockquote className="t-tile">“{review.quote}”</blockquote>
                <figcaption className="who t-caption"><span>{review.name}</span><span aria-hidden="true">·</span><span>{review.when}</span></figcaption>
              </figure>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
