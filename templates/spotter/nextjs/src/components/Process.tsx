import { site } from "@/data/site"
import ProcessPlayer from "./ProcessPlayer"

// Each line plays for a time that depends on its length, like a real voice note.
const steps = site.process.steps.map((s, i) => {
  const lines = s.lines.map((l) => ({ ...l, dur: 1.4 + l.text.length * 0.035 }))
  return { ...s, lines, dur: lines.reduce((a, l) => a + l.dur, 0), voice: i < site.process.steps.length - 1 }
})

// Speech-like bar heights: syllable bursts with pauses. Seeded, so every build looks the same.
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const bars = steps.map((s) =>
  Array.from({ length: Math.round(s.dur * 11) }, (_, i) => {
    const word = Math.sin(i * 0.55 + rand()) * 0.5 + 0.5
    const pause = rand() < 0.12 ? 0.15 : 1
    return Math.round(6 + 50 * word * pause * (0.45 + rand() * 0.55))
  }),
)

export default function Process() {
  return <ProcessPlayer steps={steps.map((s, i) => ({ ...s, bars: bars[i] }))} />
}
