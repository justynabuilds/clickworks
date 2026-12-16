import Link from "next/link"
import { site, tel, address } from "@/data/site"
import { OpenSign } from "./Status"
import s from "./Footer.module.css"

export default function Footer() {
  return (
    <footer className={`panel panel--ink ${s.footer}`}>
      <div className="wrap">
        <p className={`lead ${s.footerLine}`}>{site.footerLine}</p>
        <a className={s.footerPhone} href={tel}>
          {site.phone}
        </a>

        <div className={s.footerCols}>
          <div>
            <p className={s.footerStrong}>{site.business}</p>
            <p>{address}</p>
            <p className={`${s.footerStrong} ${s.footerStatus}`}>
              <OpenSign />
            </p>
            <p>{site.credentials}</p>
          </div>
          <dl className={s.footerHours}>
            {site.hoursSummary.map(([d, h]) => (
              <div key={d}>
                <dt>{d}</dt>
                <dd>{h}</dd>
              </div>
            ))}
          </dl>
          <ul>
            <li>
              <a href={site.instagram}>Instagram</a>
            </li>
            <li>
              <a href={site.googleReviews}>Google reviews</a>
            </li>
          </ul>
          <ul>
            <li>
              <Link href="/privacy">Privacy policy</Link>
            </li>
            <li>
              <Link href="/cookies">Cookies</Link>
            </li>
            <li>
              <Link href="/terms">Terms</Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
