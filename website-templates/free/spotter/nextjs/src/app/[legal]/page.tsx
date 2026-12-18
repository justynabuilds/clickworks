import type { Metadata } from "next"
import { legalPage, legalPages } from "@/lib/legal"

type Props = { params: Promise<{ legal: string }> }

// One page for each file in src/content/legal. Any other address is the "not here" page.
export const dynamicParams = false
export const generateStaticParams = () => legalPages().map((legal) => ({ legal }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { legal } = await params
  const { title, intro } = legalPage(legal)
  return { title, description: intro, alternates: { canonical: `/${legal}` } }
}

export default async function Legal({ params }: Props) {
  const { title, intro, updated, facts, html } = legalPage((await params).legal)
  return (
    <>
      <section className="legal-head">
        <div className="inner">
          <h1 className="t-hero">{title}</h1>
          <div>
            <p className="t-lede">{intro}</p>
            <p className="t-small soft">Last updated {updated}</p>
          </div>
        </div>
      </section>
      <section className="legal-short" aria-label="In short">
        <div className="panel">
          <dl className="inner">
            {facts.map((fact) => (
              <div key={fact.q}>
                <dt className="t-small t-medium soft">{fact.q}</dt>
                <dd className="t-item">{fact.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="legal-text">
        <div className="inner" dangerouslySetInnerHTML={{ __html: html }} />
      </section>
    </>
  )
}
