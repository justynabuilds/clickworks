// Live opening status, worked out in the visitor's browser from the hours in site.ts,
// in the business's own time zone (so it is right for someone abroad too).
import { site } from "../data/site"

const toMin = (t: string) => {
  const [h, m] = t.split(".").map(Number)
  return h * 60 + (m || 0)
}

function now() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: site.timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date())
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? ""
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"))
  return { day, min: +get("hour") * 60 + +get("minute") }
}

export function status() {
  const { day, min } = now()
  const today = site.hours[day]
  if (today.open && min >= toMin(today.open) && min < toMin(today.close)) {
    return { open: true, day, short: `Open until ${today.close}`, lead: "I’m open until", time: today.close }
  }
  // Next opening: later today, or the next open day.
  for (let i = 0; i < 7; i++) {
    const d = (day + i) % 7, h = site.hours[d]
    if (!h.open || (i === 0 && min >= toMin(h.open))) continue
    const when = i === 0 ? "" : i === 1 ? " tomorrow" : ` ${h.long}`
    return { open: false, day, short: `Opens ${h.open}${when}`, lead: `I open${when} at`, time: h.open }
  }
  return { open: false, day, short: "Closed", lead: "I’m", time: "Closed" }
}

export function paintStatus() {
  const s = status()
  document.querySelectorAll<HTMLElement>("[data-status]").forEach(el => (el.textContent = s.short))
  document.querySelectorAll<HTMLElement>("[data-status-lead]").forEach(el => (el.textContent = s.lead))
  document.querySelectorAll<HTMLElement>("[data-status-time]").forEach(el => (el.textContent = s.time))
  document.querySelectorAll<HTMLElement>("[data-status-dot]").forEach(el => el.classList.toggle("is-closed", !s.open))
  document.querySelectorAll<HTMLElement>(`[data-day="${s.day}"]`).forEach(el => el.classList.add("is-today"))
}
