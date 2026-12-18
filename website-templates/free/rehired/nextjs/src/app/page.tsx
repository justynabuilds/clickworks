import Contact from "@/components/Contact"
import Hero from "@/components/Hero"
import Letter from "@/components/Letter"
import Page from "@/components/Page"
import Work from "@/components/Work"
import Writing from "@/components/Writing"

export default function Home() {
  return (
    <>
      <Page>
        <Hero />
        <Work />
        <Writing />
        <Contact />
      </Page>
      <Letter />
    </>
  )
}
