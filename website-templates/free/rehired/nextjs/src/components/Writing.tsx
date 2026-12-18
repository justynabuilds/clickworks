import { work } from "@/lib/work"
import WorkLink from "./WorkLink"

const writing = work.filter((piece) => !piece.job)

/** Anything that doesn't belong to a job. */
export default function Writing() {
  if (!writing.length) return null
  return (
    <section className="writing column" id="writing">
      <h2 className="t-title">Writing</h2>
      <ul>{writing.map((piece) => <WorkLink key={piece.href} piece={piece} note={piece.date.slice(0, 4)} />)}</ul>
    </section>
  )
}
