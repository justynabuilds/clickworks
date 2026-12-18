// The three step enquiry. The first question and the details are in the page already; the days and
// times come from the opening hours. Every answer is kept in a hidden field, so whatever receives
// the form gets plain, readable names.
import { after, all, clock, one, type Now } from "./tools"

interface Day { in: number; hours: [number, number]; label: string; date: string; say: string }
interface Part { key: string; label: string; from: number; to: number; say: string; today: string }

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function form(signal: AbortSignal) {
  const root = one(".form")
  const form = one<HTMLFormElement>(".form form")
  if (!root || !form) return
  const { week, names, time, add, words, shut, show } = clock()
  const steps = all(".form__step", root)
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement
  const part = (name: string) => one(`.form__${name}`, root)!
  const choices = all<HTMLButtonElement>(".form__choices .option", root)
  const replies = all<HTMLButtonElement>(".form__replies .option", root)
  const send = part("foot").querySelector("button")!
  const note = part("note")
  const usualNote = note.textContent

  let step = 0
  let sent = false
  let when: { day?: number; part?: string } = {}
  let now: Now
  let days: Day[] = []
  let timer = 0
  after(signal, () => clearTimeout(timer))

  const press = (list: HTMLElement[], picked?: HTMLElement) => list.forEach((el) => el.setAttribute("aria-pressed", String(el === picked)))
  const go = (next: number, focus = true) => {
    step = next
    root.dataset.step = String(step)
    steps.forEach((el, i) => {
      el.toggleAttribute("data-on", i === step)
      el.inert = i !== step
    })
    one("[data-count]", root)!.textContent = `Step ${step + 1} of ${steps.length}`
    if (focus) one(".form__question", steps[step])!.focus({ preventScroll: true })
  }
  // A short pause, so the picked answer registers before the next question.
  const next = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => go(step + 1), 180)
  }
  const pick = (answer: string) => {
    field("Interested in").value = answer
    press(choices, choices.find((el) => el.value === answer))
  }

  // The next four days the business is open, skipping holidays and a day that is nearly over.
  const openDays = () => {
    const list: Day[] = []
    for (let i = 0; i < 60 && list.length < 4; i++) {
      const date = add(now.date, i)
      const day = (now.day + i) % 7
      const hours = week[day]
      if (!hours || shut(date) || (i === 0 && now.minutes >= hours[1] - 30)) continue
      list.push({
        in: i, hours, date: words(date, "short"),
        label: ["Today", "Tomorrow"][i] ?? names[day].day,
        say: ["", "tomorrow"][i] ?? `on ${names[day].long}${i > 6 ? ` ${words(date, "long")}` : ""}`,
      })
    }
    return list
  }
  const partsOf = ({ in: ahead, hours: [open, close] }: Day) => {
    const start = ahead ? 0 : Math.ceil(now.minutes / 30) * 30
    const parts: Part[] = [
      { key: "am", label: "Morning", from: open, to: Math.min(close, 720), say: "in the morning", today: "this morning" },
      { key: "pm", label: "Afternoon", from: Math.max(open, 720), to: Math.min(close, 1020), say: "in the afternoon", today: "this afternoon" },
      { key: "eve", label: "Evening", from: Math.max(open, 1020), to: close, say: "in the evening", today: "this evening" },
    ]
    return parts.filter((p) => p.to - p.from >= 30 && p.to > start + 15).map((p) => ({ ...p, from: Math.max(p.from, start) }))
  }
  const option = (label: string, detail: string, pressed: boolean, value: string) => {
    const el = document.createElement("button")
    el.type = "button"
    el.className = "option"
    el.value = value
    el.setAttribute("aria-pressed", String(pressed))
    el.append(Object.assign(document.createElement("b"), { textContent: label }), Object.assign(document.createElement("small"), { textContent: detail }))
    return el
  }
  const soonest = () => {
    const first = days[0]
    if (now.open && now.minutes < now.today![1] - 15) return { say: "as soon as I can", detail: `I’m open until ${time(now.today![1])}` }
    if (!first) return { say: "as soon as I can", detail: "" }
    const day = first.in ? first.say.replace(/^on /, "") : "today"
    return { say: `first thing ${day}`, detail: `From ${time(first.hours[0])}, ${day}` }
  }

  const drawDays = () => {
    const soon = when.part === "soon"
    const day = days.find((d) => d.in === when.day)
    const had = root.contains(document.activeElement) ? (document.activeElement as HTMLButtonElement) : null
    const from = had?.parentElement
    part("soon").replaceChildren(option("As soon as you can", soonest().detail, soon, "soon"))
    part("days").replaceChildren(...days.map((d) => option(d.label, d.date, d === day, String(d.in))))
    part("times").toggleAttribute("data-off", !day)
    // Before a day is picked the first one's times hold the space, unseen.
    part("times").replaceChildren(...(days.length ? partsOf(day ?? days[0]) : []).map((p) => option(p.label, `${time(p.from)} – ${time(p.to)}`, !!day && p.key === when.part, p.key)))
    if (had?.classList.contains("option")) all<HTMLButtonElement>(".option", from!).find((el) => el.value === had.value)?.focus()
    const chosen = day && partsOf(day).find((p) => p.key === when.part)
    field("When").value = soon ? "As soon as you can" : day ? `${day.label} ${day.date}${chosen ? `, ${chosen.label}` : ""}` : ""
  }
  const update = () => {
    now = show()
    days = openDays()
    drawDays()
    // Beside the form: when someone can call.
    const line = one("[data-open-line]")
    const at = one("[data-open-time]")
    const first = days[0]
    if (!line || !at) return
    const open = now.open && now.minutes < now.today![1] - 15
    line.textContent = open ? "I’m open until" : first ? capital(`${first.in ? first.say : "today"} from`) : ""
    at.textContent = open ? time(now.today![1]) : first ? time(first.hours[0]) : ""
    // Puts the first digit on the margin by its ink.
    const ctx = document.createElement("canvas").getContext("2d")!
    const style = getComputedStyle(at)
    ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`
    at.style.marginLeft = `${ctx.measureText(at.textContent.charAt(0)).actualBoundingBoxLeft / 100}em`
  }
  addEventListener("minute", update, { signal })
  document.fonts.ready.then(() => signal.aborted || update())

  root.addEventListener("click", (e) => {
    const el = (e.target as Element).closest("button")
    const group = el?.parentElement
    if (!el) return
    if (el.matches(".form__return")) return go(Math.max(0, step - 1))
    if (!el.matches(".option")) return
    if (group!.matches(".form__choices")) {
      pick(el.value)
      next()
    } else if (group!.matches(".form__replies")) {
      press(replies, el)
      field("Reply by").value = el.value
      send.textContent = el.dataset.send!
    } else if (group!.matches(".form__days")) {
      when = { day: Number(el.value) }
      drawDays()
    } else {
      when = group!.matches(".form__soon") ? { part: "soon" } : { ...when, part: el.value }
      drawDays()
      next()
    }
  }, { signal })

  // Pressing a price opens the form with that answer already picked.
  for (const el of all("[data-pick]")) {
    el.addEventListener("click", (e) => {
      e.preventDefault()
      if (!sent) {
        pick(el.dataset.pick!)
        go(1, false)
      }
      root.scrollIntoView({ block: "center" })
    }, { signal })
  }

  // The call buttons at the bottom of a phone step aside while someone types.
  const typing = (yes: boolean) => document.documentElement.classList.toggle("is-typing", yes)
  const isField = (el: EventTarget | null) => (el as Element).matches('input:not([type="checkbox"]), textarea')
  root.addEventListener("focusin", (e) => isField(e.target) && typing(true), { signal })
  root.addEventListener("focusout", (e) => isField(e.target) && typing(false), { signal })
  after(signal, () => typing(false))

  const problems: Record<string, () => boolean> = {
    Name: () => !field("Name").value.trim(),
    Phone: () => field("Phone").value.replace(/\D/g, "").length < 7,
    Postcode: () => !field("Postcode").value.trim(),
    Agreed: () => !field("Agreed").checked,
  }
  // The label itself says what is missing.
  const mark = (name: string, wrong: boolean) => {
    const input = field(name)
    const label = input.labels![0].querySelector<HTMLElement>("[data-wrong-text]") ?? input.labels![0]
    label.dataset.text ??= label.textContent!
    label.textContent = wrong ? label.dataset.wrongText! : label.dataset.text
    input.closest("[data-field]")!.toggleAttribute("data-wrong", wrong)
    input.setAttribute("aria-invalid", String(wrong))
  }
  form.noValidate = true
  form.addEventListener("input", (e) => {
    const { name } = e.target as HTMLInputElement
    if (name in problems) mark(name, false)
  }, { signal })

  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    if (sent || send.disabled) return
    if (step < steps.length - 1) return go(step + 1)
    const wrong = Object.keys(problems).filter((name) => problems[name]())
    for (const name of Object.keys(problems)) mark(name, wrong.includes(name))
    if (wrong.length) return field(wrong[0]).focus()

    const label = send.textContent
    send.disabled = true
    send.textContent = "Sending"
    note.removeAttribute("data-failed")
    note.textContent = usualNote
    try {
      if (form.dataset.demo === undefined) {
        const answer = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        if (!answer.ok) throw new Error(String(answer.status))
      } else console.info("Demo: set formEndpoint in src/data/site.ts to receive this.", Object.fromEntries(new FormData(form)))
      thank()
    } catch {
      note.dataset.failed = ""
      note.textContent = note.dataset.fail!
    } finally {
      send.disabled = false
      send.textContent = label
    }
  }, { signal })

  const thank = () => {
    sent = true
    const day = days.find((d) => d.in === when.day)
    const chosen = day && partsOf(day).find((p) => p.key === when.part)
    const at = when.part === "soon" ? soonest().say : chosen ? (day.in ? `${day.say} ${chosen.say}` : chosen.today) : ""
    const reply = replies.find((el) => el.getAttribute("aria-pressed") === "true")!
    const [title, detail] = all(".form__thanks p", root)
    title.textContent = `Thanks, ${field("Name").value.trim().split(" ")[0]}.`
    detail.textContent = `${reply.dataset.say}${at && ` ${at}`}, on ${field("Phone").value.trim()}.`
    const answers = [field("Interested in").value, when.part === "soon" ? "As soon as you can" : day ? `${day.label}${chosen ? ` · ${chosen.label}` : ""}` : ""]
    part("answers").replaceChildren(...answers.filter(Boolean).map((text) => Object.assign(document.createElement("span"), { textContent: text })))
    root.toggleAttribute("data-sent", true)
    one(".form__front", root)!.inert = true
    const back = one(".form__back", root)!
    back.inert = false
    title.focus({ preventScroll: true })
  }
  go(0, false)
}
