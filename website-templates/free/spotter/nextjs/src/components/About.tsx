import { site } from "@/data/site"

const { about } = site

export default function About() {
  return (
    <section className="section about" aria-label={`About ${site.owner}`}>
      <div className="inner">
        <p className="about__text t-statement" data-rise="">{about.text}</p>
        <figure className="print" data-rise="" style={{ "--wait": "0.1s" }}>
          <div className="print__photo">
            <img src={about.photo.src} alt={about.photoAlt} width="2048" height="1365" loading="lazy" />
            <span className="print__sign" aria-hidden="true">{site.firstName}</span>
          </div>
          <figcaption className="t-caption"><span>{site.owner}</span><span className="soft">{site.role}</span></figcaption>
        </figure>
      </div>
    </section>
  )
}
