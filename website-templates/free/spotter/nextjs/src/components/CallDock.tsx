import { site, tel } from "@/data/site"

export default function CallDock() {
  return (
    <>
      <div className="fade" aria-hidden="true"><i /><i /><i /><b></b></div>
      <div className="dock">
        <a className="btn btn--ink btn--small" href={tel}>Call {site.phone}</a>
        <a className="btn btn--line btn--small" href="/#contact">Call me back</a>
      </div>
    </>
  )
}
