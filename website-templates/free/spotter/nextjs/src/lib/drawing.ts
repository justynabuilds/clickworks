import { readFileSync } from "node:fs"
import { join } from "node:path"

/** A drawing from src/assets, put straight into the page while the site is being built. */
export const drawing = (name: string) => ({ __html: readFileSync(join(process.cwd(), "src/assets", `${name}.svg`), "utf8") })
