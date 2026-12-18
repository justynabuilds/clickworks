// Everything that moves. Each part looks for its own elements and does nothing without them,
// and the page reads fine with none of it. `start` gives back a function that stops it all.
import { company } from "./company"
import { drum } from "./drum"
import { heading } from "./heading"
import { letter } from "./letter"
import { links } from "./links"
import { print } from "./print"

export function start() {
  const stop = new AbortController()
  for (const part of [company, heading, links, letter, print, drum]) part(stop.signal)
  return () => stop.abort()
}
