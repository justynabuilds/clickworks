// Opening hours: when the business is open, and how that reads. It all comes from `hours`,
// `closedDates` and `timeZone` in src/data/site.ts.
import { site } from "../data/site"

type Span = [from: number, to: number] | null

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(".").map(Number)
  return hours * 60 + (minutes || 0)
}
export const toTime = (minutes: number) => `${Math.floor(minutes / 60)}.${String(minutes % 60).padStart(2, "0")}`

/** Minutes past midnight for each day, Sunday first. A closed day is null. */
export const week: Span[] = site.hours.map((h) => (h.open && h.close ? [toMinutes(h.open), toMinutes(h.close)] : null))

/** Monday first, the way people read a week. */
export const weekdays = [1, 2, 3, 4, 5, 6, 0]

/** Days in a row with the same hours share a line, such as Mon–Fri 6.00–20.00. */
export const weekSummary = weekdays.reduce<{ days: string; hours: string; first: string }[]>((rows, d) => {
  const span = week[d]
  const hours = span ? `${toTime(span[0])}–${toTime(span[1])}` : "Closed"
  const last = rows.at(-1)
  const day = site.hours[d].day
  if (last?.hours === hours) last.days = `${last.first}–${day}`
  else rows.push({ days: day, first: day, hours })
  return rows
}, [])

/** Where each day's bar starts and how long it is, in percent of the longest day. */
const open = week.filter((span) => span !== null)
const first = Math.min(...open.map((span) => span[0]))
const length = Math.max(...open.map((span) => span[1])) - first
export const bar = (span: NonNullable<Span>) => ({ from: ((span[0] - first) / length) * 100, long: ((span[1] - span[0]) / length) * 100 })

// This runs in the visitor's browser before the page is drawn, so "Open until 20.00" is right in
// the first frame. It works in the business's own time zone, so it is also right for someone abroad.
// The other scripts ask it for the time again every minute.
const clock = String.raw`
function (week, names, closed, timeZone) {
  var root = document.documentElement;
  root.classList.add("js");
  var two = function (n) { return (n < 10 ? "0" : "") + n };
  var time = function (m) { return Math.floor(m / 60) + "." + two(m % 60) };
  var add = function (date, days) { var d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10) };
  var words = function (date, style) { return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: style, timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")) };
  var shut = function (date) { return closed.some(function (c) { return date >= c.from && date <= (c.to || c.from) }) };
  var spotter = window.spotter = { week: week, names: names, time: time, add: add, words: words, shut: shut };

  spotter.now = function () {
    var parts = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value });
    var date = parts.year + "-" + parts.month + "-" + parts.day;
    var day = new Date(date + "T12:00:00Z").getUTCDay();
    var minutes = parts.hour * 60 + +parts.minute;
    var today = shut(date) ? null : week[day];
    var now = { date: date, day: day, minutes: minutes, today: today, open: !!today && minutes >= today[0] && minutes < today[1], line: "Closed", short: "Closed" };
    if (now.open) now.line = now.short = "Open until " + time(today[1]);
    else if (today && minutes < today[0]) now.line = now.short = "Opens today at " + time(today[0]);
    else for (var i = 1; i < 120; i++) {
      var d = (day + i) % 7, on = add(date, i);
      if (!week[d] || shut(on)) continue;
      now.line = "Opens " + (i === 1 ? "tomorrow" : i < 7 ? names[d].long : words(on, "long")) + " at " + time(week[d][0]);
      now.short = "Opens " + (i === 1 ? "tomorrow" : i < 7 ? names[d].day : words(on, "short")) + " at " + time(week[d][0]);
      break;
    }
    return now;
  };
  spotter.show = function () {
    var now = spotter.now();
    root.dataset.status = now.open ? "open" : "closed";
    root.style.setProperty("--status", JSON.stringify(now.line));
    root.style.setProperty("--status-short", JSON.stringify(now.short));
    return now;
  };
  spotter.show();
}`

const names = site.hours.map(({ day, long }) => ({ day, long }))
/** Goes in the head of every page. */
export const clockScript = `(${clock})(${[week, names, site.closedDates, site.timeZone].map((v) => JSON.stringify(v)).join(", ")})`
