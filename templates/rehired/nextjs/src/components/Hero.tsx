import { site } from "@/data/site"
import { bracket } from "@/lib/career"

const { before, inside, after } = bracket(site.headline)

export default function Hero() {
  return (
    <section className="hero column">
      <div className="hero__line">
        <h1 className="t-hero">{before}<span className="measured" data-company="name">{inside}</span>{after}</h1>
      </div>
      <p className="t-body">{site.intro}</p>
    </section>
  )
}
