import type { Metadata } from "next"
import About from "@/components/About"
import BeforeYouCall from "@/components/BeforeYouCall"
import Booking from "@/components/Booking"
import Faq from "@/components/Faq"
import Hero from "@/components/Hero"
import Prices from "@/components/Prices"
import Process from "@/components/Process"
import Reviews from "@/components/Reviews"
import Visit from "@/components/Visit"

export const metadata: Metadata = { alternates: { canonical: "/" } }

// Delete a line to remove a section, or move it to change the order.
export default function Home() {
  return (
    <>
      <Hero />
      <Reviews />
      <Prices />
      <About />
      <Process />
      <BeforeYouCall />
      <Visit />
      <Booking />
      <Faq />
    </>
  )
}
