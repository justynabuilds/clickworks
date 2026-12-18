// "Save to your phone": a contact card file, made from site.ts when the site is built.
import { site } from "@/data/site"

export const dynamic = "force-static"

export function GET() {
  const [first, ...rest] = site.owner.split(" ")
  const card = [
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
  return new Response(card, { headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="contact.vcf"' } })
}
