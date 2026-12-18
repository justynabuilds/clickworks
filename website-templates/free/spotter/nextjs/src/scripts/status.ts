// Open or closed, today's bar in the week, and holidays. Checked again every minute.
import { after, all, clock } from "./tools"

export function status(signal: AbortSignal) {
  const { show, shut, add, words } = clock()
  const days = all("[data-day]")
  const closed: { from: string; to?: string; note?: string }[] = JSON.parse(all("[data-closed]")[0]?.dataset.closed || "[]")
  const say = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text)

  const update = () => {
    const now = show()
    for (const el of all("[data-status]:not(html)")) say(el, el.dataset.status === "short" ? now.short : now.line)

    // Each column is that weekday's next date, so a holiday this week reads Closed.
    for (const el of days) {
      const day = Number(el.dataset.day)
      const today = day === now.day
      el.toggleAttribute("data-today", today)
      el.toggleAttribute("data-shut", !clock().week[day] || shut(add(now.date, (day - now.day + 7) % 7)))
      say(el.firstElementChild as HTMLElement, today ? "Today" : clock().names[day].day)
    }

    // The nearest holiday, from four weeks before it starts until it ends.
    const next = closed.filter((c) => (c.to || c.from) >= now.date && c.from <= add(now.date, 28)).sort((a, b) => (a.from < b.from ? -1 : 1))[0]
    for (const el of all("[data-closed]")) {
      el.hidden = !next
      if (next) say(el, `Closed ${words(next.from, "long")}${next.to && next.to !== next.from ? ` to ${words(next.to, "long")}` : ""}${next.note ? `. ${next.note}` : ""}`)
    }
    dispatchEvent(new Event("minute"))
  }
  update()
  const timer = setInterval(update, 60_000)
  after(signal, () => clearInterval(timer))
}
