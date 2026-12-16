import { site, tel } from "@/data/site"

const { process } = site
const lines = process.steps.flatMap((step, i) => step.lines.map((line) => ({ ...line, step: i })))

export default function Process() {
  return (
    <section className="band process" aria-labelledby="process-title">
      <div className="panel panel--ink" data-rise="tall">
        <div className="inner">
          <div className="process__top">
            <h2 className="t-item" id="process-title">{process.title}</h2>
            <p className="t-small on-ink-soft">{process.note}</p>
          </div>
          <div className="player">
            <div className="player__lines">
              {lines.map((line, i) => (
                <div key={i} className={["player__line", line.who === "You" && "soft", i === 0 && "on"].filter(Boolean).join(" ")} data-step={line.step}>
                  <span className="player__who t-small">{line.who}</span>
                  <p className="player__words t-hero">{line.text}</p>
                </div>
              ))}
            </div>
            <div className="player__row">
              <button className="player__toggle" type="button" aria-label="Play" data-state="paused">
                <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" data-icon="pause"><rect x="4" y="3" width="3.6" height="12" rx="1.4" /><rect x="10.4" y="3" width="3.6" height="12" rx="1.4" /></svg>
                <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" data-icon="play"><path d="M5.2 3.3a1 1 0 0 1 1.5-.86l8 5.17a1.67 1.67 0 0 1 0 2.8l-8 5.15A1 1 0 0 1 5.2 14.7z" /></svg>
                <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon="again"><path d="M3.4 9a5.6 5.6 0 1 0 1.7-4L3.4 6.6M3.4 3v3.6H7" /></svg>
              </button>
              <canvas className="player__bars" tabIndex={0} role="slider" aria-label="Move through the process" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} />
              <ol className="player__points" style={{ "--shares": process.steps.map((step) => `${step.share}fr`).join(" ") }}>
                {process.steps.map((step, i) => (
                  <li key={step.title}>
                    <button className={i === 0 ? "player__point on" : "player__point"} type="button" data-share={step.share} data-sound={step.sound}>
                      <span className="t-small t-medium">{step.title}</span>
                      <span className="t-caption">{step.meta}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className="process__end"><a className="btn btn--line" href={tel}>Call {site.phone}</a></div>
        </div>
      </div>
    </section>
  )
}
