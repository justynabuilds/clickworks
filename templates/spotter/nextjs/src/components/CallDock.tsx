import Link from "next/link"
import { site, tel } from "@/data/site"
import s from "./CallDock.module.css"

/** Stays at the bottom of the screen on a phone. */
export default function CallDock() {
  return (
    <div className={s.dock} aria-label="Quick contact">
      <a className="btn btn--ink" href={tel}>
        Call {site.phone}
      </a>
      <Link className="btn btn--light" href="/#contact">
        Call me back
      </Link>
    </div>
  )
}
