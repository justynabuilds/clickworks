import { site } from "@/data/site"

export default function TopBar() {
  return (
    <header className="top column">
      <a className="top__who" href="/">
        <img src={site.photo} alt="" width={24} height={24} />
        <span>{site.name}</span>
        <span className="top__role t-meta">{site.role}</span>
      </a>
      <button className="tick" type="button" data-print="" aria-label="Download PDF"><span className="top__long">Download </span>PDF</button>
    </header>
  )
}
