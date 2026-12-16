// Press the email address and it flies into the "To" line of a letter that unfolds where it was.
// The letter is in src/components/Letter.tsx. Drafts stay on the visitor's own device until they send.
import { after, all, calm, clamp, one } from "./tools"

const edge = 12 // the least space between the letter and the window
const widest = 520

/** A spring that glides in and settles with no bounce, written as a CSS curve. */
function spring(stiffness: number) {
  const speed = Math.sqrt(stiffness)
  const at = (t: number) => 1 - Math.exp(-speed * t) * (1 + speed * t)
  let seconds = 0
  while (1 - at(seconds) > 0.001) seconds += 0.01
  const points = Array.from({ length: 49 }, (_, i) => (i === 48 ? 1 : +at((i / 48) * seconds).toFixed(4)))
  return { ms: Math.round(seconds * 1000), ease: `linear(${points.join(", ")})` }
}
const inbox = {
  gmail: (to: string, subject: string, body: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`,
  outlook: (to: string, subject: string, body: string) => `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${subject}&body=${body}`,
  mail: (to: string, subject: string, body: string) => `mailto:${to}?subject=${subject}&body=${body}`,
}
const names = { gmail: "Gmail", outlook: "Outlook", mail: "your email" }
type App = keyof typeof inbox

const saved = {
  get: (key: string) => { try { return JSON.parse(localStorage.getItem(`letter:${key}`) ?? "null") } catch { return null } },
  set: (key: string, value: unknown) => { try { value === null ? localStorage.removeItem(`letter:${key}`) : localStorage.setItem(`letter:${key}`, JSON.stringify(value)) } catch {} },
}
const ago = (when: number) => {
  const hours = Math.round((Date.now() - when) / 3600000)
  const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
  return hours < 1 ? "a moment ago" : hours < 24 ? words.format(-hours, "hour") : words.format(-Math.round(hours / 24), "day")
}

export function letter(signal: AbortSignal) {
  const root = one(".letter")
  if (!root || !one(".email")) return
  const part = <T extends HTMLElement = HTMLElement>(name: string) => one<T>(`.letter__${name}`, root)!
  const address = part("address")
  const sheet = part("sheet")
  const beam = part("beam")
  const form = part<HTMLFormElement>("form")
  const copy = part("to")
  const time = part("time")
  const subject = part<HTMLInputElement>("subject")
  const message = part<HTMLTextAreaElement>("message")
  const note = part("note")
  const [write, ask] = all(".letter__row", root)
  const reply = one<HTMLInputElement>("input", ask)!
  const send = one<HTMLButtonElement>("[type=submit]", ask)!
  const said = one("[role=status]", root)!
  const topics = all<HTMLButtonElement>(".letter__topics button", root)
  const email = address.textContent!
  const { endpoint = "", timeZone = "", city = "", greeting = "" } = root.dataset

  let state: "rest" | "open" | "closing" = "rest"
  let link: HTMLElement
  let which = 0
  let up: number | null = null // the bottom edge, when the letter opens upwards
  let fly = { x: 0, y: 0, scale: 1 }
  let timers: number[] = []
  const later = (run: () => void, ms: number) => timers.push(window.setTimeout(run, ms))
  after(signal, () => timers.forEach(clearTimeout))

  // The loop shows copies of the page, so the address that was pressed may be one of those. They can
  // be made again while the letter is open: then it is the same one, found by its place.
  const links = () => all(".email")
  const from = () => (link.isConnected ? link : (link = links()[which] ?? links()[0]))
  const unmark = (name: string) => links().forEach((el) => el.removeAttribute(name))

  // ---------- what is written ----------
  const sentWords = one(".email__sent")!.textContent!
  const usualNote = note.textContent!
  const showNote = () => {
    const last = saved.get("sent")
    note.textContent = last ? `You wrote ${ago(last)}` : usualNote
    note.removeAttribute("data-tone")
  }
  const draft = saved.get("draft")
  subject.value = draft?.subject ?? ""
  message.value = draft?.message ?? ""
  reply.value = saved.get("me") ?? ""
  const chosen = () => topics.find((el) => el.ariaPressed === "true")
  const press = (topic?: HTMLElement) => topics.forEach((el) => (el.ariaPressed = String(el === topic)))
  press(topics[draft?.topic ?? -1])
  const written = () => {
    const text = message.value.trim()
    return text && text !== greeting ? text : ""
  }
  const keep = () => {
    saved.set("draft", subject.value || written() ? { subject: subject.value, message: message.value, topic: topics.indexOf(chosen()!) } : null)
    message.ariaInvalid = "false"
    if (note.dataset.tone) showNote()
  }
  const start = (topic?: HTMLElement) => `${greeting}\n\n${topic ? `${topic.dataset.start} ` : ""}`
  const pick = (topic: HTMLButtonElement) => {
    const was = chosen()
    // The opening words are swapped only until the visitor has written something of their own.
    if (!written() || (was && message.value.trim() === start(was).trim())) message.value = start(topic)
    if (!subject.value || subject.value === was?.dataset.subject) subject.value = topic.dataset.subject!
    press(topic)
    keep()
    fit()
    focusEnd()
  }
  const focusEnd = () => {
    message.focus({ preventScroll: true })
    message.setSelectionRange(message.value.length, message.value.length)
  }

  // ---------- size and place ----------
  const grow = () => {
    message.style.height = "auto"
    message.style.height = `${message.scrollHeight}px`
  }
  const spread = (top: number, height: number) => {
    const tall = Math.max(360, height * 1.7)
    Object.assign(beam.style, { left: `${-from().getBoundingClientRect().left}px`, width: `${document.documentElement.clientWidth}px`, height: `${tall}px`, top: `${top + height / 2 - tall / 2}px` })
  }
  const box = (left: number, top: number, width: number, height: number, radius: number, motion: string) => {
    Object.assign(sheet.style, { transition: motion, left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, borderRadius: `${radius}px` })
  }
  const fold = ({ ms, ease }: { ms: number; ease: string }, fade: string) => `${["left", "top", "width", "height", "border-radius"].map((x) => `${x} ${ms}ms ${ease}`).join(", ")}, opacity ${fade}`
  /** The letter follows what is written in it, and keeps its Send button on the screen. */
  const fit = (ms = 260) => {
    if (state !== "open") return
    grow()
    const height = form.offsetHeight
    const was = parseFloat(sheet.style.top)
    const base = root.getBoundingClientRect().top
    const top = Math.max(edge - base, Math.min(up === null ? was : up - height, innerHeight - edge - height - base))
    const motion = `${calm() ? 1 : ms}ms cubic-bezier(0.2, 0.9, 0.3, 1)`
    sheet.style.transition = `height ${motion}, top ${motion}`
    sheet.style.height = `${height}px`
    sheet.style.top = `${top}px`
    spread(top, height)
    if (top === was) return
    fly.y += top - was
    address.style.transition = `transform ${motion}`
    address.style.transform = `translate(${fly.x}px, ${fly.y}px) scale(${fly.scale})`
  }
  const plan = () => {
    const at = from().getBoundingClientRect()
    const width = Math.min(widest, innerWidth - edge * 2)
    form.style.width = `${width}px`
    grow()
    const height = form.offsetHeight
    let left = clamp((at.width - width) / 2, edge - at.left, innerWidth - edge - width - at.left)
    // Below the address if there is room, above it if not, and otherwise in the middle of the window.
    const below = Math.max(-20, edge - at.top)
    const above = Math.min(at.height + 20, innerHeight - edge - at.top) - height
    const fits = { below: at.top + below + height <= innerHeight - edge, above: at.top + above >= edge }
    let top = fits.below ? below : above
    up = !fits.below && fits.above ? at.height + 20 : null
    if (!fits.below && !fits.above) {
      top = Math.max(edge, Math.min(Math.max((innerHeight - height) / 2, edge), innerHeight - edge - height)) - at.top
      left = (innerWidth - width) / 2 - at.left
    }
    const slot = one("span", copy)!.getBoundingClientRect()
    const sheetAt = form.getBoundingClientRect()
    const scale = 15 / parseFloat(getComputedStyle(address).fontSize)
    fly = { x: left + slot.left - sheetAt.left, y: top + slot.top - sheetAt.top + (slot.height - address.offsetHeight * scale) / 2, scale }
    return { at, left, top, width, height }
  }

  // ---------- opening and closing ----------
  const still = { ms: 1, ease: "linear" }
  const opens = spring(200)
  const closes = spring(340)
  const open = (pressed: HTMLElement) => {
    timers.forEach(clearTimeout)
    timers = []
    link = pressed
    which = links().indexOf(pressed)
    const motion = calm() ? still : opens
    turn(write)
    showNote()
    if (!message.value.trim()) message.value = start()
    address.style.fontSize = getComputedStyle(link).fontSize
    const { left: x, top: y } = link.getBoundingClientRect()
    Object.assign(root.style, { left: `${x + scrollX}px`, top: `${y + scrollY}px` })
    root.dataset.state = "moving"
    tick()
    const { at, left, top, width, height } = plan()
    box(0, 0, at.width, at.height, 8, "none")
    Object.assign(sheet.style, { opacity: "0", transform: "" })
    Object.assign(address.style, { transition: "none", transform: "none", visibility: "" })
    Object.assign(form.style, { transition: "none", opacity: "0", transform: "translateY(6px)" })
    sheet.getBoundingClientRect()
    box(left, top, width, height, 4, fold(motion, "320ms ease"))
    sheet.style.opacity = "1"
    spread(top, height)
    Object.assign(address.style, { transition: `transform ${motion.ms}ms ${motion.ease}`, transform: `translate(${fly.x}px, ${fly.y}px) scale(${fly.scale})` })
    Object.assign(form.style, { transition: calm() ? "none" : "opacity 380ms ease 160ms, transform 700ms cubic-bezier(0.22, 1, 0.36, 1) 160ms", opacity: "1", transform: "none" })
    root.dataset.state = state = "open"
    link.dataset.open = ""
    later(() => (subject.value ? focusEnd() : subject.focus({ preventScroll: true })), calm() ? 0 : 260)
    // Then scroll just enough to show the whole letter.
    later(() => {
      const from = root.getBoundingClientRect().top + parseFloat(sheet.style.top)
      const past = from + height - (innerHeight - edge)
      const by = height <= innerHeight - edge * 2 && past > 0 ? past : from < edge ? from - edge : 0
      if (Math.abs(by) > 1) scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" })
    }, calm() ? 0 : 120)
  }
  const rest = () => {
    root.removeAttribute("data-state")
    state = "rest"
  }
  const close = () => {
    if (state !== "open") return
    root.dataset.state = state = "closing"
    const motion = calm() ? still : closes
    const { width, height } = from().getBoundingClientRect()
    Object.assign(form.style, { transition: "opacity 140ms ease, transform 200ms ease", opacity: "0", transform: "translateY(6px)" })
    box(0, 0, width, height, 8, fold(motion, "220ms ease 120ms"))
    sheet.style.opacity = "0"
    Object.assign(address.style, { transition: `transform ${motion.ms}ms ${motion.ease}`, transform: "none" })
    later(() => {
      rest()
      unmark("data-open")
      from().focus({ preventScroll: true })
    }, Math.max(motion.ms, 300))
  }
  /** The letter fades into the light, and the address says it has gone. */
  const gone = (words: string) => {
    root.dataset.state = state = "closing"
    for (const el of links()) one(".email__sent", el)!.textContent = words
    from().dataset.sent = ""
    unmark("data-open")
    address.style.visibility = "hidden"
    Object.assign(sheet.style, { transition: calm() ? "none" : "opacity 420ms ease, transform 640ms cubic-bezier(0.2, 0.8, 0.2, 1)", opacity: "0", transform: "translateY(8px)" })
    said.textContent = words
    saved.set("draft", null)
    later(() => from().focus({ preventScroll: true }), 60)
    later(() => {
      subject.value = message.value = ""
      press()
      rest()
    }, calm() ? 0 : 640)
    later(() => unmark("data-sent"), 1900)
  }

  // ---------- sending ----------
  const turn = (row: HTMLElement) => {
    write.inert = row !== write
    ask.inert = row !== ask
  }
  const shake = () => calm() || sheet.animate({ transform: ["none", "translateX(-6px)", "translateX(5px)", "translateX(-3px)", "none"] }, { duration: 360, easing: "ease-out" })
  const ready = () => {
    if (written()) return true
    message.ariaInvalid = "true"
    shake()
    focusEnd()
    return false
  }
  const hand = (app: App) => {
    if (!ready()) return
    const url = inbox[app](email, encodeURIComponent(subject.value.trim()), encodeURIComponent(message.value.trim()))
    if (app === "mail") location.href = url
    else window.open(url, "_blank", "noopener")
    gone(`Opened in ${names[app]}`)
  }
  const next = () => {
    if (!endpoint) return hand("mail")
    if (!ready()) return
    turn(ask)
    reply.focus({ preventScroll: true })
    reply.select()
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault()
    if (write.inert === false) return next()
    if (send.disabled) return
    const ok = reply.checkValidity()
    reply.ariaInvalid = String(!ok)
    if (!ok) {
      shake()
      return reply.focus()
    }
    saved.set("me", reply.value.trim())
    const words = one(".tick", send)!
    send.disabled = true
    send.dataset.busy = ""
    words.textContent = "Sending"
    try {
      if (endpoint === "demo") {
        await new Promise((done) => setTimeout(done, 700))
        console.info("Demo: set `endpoint` in src/data/site.ts to receive this.", Object.fromEntries(new FormData(form)))
      } else {
        const answer = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) })
        if (!answer.ok) throw new Error(String(answer.status))
      }
      saved.set("sent", Date.now())
      gone(sentWords)
    } catch {
      note.textContent = said.textContent = "Couldn’t send. Try again."
      note.dataset.tone = "bad"
      shake()
      turn(write)
      one("[data-next]", write)!.focus()
    } finally {
      send.disabled = false
      send.removeAttribute("data-busy")
      words.textContent = "Send"
    }
  }, { signal })

  // ---------- the address and the time ----------
  const tick = () => {
    if (time.dataset.tone) return
    time.textContent = `${new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date())} in ${city}`
  }
  const clock = setInterval(() => state === "open" && tick(), 20000)
  after(signal, () => clearInterval(clock))
  copy.addEventListener("click", async () => {
    const ok = await navigator.clipboard.writeText(email).then(() => true, () => false)
    copy.toggleAttribute("data-copied", ok)
    time.dataset.tone = ok ? "good" : "bad"
    time.textContent = said.textContent = ok ? "Copied" : "Couldn’t copy"
    later(() => {
      copy.removeAttribute("data-copied")
      time.removeAttribute("data-tone")
      tick()
    }, 1600)
  }, { signal })

  // ---------- pressing and typing ----------
  subject.addEventListener("input", keep, { signal })
  subject.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    focusEnd()
  }, { signal })
  message.addEventListener("input", () => {
    keep()
    fit(160)
  }, { signal })
  reply.addEventListener("input", () => (reply.ariaInvalid = "false"), { signal })
  root.addEventListener("click", (e) => {
    const button = (e.target as Element).closest("button")
    if (!button) return
    if (topics.includes(button)) pick(button)
    else if (button.dataset.app) hand(button.dataset.app as App)
    else if (button.dataset.next !== undefined) next()
  }, { signal })
  document.addEventListener("click", (e) => {
    const pressed = (e.target as Element).closest<HTMLElement>(".email")
    if (!pressed || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (state === "rest") open(pressed)
  }, { signal })
  document.addEventListener("pointerdown", (e) => {
    if (state === "open" && !sheet.contains(e.target as Node)) close()
  }, { signal, capture: true })
  let width = innerWidth
  addEventListener("resize", () => {
    // Phones resize as the address bar slides away. Only a new width counts.
    if (innerWidth !== width) close()
    width = innerWidth
  }, { signal })
  document.addEventListener("keydown", (e) => {
    if (state !== "open") return
    if (e.key === "Escape") {
      e.preventDefault()
      if (write.inert) {
        turn(write)
        message.focus()
      } else close()
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      form.requestSubmit()
    } else if (e.key === "Tab") {
      // The keyboard stays inside the open letter.
      const stops = all<HTMLButtonElement>("button, input, textarea", sheet).filter((el) => !el.disabled && !el.closest("[inert]"))
      const last = e.shiftKey ? stops[0] : stops[stops.length - 1]
      if (document.activeElement !== last && sheet.contains(document.activeElement)) return
      e.preventDefault()
      ;(e.shiftKey ? stops[stops.length - 1] : stops[0]).focus()
    }
  }, { signal })
}
