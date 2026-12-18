import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import matter from "gray-matter"
import { marked } from "marked"

// Privacy, cookies and terms are plain Markdown files in src/content/legal.
const folder = join(process.cwd(), "src/content/legal")

export interface LegalPage { title: string; intro: string; updated: string; facts: { q: string; a: string }[]; html: string }

export const legalPages = () => readdirSync(folder).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3))

export function legalPage(name: string): LegalPage {
  const { data, content } = matter(readFileSync(join(folder, `${name}.md`), "utf8"))
  return { ...(data as Omit<LegalPage, "html">), html: marked.parse(content, { async: false }) }
}
