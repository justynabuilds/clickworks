import type { Metadata } from "next"

export const metadata: Metadata = { title: "Page not found", description: "This page isn’t here." }

export default function NotFound() {
  return (
    <section className="missing">
      <div className="panel panel--ink">
        <div className="inner">
          <div className="missing__words">
            <h1 className="t-hero">This page isn’t here</h1>
            <p className="t-body on-ink-soft">The address may have changed, or the link was typed wrong. Everything is on the home page.</p>
            <a className="btn btn--line" href="/">Back home</a>
          </div>
          <p className="missing__number" aria-hidden="true">404</p>
        </div>
      </div>
    </section>
  )
}
