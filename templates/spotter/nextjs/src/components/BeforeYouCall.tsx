import { site, address } from "@/data/site"
import { svg } from "@/lib/svg"
import Icon from "./Icon"
import Logo from "./Logo"
import { OpenSign } from "./Status"
import s from "./BeforeYouCall.module.css"

export default function BeforeYouCall() {
  return (
    <section className="section wrap" aria-labelledby="before-title">
      <div className={s.head}>
        <div>
          <span className="kicker">
            <Icon name="phone-call" size={14} />
          </span>
          <h2 id="before-title" className="h2">
            Before you call
          </h2>
        </div>
        <p className="lead">Three things people ask first.</p>
      </div>

      <div className={s.cards}>
        <article className={`${s.card} rise`}>
          <h3 className="h3">Are you qualified?</h3>
          <a className={`${s.visual} paper-card ${s.cert}`} href={site.qualified.registerUrl} aria-label={`Check ${site.owner} on the ${site.qualified.org} register`}>
            <span className={s.certOrg}>{site.qualified.org}</span>
            <span className={s.certSeal} dangerouslySetInnerHTML={svg("seal")} />
            <span className={s.certName}>{site.owner}</span>
            <span className={s.certMeta}>
              <b>No. {site.qualified.number}</b> {site.role}
            </span>
            <span className={s.certArrow}>
              <Icon name="arrow-up-right" size={12} />
            </span>
          </a>
          <p className="body">{site.qualified.body}</p>
        </article>

        <article className={`${s.card} rise`}>
          <h3 className="h3">Where do you train people?</h3>
          <div className={`${s.visual} paper-card`} role="img" aria-label={`Map around ${address}`}>
            <span className={s.mapSvg} dangerouslySetInnerHTML={svg("map")} />
            {site.where.areas.map((a) => (
              <span className={s.mapArea} style={{ left: `${a.x}%`, top: `${a.y}%` }} key={a.name}>
                {a.name}
              </span>
            ))}
            <span className={s.mapPin}>
              <Logo size={34} />
              <span className={s.mapTail} />
              <span className={s.mapCode}>{site.postcode}</span>
            </span>
          </div>
          <p className="body">{site.where.body}</p>
        </article>

        <article className={`${s.card} rise`}>
          <h3 className="h3">When can we train?</h3>
          <div className={`${s.visual} paper-card ${s.when}`}>
            <span className={s.whenStatus}>
              <OpenSign />
            </span>
            <dl className={s.whenHours}>
              {site.hoursSummary.map(([d, h]) => (
                <div key={d}>
                  <dt>{d}</dt>
                  <dd>{h}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="body">{site.visit.hintBody}</p>
        </article>
      </div>
    </section>
  )
}
