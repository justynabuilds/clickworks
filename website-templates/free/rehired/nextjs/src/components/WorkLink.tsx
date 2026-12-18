import type { Piece } from "@/lib/career"

interface Props { piece: Piece; note: string }

/** Pointing at one throws its cover into the drum's light. */
export default function WorkLink({ piece, note }: Props) {
  return (
    <li className="work-link">
      <a className="tick" href={piece.href} data-cover={piece.cover}>{piece.title}</a>
      <span className="t-meta">{note}</span>
    </li>
  )
}
