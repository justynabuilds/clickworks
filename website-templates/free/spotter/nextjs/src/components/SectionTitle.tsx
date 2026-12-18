import type { ReactNode } from "react"
import type { IconName } from "@/lib/icons"
import Icon from "@/components/Icon"

interface Props { icon: IconName; id?: string; children: ReactNode }

export default function SectionTitle({ icon, id, children }: Props) {
  return (
    <div className="title">
      <span className="title__chip"><Icon name={icon} size={15} /></span>
      <h2 className="t-section" id={id}>{children}</h2>
    </div>
  )
}
