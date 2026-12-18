// Opening hours in the business's own time zone: open or closed right now, and when that changes.

type Range = [string, string]
export type WeekHours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", Range[] | null>>

export interface FoldedMapStatus {
  open: boolean
  soon: boolean
  /** The next change: days from today, its time "HH:MM" and minutes until it. null when there's none in two weeks. */
  next: { days: number; time: string; in: number } | null
}

// Day 0 of the epoch was a Thursday, so a day index maps to its weekday with (day + 4) % 7.
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const
export const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + (m || 0)
}
const pad = (n: number) => String(n).padStart(2, "0")
const formats = new Map<string, Intl.DateTimeFormat>()

/** The wall clock in a time zone, as minutes since 1970-01-01 00:00 on that zone's calendar. */
export function wall(date: Date, timeZone?: string) {
  const k = timeZone ?? ""
  let f = formats.get(k)
  if (!f) formats.set(k, (f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })))
  const p: Record<string, string> = {}
  for (const part of f.formatToParts(date)) p[part.type] = part.value
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) / 6e4
}

/** Whether the business is open at `date`, and when that next changes. Pure, so it works on a server too.
 * Every range from yesterday to two weeks ahead is laid on one line and touching ranges are joined, so a night
 * that runs past midnight reads as one stretch. */
export function openStatus(hours: WeekHours, date: Date = new Date(), timeZone?: string, soonMinutes = 30): FoldedMapStatus {
  const now = wall(date, timeZone)
  const today = Math.floor(now / 1440)
  const list: number[][] = []
  for (let day = today - 1; day <= today + 14; day++) {
    for (const [from, to] of hours[DAYS[(day + 4) % 7]] ?? []) {
      const start = day * 1440 + mins(from)
      let end = day * 1440 + mins(to)
      if (end <= start) end += 1440
      list.push([start, end])
    }
  }
  list.sort((a, b) => a[0] - b[0])
  const merged: number[][] = []
  for (const s of list) {
    const last = merged[merged.length - 1]
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1])
    else merged.push(s)
  }
  const current = merged.find(([s, e]) => s <= now && now < e)
  // open around the clock: the stretch runs off the end of the two weeks, so there's no change to name
  const at = current ? (current[1] >= (today + 14) * 1440 ? undefined : current[1]) : merged.find(([s]) => s > now)?.[0]
  return {
    open: !!current,
    soon: !!current && at !== undefined && at - now <= soonMinutes,
    next: at === undefined ? null : { days: Math.floor(at / 1440) - today, time: `${pad(Math.floor((at % 1440) / 60))}:${pad(at % 60)}`, in: at - now },
  }
}
