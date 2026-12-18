import type { Job as Details } from "@/data/jobs"
import { years, type Piece } from "@/lib/career"
import WorkLink from "./WorkLink"

interface Props { job: Details; work: Piece[] }

export default function Job({ job, work }: Props) {
  return (
    <article className="job" data-job={job.id}>
      <header>
        <div className="job__title">
          <h2 className="t-title">{job.name}</h2>
          <p className="t-meta">{years(job.start, job.end)}</p>
        </div>
        <p className="t-meta">{job.role}</p>
      </header>
      <div className="job__story t-small">{job.story.map((text) => <p key={text}>{text}</p>)}</div>
      {work.length > 0 && <ul className="job__work">{work.map((piece) => <WorkLink key={piece.href} piece={piece} note={piece.kind} />)}</ul>}
    </article>
  )
}
