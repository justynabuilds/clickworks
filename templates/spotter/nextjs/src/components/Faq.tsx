import { site } from "@/data/site"
import Icon from "./Icon"
import s from "./Faq.module.css"

export default function Faq() {
  return (
    <section id="faq" className={`section wrap ${s.faq}`} aria-labelledby="faq-title">
      <div className={s.faqIntro}>
        <span className="kicker">
          <Icon name="question" size={14} />
        </span>
        <h2 id="faq-title" className="h2">
          Questions
        </h2>
        <p className="lead">{site.faqIntro}</p>
      </div>

      <div>
        {site.faq.map((f, i) => (
          <details className={s.item} name="faq" open={i === 0} key={f.q}>
            <summary className={s.summary}>
              <span className={s.faqQ}>{f.q}</span>
              <span className={s.faqIcon} aria-hidden="true">
                <Icon name="plus" size={14} />
              </span>
            </summary>
            <p className={s.faqA}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
