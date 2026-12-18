import { site, tel } from "@/data/site"
import Icon from "@/components/Icon"

const links = [["Reviews", "/#reviews"], ["Prices", "/#prices"], ["Hours", "/#hours"], ["Questions", "/#faq"]]

export default function Nav() {
  return (
    <header className="nav">
      <nav className="nav__bar" aria-label="Main">
        <div className="nav__close" />
        <a className="nav__pill nav__brand" href="/">
          <span className="tile-mark"><Icon name="trade" size={19} /></span>
          {site.business}
        </a>
        <div className="nav__pill nav__links t-field">
          {links.map(([name, href]) => <a key={href} className="nav__link" href={href}>{name}</a>)}
          <button className="nav__menu t-field" type="button" aria-expanded="false" aria-controls="menu">Menu <Icon name="plus" size={14} /></button>
        </div>
        <div className="nav__pill nav__call t-field">
          <a className="link-quiet" href={tel}>{site.phone}</a>
          <a className="btn btn--ink btn--small" href="/#contact">Book a free consultation</a>
        </div>
        <div className="nav__pill nav__status"><p className="status" role="status" data-status="short" /></div>
        <div className="nav__panel" id="menu">
          {links.map(([name, href]) => <a key={href} className="t-tile" href={href}>{name}</a>)}
        </div>
      </nav>
    </header>
  )
}
