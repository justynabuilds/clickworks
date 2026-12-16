"use client"

import Link from "next/link"
import { useRef } from "react"
import { site, tel } from "@/data/site"
import Icon from "./Icon"
import Logo from "./Logo"
import s from "./Nav.module.css"

const links = [
  ["Reviews", "/#reviews"],
  ["Prices", "/#prices"],
  ["Hours", "/#hours"],
  ["Questions", "/#faq"],
]

export default function Nav() {
  const menu = useRef<HTMLDivElement>(null)
  return (
    <header className={s.nav}>
      <div className={`${s.navRow} wrap`}>
        <Link className={`${s.pill} ${s.pillBrand}`} href="/" aria-label={`${site.business}, home`}>
          <Logo size={30} />
          <span>{site.business}</span>
        </Link>

        <nav className={`${s.pill} ${s.pillLinks}`} aria-label="Sections">
          {links.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>

        <div className={`${s.pill} ${s.pillCta}`}>
          <a className={s.navPhone} href={tel}>
            {site.phone}
          </a>
          <Link className={`btn btn--ink ${s.navBook}`} href="/#contact">
            Book a free consultation
          </Link>
        </div>

        <button className={`${s.pill} ${s.navMenu}`} popoverTarget="menu" aria-label="Open menu">
          Menu <Icon name="plus" size={14} />
        </button>
      </div>

      <div id="menu" className={s.menu} popover="auto" ref={menu}>
        {links.map(([label, href]) => (
          <Link key={href} href={href} onClick={() => menu.current?.hidePopover()}>
            {label}
          </Link>
        ))}
        <a className="btn btn--ink" href={tel}>
          Call {site.phone}
        </a>
      </div>
    </header>
  )
}
