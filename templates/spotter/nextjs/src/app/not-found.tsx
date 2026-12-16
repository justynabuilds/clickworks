import type { Metadata } from "next"
import Link from "next/link"
import { site, tel } from "@/data/site"
import s from "./not-found.module.css"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <section className={`wrap ${s.missing}`}>
      <p className="small">404</p>
      <h1 className="display">This page isn’t here.</h1>
      <p className="lead">It may have moved. Everything you need is on the home page, or call me on {site.phone}.</p>
      <div className={s.missingActions}>
        <Link className="btn btn--ink" href="/">
          Go to the home page
        </Link>
        <a className="btn btn--light" href={tel}>
          Call {site.phone}
        </a>
      </div>
    </section>
  )
}
