import { career, type Rest } from "@/lib/career"
import { work } from "@/lib/work"

interface Props { rest?: Rest }

/** The drum is drawn by src/scripts/drum.ts from the list in data-career. */
export default function Drum({ rest }: Props) {
  return (
    <>
      <canvas className="light" aria-hidden="true" />
      <div className="drum" role="img" aria-label="A career printed round a turning drum, read through a small lens." data-career={JSON.stringify(career(work, rest))}>
        <canvas />
      </div>
    </>
  )
}
