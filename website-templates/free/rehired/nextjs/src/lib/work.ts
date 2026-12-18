import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import matter from "gray-matter"
import { marked } from "marked"
import type { Piece } from "./career"

// Each piece of work is a Markdown file in src/content/work. Its name is its address.
const folder = join(process.cwd(), "src/content/work")

export function piece(slug: string): Piece & { html: string } {
  const { data, content } = matter(readFileSync(join(folder, `${slug}.md`), "utf8"))
  return { ...(data as Omit<Piece, "href">), href: `/work/${slug}`, html: marked.parse(content, { async: false }) }
}

export const slugs = () => readdirSync(folder).filter((file) => file.endsWith(".md")).map((file) => file.slice(0, -3))

/** Every piece, newest first. */
export const work: Piece[] = slugs().map(piece).sort((a, b) => b.date.localeCompare(a.date))
