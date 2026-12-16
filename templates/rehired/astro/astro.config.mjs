// @ts-check
import sitemap from "@astrojs/sitemap"
import { defineConfig } from "astro/config"
import { site } from "./src/data/site"

export default defineConfig({ site: site.url, integrations: [sitemap()] })
