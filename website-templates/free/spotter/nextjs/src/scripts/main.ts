// Everything that moves. Each part looks for its own elements and does nothing without them,
// and the page reads fine with none of it. `start` gives back a function that stops it all.
import { card } from "./card"
import { fit } from "./fit"
import { form } from "./form"
import { nav } from "./nav"
import { process } from "./process"
import { questions } from "./questions"
import { rise } from "./rise"
import { status } from "./status"

export function start() {
  const stop = new AbortController()
  for (const part of [status, rise, nav, card, process, questions, form, fit]) part(stop.signal)
  return () => stop.abort()
}
