// A link ending in ?for=Company Name puts that name in the headline, on the drum, above the email
// address, in the title and on the PDF. It is kept while the visitor looks round the site.
import { all, note } from "./tools"

const clean = (text: string) => text.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40)

export function companyName() {
  const asked = new URLSearchParams(location.search).get("for")
  if (asked !== null) note.set("company", clean(asked))
  return note.get("company") || clean(asked ?? "")
}

export function company(signal: AbortSignal) {
  const name = companyName()
  if (!name) return
  const owner = name + (/s$/i.test(name) ? "’" : "’s")
  for (const el of all("[data-company]")) {
    el.textContent = el.dataset.company === "owner" ? owner : name
    el.closest("[hidden]")?.removeAttribute("hidden")
  }

  // Next.js writes the title again as the page wakes up, so this puts the name back.
  const title = () => {
    const full = `${document.title.split(" · for ")[0]} · for ${name}`
    if (document.title !== full) document.title = full
  }
  title()
  const watch = new MutationObserver(title)
  watch.observe(document.head, { subtree: true, childList: true, characterData: true })
  signal.addEventListener("abort", () => watch.disconnect())
}
