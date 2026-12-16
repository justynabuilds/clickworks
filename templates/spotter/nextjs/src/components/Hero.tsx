import Image from "next/image"
import { site, tel, address } from "@/data/site"
import { svg } from "@/lib/svg"
import BusinessCard from "./BusinessCard"
import Logo from "./Logo"
import Stars from "./Stars"
import { OpenSign } from "./Status"
import s from "./Hero.module.css"

export default function Hero() {
  const words = site.business.split(" ")
  return (
    <section className={`${s.hero} panel`} aria-labelledby="hero-title">
      <Image className={s.heroPhoto} src={site.hero.photo} alt="" preload sizes="100vw" />
      <div className={s.heroShade} aria-hidden="true" />

      <div className={`${s.heroGrid} wrap`}>
        <div className={s.heroIntro}>
          <h1 id="hero-title" className="display">
            {site.hero.title}
          </h1>
          <a className={`btn btn--light ${s.heroCall}`} href={tel}>
            Call {site.phone}
          </a>
        </div>

        <div className={s.heroCardSlot}>
          <BusinessCard
            front={
              <>
                <span className={s.faceTop}>
                  <Logo size={26} tile={false} className={s.faceLogo} />
                  <span className={s.faceStatus}>
                    <OpenSign />
                  </span>
                </span>
                <span className={s.faceName}>
                  {words.slice(0, -1).join(" ")}
                  <br />
                  {words.at(-1)}
                </span>
                <span className={s.faceLines}>
                  <span className={s.strong}>{site.tagline}</span>
                  <span className={s.strong}>{site.owner}</span>
                  <span>{site.role}</span>
                  <span>{site.phone}</span>
                </span>
              </>
            }
            back={
              <>
                <span className={s.faceScan}>Scan to call</span>
                <span className={s.faceQr} dangerouslySetInnerHTML={svg("qr")} />
                <span className={`${s.faceLines} ${s.faceLinesBack}`}>
                  <span className={s.strong}>{site.phone}</span>
                  <span>{site.email}</span>
                  <span>{address}</span>
                </span>
              </>
            }
          />
          <a className={`btn btn--light ${s.heroSave}`} href="/contact.vcf" download>
            Save to your phone
          </a>
        </div>

        <p className={s.heroHint} aria-hidden="true">
          Turn the card over
        </p>

        <figure className={s.heroReview}>
          <blockquote>“{site.heroReview.quote}”</blockquote>
          <figcaption>
            {site.heroReview.name} · {site.heroReview.when}
          </figcaption>
          <a className={s.heroRating} href={site.googleReviews}>
            <Stars size={16} />
            <span>
              {site.rating.score} from {site.rating.count} Google reviews
            </span>
          </a>
        </figure>
      </div>
    </section>
  )
}
