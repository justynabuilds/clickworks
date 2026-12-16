import type { Metadata, Viewport } from "next"
import { Nothing_You_Could_Do, Rethink_Sans } from "next/font/google"
import type { ReactNode } from "react"
import "@/styles/all.css"
import { site } from "@/data/site"
import CallDock from "@/components/CallDock"
import Footer from "@/components/Footer"
import Motion from "@/components/Motion"
import Nav from "@/components/Nav"
import { clockScript } from "@/lib/clock"

const rethink = Rethink_Sans({ subsets: ["latin"], variable: "--font-rethink" })
const hand = Nothing_You_Could_Do({ subsets: ["latin"], weight: "400", variable: "--font-hand", preload: false })

const title = `${site.business} · ${site.tagline}`
const description = `${site.business}: ${site.tagline.toLowerCase()}. ${site.rating.score} from ${site.rating.count} Google reviews. Free consultation, call ${site.phone}.`

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: title, template: `%s · ${site.business}` },
  description,
  openGraph: { type: "website", locale: "en_GB", siteName: site.business },
  twitter: { card: "summary_large_image" },
}
export const viewport: Viewport = { themeColor: "#1e4d3b" }

// Tells Google the opening hours, address, phone and rating.
const time = (t: string) => t.replace(".", ":").padStart(5, "0")
const schema = {
  "@context": "https://schema.org",
  "@type": "HealthClub",
  name: site.business,
  image: new URL(site.hero.photo.src, site.url).href,
  url: site.url,
  telephone: site.phoneIntl,
  email: site.email,
  address: { "@type": "PostalAddress", streetAddress: site.street, addressLocality: site.city, postalCode: site.postcode, addressCountry: "GB" },
  openingHoursSpecification: site.hours.filter((h) => h.open).map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.long, opens: time(h.open), closes: time(h.close) })),
  aggregateRating: { "@type": "AggregateRating", ratingValue: site.rating.score, reviewCount: site.rating.count },
  priceRange: "££",
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${rethink.variable} ${hand.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: clockScript }} />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
        <a className="sr-only" href="#main">Skip to content</a>
        <Nav />
        <main id="main">{children}</main>
        <Footer />
        <CallDock />
        <Motion />
      </body>
    </html>
  )
}
