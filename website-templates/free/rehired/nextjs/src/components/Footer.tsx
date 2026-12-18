import { site } from "@/data/site"

export default function Footer() {
  const { note, link } = site.footer
  return (
    <footer className="footer column">
      <p className="t-meta">{note}</p>
      <p><a className="tick" href={link.href}>{link.label}</a></p>
    </footer>
  )
}
