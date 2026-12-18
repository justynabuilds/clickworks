// What the drum needs to know, worked out from jobs.ts, the work and site.ts.
import { jobs } from "../data/jobs"
import { site } from "../data/site"

/** One file from src/content/work. Without a `job` it is listed under Writing. */
export interface Piece { href: string; title: string; summary: string; kind: string; date: string; job?: string; cover?: string; alt?: string }

/** Where the drum stops on a page that isn't the CV: on a month, or on the space for the next job. */
export interface Rest { month?: string; title?: string; reading?: string }

export interface Career {
  jobs: { id: string; name: string; start: string; end?: string; work: { title: string; month: string; href: string }[] }[]
  next: { from: string; title: string; note: string; months: number }
  loop: boolean
  rest?: Rest
}

const month = (key: string, style: "long" | "short") => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-US", { month: style, year: "numeric", timeZone: "UTC" })

export const career = (work: Piece[], rest?: Rest): Career => ({
  jobs: jobs.map(({ id, name, start, end }) => ({ id, name, start, end, work: work.filter((w) => w.job === id).map((w) => ({ title: w.title, month: w.date, href: w.href })) })),
  next: { ...site.next, note: `From ${month(site.next.from, "long")}` },
  loop: site.loop,
  rest,
})

/** "2023 to 2026", or "2023 to now". */
export const years = (start: string, end?: string) => `${start.slice(0, 4)} to ${end ? end.slice(0, 4) : "now"}`
/** "Mar 2023 – Oct 2026", for the PDF. */
export const months = (start: string, end?: string) => `${month(start, "short")} – ${end ? month(end, "short") : "now"}`
/** The words before, inside and after the [square brackets]. */
export const bracket = (text: string) => {
  const [, before, inside, after] = text.match(/^([^[]*)\[([^\]]*)\](.*)$/s) ?? [null, text, "", ""]
  return { before, inside, after }
}
