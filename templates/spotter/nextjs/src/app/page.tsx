import About from "@/components/About"
import BeforeYouCall from "@/components/BeforeYouCall"
import Enquiry from "@/components/Enquiry"
import Hero from "@/components/Hero"
import Hours from "@/components/Hours"
import Prices from "@/components/Prices"
import Process from "@/components/Process"
import Questions from "@/components/Questions"
import Reviews from "@/components/Reviews"

export default function Home() {
  return (
    <>
      <Hero />
      <Reviews />
      <Prices />
      <About />
      <Process />
      <BeforeYouCall />
      <Hours />
      <Enquiry />
      <Questions />
    </>
  )
}
