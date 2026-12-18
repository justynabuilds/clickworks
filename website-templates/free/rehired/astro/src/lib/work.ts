import { getCollection } from "astro:content"
import type { Piece } from "./career"

/** Every piece, newest first. They are the Markdown files in src/content/work. */
export const work: Piece[] = (await getCollection("work"))
  .map(({ id, data }) => ({ ...data, href: `/work/${id}` }))
  .sort((a, b) => b.date.localeCompare(a.date) || a.href.localeCompare(b.href))
