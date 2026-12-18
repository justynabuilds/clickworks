// The business card's layout, worked out while the site is built. Every size is in millimetres on a
// card 55 wide and 85 tall; src/styles/card.css turns them into pixels with --u.
import { address, site } from "../data/site"
import { qrPath } from "./qr"
import { start } from "./solid"
import { aboveBaseline, belowBaseline, fit, leftOf, widthOf } from "./type"

const WIDTH = 55
const MARGIN = 4.6
const ROOM = WIDTH - MARGIN * 2
/** Everything at the foot of the card sits on one baseline, this far from the edge. */
const FOOT = 5
const TEXT = 13 * (WIDTH / 274)
const SMALLEST = 2.15
const LEADING = 1.46

const mm = (n: number) => `calc(var(--u) * ${+n.toFixed(4)})`

/** Splits a name over two lines as evenly as its words allow. */
function splitName(name: string) {
  const words = name.trim().split(/\s+/)
  const ways = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length))
  return ways.sort((a, b) => longest(a) - longest(b))[0] ?? words
}

/** What a phone saves when it scans the card. */
const contact = ["BEGIN:VCARD", "VERSION:3.0", `N:${site.owner.split(" ").slice(1).join(" ")};${site.owner.split(" ")[0]};;;`, `FN:${site.owner}`, ...(site.business === site.owner ? [] : [`ORG:${site.business}`]), `TEL:${site.phoneIntl}`, `EMAIL:${site.email}`, "END:VCARD"].join("\r\n")

// The name: as large as its longer line allows, stacked up from the details below it.
const lines = splitName(site.business)
const nameSize = Math.min(...lines.map((line) => fit(line, 60 * (WIDTH / 274), 500, ROOM)))
const showOwner = site.owner.toLowerCase() !== site.business.toLowerCase()
const detailSize = Math.max(SMALLEST, Math.min(fit(site.phone, TEXT, 500, ROOM), fit(site.role, TEXT, 400, ROOM), showOwner ? fit(site.owner, TEXT, 500, ROOM) : TEXT))
const detailLines = (widthOf(site.tagline, 500) * detailSize > ROOM ? 2 : 1) + (showOwner ? 1 : 0) + 2
const nameFoot = FOOT + detailLines * detailSize * LEADING + 3.4
const backSize = Math.max(SMALLEST, Math.min(fit(site.phone, TEXT, 500, ROOM), fit(site.email, TEXT, 400, ROOM)))
const details = (size: number) => ({ bottom: mm(FOOT - belowBaseline(size, LEADING)), fontSize: mm(size) })
const [mailbox, domain] = site.email.split("@")

export const card = {
  ...start,
  label: `${site.business}. ${site.tagline}. ${showOwner ? `${site.owner}, ` : ""}${site.role}. ${site.phone}. ${site.email}. ${address}.`,
  name: lines.map((text, i) => ({
    text,
    style: { left: mm(MARGIN + leftOf(text, 500) * nameSize), bottom: mm(nameFoot + (lines.length - 1 - i) * nameSize * 0.98 - belowBaseline(nameSize, 1)), fontSize: mm(nameSize) },
  })),
  owner: showOwner ? site.owner : "",
  mailbox,
  domain: domain ?? "",
  statusStyle: { top: mm(MARGIN + 3.5 - aboveBaseline(TEXT, 1.2)), fontSize: mm(TEXT) },
  scanStyle: { fontSize: mm(TEXT * 1.31) },
  frontStyle: details(detailSize),
  backStyle: details(backSize),
  call: qrPath(`tel:${site.phoneIntl}`, "M"),
  save: qrPath(contact, "L"),
}
