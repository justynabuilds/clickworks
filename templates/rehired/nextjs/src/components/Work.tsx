import { jobs } from "@/data/jobs"
import { work } from "@/lib/work"
import Job from "./Job"

export default function Work() {
  return (
    <section className="work column" id="work">
      {jobs.map((job) => <Job key={job.id} job={job} work={work.filter((piece) => piece.job === job.id)} />)}
    </section>
  )
}
