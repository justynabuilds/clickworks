import { icon, type IconName } from "@/lib/icons"

interface Props { name: IconName; size: number; className?: string }

export default function Icon({ name, size, className }: Props) {
  const { line, solid, weight = 1.5 } = icon(name)
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path d={line} stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
      {solid && <path d={solid} fill="currentColor" />}
    </svg>
  )
}
