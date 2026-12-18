import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

// Privacy, cookies and terms are plain Markdown files in src/content/legal.
const legal = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/legal" }),
  schema: z.object({
    title: z.string(),
    intro: z.string(),
    updated: z.string(),
    facts: z.array(z.object({ q: z.string(), a: z.string() })),
  }),
})

export const collections = { legal }
