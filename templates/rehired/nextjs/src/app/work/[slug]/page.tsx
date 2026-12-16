import type { Metadata } from "next"
import Page from "@/components/Page"
import { piece, slugs } from "@/lib/work"

interface Props { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => slugs().map((slug) => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, summary, cover } = piece((await params).slug)
  return { title, description: summary, openGraph: { type: "article", title, description: summary, ...(cover && { images: cover }) } }
}

export default async function Work({ params }: Props) {
  const { title, summary, kind, date, cover, alt, html } = piece((await params).slug)
  return (
    <Page rest={{ month: date, title }}>
      <article className="piece column">
        <p><a className="tick" href="/">Back to the CV</a></p>
        <header>
          <p className="t-meta">{kind} · {date.slice(0, 4)}</p>
          <h1 className="t-page">{title}</h1>
          <p className="t-lead">{summary}</p>
        </header>
        {cover && <img src={cover} alt={alt} width={1680} height={1120} fetchPriority="high" />}
        <div className="story t-body" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    </Page>
  )
}
