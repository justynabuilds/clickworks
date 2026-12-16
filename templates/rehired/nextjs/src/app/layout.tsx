import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import "@/styles/all.css"
import Motion from "@/components/Motion"
import { site } from "@/data/site"

const sans = localFont({ src: "../fonts/instrument-sans-400.woff2", weight: "400", variable: "--font-sans" })

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} · ${site.role}`, template: `%s · ${site.name}` },
  description: site.description,
  openGraph: { type: "website", locale: "en_GB", siteName: site.name },
  twitter: { card: "summary_large_image" },
}
export const viewport: Viewport = { width: "device-width", initialScale: 1 }

// Lets the styles know there is JavaScript before anything is drawn.
const ready = `document.documentElement.classList.add("js")`

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={sans.variable} data-theme={site.theme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ready }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {children}
        <Motion />
      </body>
    </html>
  )
}
