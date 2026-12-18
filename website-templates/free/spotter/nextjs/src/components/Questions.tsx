import { Fragment } from "react"
import { site } from "@/data/site"
import Icon from "@/components/Icon"
import SectionTitle from "@/components/SectionTitle"

export default function Questions() {
  return (
    <section className="section questions" id="faq" aria-labelledby="faq-title">
      <div className="inner">
        <div className="questions__intro" data-rise="">
          <SectionTitle icon="question" id="faq-title">Questions</SectionTitle>
          <p className="t-lede">{site.faqIntro}</p>
        </div>
        <div className="questions__list" data-rise="tall" style={{ "--wait": "0.08s" }}>
          {site.faq.map((item, i) => (
            <Fragment key={item.q}>
              <h3 data-rise="tall">
                <button className="question t-question" type="button" aria-expanded={i === 0 ? "true" : "false"} aria-controls={`answer-${i}`}>
                  <span>{item.q}</span>
                  <span className="question__chip"><Icon name="plus" size={16} /></span>
                </button>
              </h3>
              <div className="answer" id={`answer-${i}`} data-open={i === 0 ? "" : undefined}><p className="t-lede" data-rise={i === 0 ? "tall" : undefined}>{item.a}</p></div>
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  )
}
