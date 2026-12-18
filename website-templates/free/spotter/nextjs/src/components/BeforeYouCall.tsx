import { site } from "@/data/site"
import { weekSummary } from "@/lib/clock"
import Icon from "@/components/Icon"
import SectionTitle from "@/components/SectionTitle"
import { drawing } from "@/lib/drawing"

const { qualified, visit, where } = site

export default function BeforeYouCall() {
  return (
    <section className="section before" aria-labelledby="before-title">
      <div className="inner">
        <div className="intro" data-rise="">
          <SectionTitle icon="phone" id="before-title">Before you call</SectionTitle>
          <p className="t-lede">Three things people ask first.</p>
        </div>
        <div className="before__tiles">
          <div className="tile" data-rise="">
            <h3 className="t-tile">Are you qualified?</h3>
            <div className="tile__drawing">
              <a className="slip certificate" href={qualified.registerUrl} target="_blank" rel="noopener">
                <span className="certificate__ring" dangerouslySetInnerHTML={drawing("ring")} />
                <span className="certificate__seal"><Icon name="seal" size={60} /></span>
                <span className="certificate__by">{qualified.org}</span>
                <span className="certificate__name">{site.owner}</span>
                <span className="certificate__line"><b>No. {qualified.number}</b> <span>{site.role}</span></span>
                <span className="certificate__arrow"><Icon name="arrow" size={15} /></span>
              </a>
            </div>
            <p className="t-small">{qualified.body}</p>
          </div>
          <div className="tile" data-rise="" style={{ "--wait": "0.08s" }}>
            <h3 className="t-tile">Where do you train people?</h3>
            <div className="tile__drawing">
              <a className="slip map" href={site.mapsUrl} target="_blank" rel="noopener" aria-label={`${site.postcode} on the map`}>
                <span className="map__drawing" dangerouslySetInnerHTML={drawing("map")} />
                <span className="map__fold" />
                {where.areas.map((area) => <span key={area.name} className="map__area" style={{ left: `${area.x}%`, top: `${area.y}px` }}>{area.name}</span>)}
                <span className="map__pin">
                  <span className="tile-mark"><Icon name="trade" size={21} /></span>
                  <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M0 0h10L5 6Z" fill="var(--ink)" /></svg>
                </span>
                <span className="map__code">{site.postcode}</span>
              </a>
            </div>
            <p className="t-small">{where.body}</p>
          </div>
          <div className="tile" data-rise="" style={{ "--wait": "0.16s" }}>
            <h3 className="t-tile">When can we train?</h3>
            <div className="tile__drawing">
              <div className="slip hours-card">
                <p className="status" role="status" data-status="" />
                <div className="week">{weekSummary.map((row) => <div key={row.days}><span>{row.days}</span><span>{row.hours}</span></div>)}</div>
              </div>
            </div>
            <p className="t-small">{visit.hintBody}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
