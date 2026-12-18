import { address, site, tel } from "@/data/site"
import { weekSummary } from "@/lib/clock"

export default function Footer() {
  return (
    <footer className="footer">
      <div className="panel panel--ink" data-rise="tall">
        <div className="inner">
          <div className="footer__closing">
            <p className="t-lede">{site.footerLine}</p>
            <p className="footer__number"><a className="link-on-ink" href={tel} data-fit="">{site.phone}</a></p>
          </div>
          <div className="footer__columns">
            <div>
              <p className="footer__name">{site.business}</p>
              <p>{address}</p>
              <p className="status" role="status" data-status="" />
              <p>{site.credentials}</p>
            </div>
            <div className="week">{weekSummary.map((row) => <div key={row.days}><span>{row.days}</span><span>{row.hours}</span></div>)}</div>
            <ul>
              <li><a className="link-soft" href={site.instagram} target="_blank" rel="noopener">Instagram</a></li>
              <li><a className="link-soft" href={site.googleReviews} target="_blank" rel="noopener">Google reviews</a></li>
            </ul>
            <ul>
              <li><a className="link-soft" href="/privacy">Privacy policy</a></li>
              <li><a className="link-soft" href="/cookies">Cookies</a></li>
              <li><a className="link-soft" href="/terms">Terms</a></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  )
}
