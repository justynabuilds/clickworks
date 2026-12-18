import type { Metadata } from "next"
import Page from "@/components/Page"

export const metadata: Metadata = { title: "Not found", description: "This page isn’t here." }

export default function NotFound() {
  return (
    <Page rest={{ reading: "404" }}>
      <section className="missing column">
        <p className="t-meta">404</p>
        <h1 className="t-missing">I’ve been all the way round the drum. This page isn’t on it.</h1>
        <p><a className="tick" href="/">Back to the CV</a></p>
      </section>
    </Page>
  )
}
