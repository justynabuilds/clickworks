import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

// Each piece of work is a Markdown file in src/content/work. Its name is its address.
const work = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/work" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    kind: z.string(),
    date: z.string(),
    job: z.string().optional(),
    cover: z.string().optional(),
    alt: z.string().optional(),
  }),
})

export const collections = { work }
