import Image from "next/image"
import { site } from "@/data/site"
import s from "./About.module.css"

export default function About() {
  return (
    <section className={`section wrap ${s.about}`} aria-label={`About ${site.owner}`}>
      <p className={s.aboutText}>{site.about.text}</p>
      <figure className={`${s.print} rise`}>
        <div className={s.printPhoto}>
          {/* the photo is wider than its frame, so it's asked for larger than the frame is */}
          <Image src={site.about.photo} alt={site.about.photoAlt} sizes="760px" />
          <span className={s.printSign} aria-hidden="true">
            {site.firstName}
          </span>
        </div>
        <figcaption>
          <span>{site.owner}</span>
          <span>{site.role}</span>
        </figcaption>
      </figure>
    </section>
  )
}
