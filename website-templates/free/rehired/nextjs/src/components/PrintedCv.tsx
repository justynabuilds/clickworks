import { jobs, type Job } from "@/data/jobs"
import { site } from "@/data/site"
import { bracket, months, type Piece } from "@/lib/career"
import { work } from "@/lib/work"

const experience = jobs.filter((job) => !job.education)
const education = jobs.filter((job) => job.education)
const writing = work.filter((piece) => !piece.job)
const { before, inside, after } = bracket(site.availability)

/** The one page CV. It is only ever seen on paper: Download PDF, or Print in any browser. */
export default function PrintedCv() {
  return (
    <div className="cv">
      <div className="cv__head">
        <img src={site.photo} alt="" />
        <div>
          <p className="cv__name">{site.name}</p>
          <p className="cv__role">{site.role}, {site.city}</p>
        </div>
        <div className="cv__contact">
          <p>{site.email}</p>
          <p>{new URL(site.url).hostname}</p>
          <p className="cv__soft" hidden>For <span data-company="name" /></p>
        </div>
      </div>
      <div className="cv__part"><p>Profile</p><p className="cv__intro">{site.intro}</p></div>
      <div className="cv__part"><p>Experience</p><div>{experience.map((job) => <Entry key={job.id} job={job} />)}</div></div>
      {education.length > 0 && <div className="cv__part"><p>Education</p><div>{education.map((job) => <Entry key={job.id} job={job} />)}</div></div>}
      {writing.length > 0 && <div className="cv__part"><p>Writing</p><Pieces list={writing} /></div>}
      <div className="cv__part"><p>Availability</p><p>{before}<span data-company="owner">{inside}</span>{after}</p></div>
    </div>
  )
}

function Entry({ job }: { job: Job }) {
  const pieces = work.filter((piece) => piece.job === job.id)
  return (
    <div className="cv__job">
      <p className="cv__row cv__company"><span>{job.name}</span><span className="cv__soft">{months(job.start, job.end)}</span></p>
      <p className="cv__title">{job.role}</p>
      {job.story.map((text) => <p key={text}>{text}</p>)}
      {pieces.length > 0 && <Pieces list={pieces} />}
    </div>
  )
}

const Pieces = ({ list }: { list: Piece[] }) => (
  <ul>{list.map((piece) => <li key={piece.href} className="cv__row"><span>{piece.title}</span><span className="cv__soft">{piece.kind}, {piece.date.slice(0, 4)}</span></li>)}</ul>
)
