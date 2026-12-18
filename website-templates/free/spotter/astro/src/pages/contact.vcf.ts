// "Save to your phone": a contact card file, generated at build time from site.ts.
import type { APIRoute } from "astro"
import { site } from "../data/site"

export const GET: APIRoute = () => {
  const [first, ...rest] = site.owner.split(" ")
  const vcf = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${rest.join(" ")};${first};;;`,
    `FN:${site.owner}`,
    `ORG:${site.business}`,
    `TITLE:${site.role}`,
    `TEL;TYPE=CELL,VOICE:${site.phoneIntl}`,
    `EMAIL;TYPE=INTERNET:${site.email}`,
    `ADR;TYPE=WORK:;;${site.street};${site.city};;${site.postcode};United Kingdom`,
    `URL:${site.url}`,
    "END:VCARD",
  ].join("\r\n")
  return new Response(vcf, { headers: { "Content-Type": "text/vcard; charset=utf-8" } })
}
