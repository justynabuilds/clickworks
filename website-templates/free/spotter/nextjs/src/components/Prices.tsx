import { site } from "@/data/site"
import Icon from "@/components/Icon"
import SectionTitle from "@/components/SectionTitle"

export default function Prices() {
  return (
    <section className="section prices" id="prices" aria-labelledby="prices-title">
      <div className="inner">
        <div className="intro" data-rise="">
          <SectionTitle icon="tag" id="prices-title">What it costs</SectionTitle>
          <p className="t-lede">{site.pricesIntro}</p>
        </div>
        <div className="prices__table" data-rise="tall" style={{ "--wait": "0.08s" }}>
          <div className="prices__column" />
          <div className="prices__head t-caption" aria-hidden="true"><p>What you book</p><p>What’s included</p><p>Price</p></div>
          <div className="prices__list">
            {site.services.map((service) => (
              <a key={service.name} className="price" href="/#contact" data-pick={service.pick}>
                <div className="price__name">
                  <span className="price__tick"><Icon name="check" size={12} /></span>
                  <h3 className="t-tile"><span>{service.name}</span></h3>
                </div>
                <p className="price__detail t-small">{service.detail}</p>
                <div className="price__cell"><p className="price__chip t-price">{service.price}</p></div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
