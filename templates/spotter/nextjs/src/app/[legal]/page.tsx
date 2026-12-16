import type { Metadata } from "next"
import { legalPage, legalPages } from "@/lib/legal"
import s from "./legal.module.css"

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
      <section className={`wrap ${s.legalHead}`}>
        <h1 className={`h2 ${s.legalTitle}`}>{title}</h1>
        <div>
          <p className="lead">{intro}</p>
          <p className={`small ${s.legalUpdated}`}>Last updated {updated}</p>
        </div>
      </section>

      <section className={`panel panel--soft ${s.facts}`} aria-label="In short">
        <dl className={`wrap ${s.factsGrid}`}>
          {facts.map((f) => (
            <div key={f.q}>
              <dt className="small">{f.q}</dt>
              <dd>{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <article className={`wrap ${s.prose}`} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  )
}
