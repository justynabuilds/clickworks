import type { ReactNode } from "react"
import type { Rest } from "@/lib/career"
import Drum from "./Drum"
import Footer from "./Footer"
import PrintedCv from "./PrintedCv"
import TopBar from "./TopBar"

interface Props { rest?: Rest; children: ReactNode }

/** Every page: the drum on the left, the words beside it, and the CV that prints. `rest` holds the drum still. */
export default function Page({ rest, children }: Props) {
  return (
    <>
      <Drum rest={rest} />
      <div className="page">
        <TopBar />
        <main id="main">{children}</main>
        <Footer />
      </div>
      <PrintedCv />
    </>
  )
}
