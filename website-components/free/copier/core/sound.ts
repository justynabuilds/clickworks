// Sound: one short, warm, round tone, made live with Web Audio, the same in every Clickworks component. What happens is
// told by when the taps fall, how firm they are and how close together. Nothing plays before a real press.
let audio: AudioContext | null = null

const voice = { out: null as GainNode | null, due: [] as number[], tired: 0 }

/** Gets the sound ready. Only ever from a real press, or once there has been one. */
const warm = () => {
  const AC = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  try {
    audio ??= new AC()
  } catch {
    return
  }
  if (audio.state !== "running") void audio.resume().catch(() => {})
  if (voice.out) return
  voice.out = audio.createGain()
  voice.out.gain.value = 0.48
  voice.out.connect(audio.destination)
}

// How a tap dies away: quick at first, then a long, smooth settle.
const DYING = Array.from({ length: 128 }, (_, i) => {
  let a = 0,
    b = 1
  for (let n = 0; n < 24; n++) {
    const t = (a + b) / 2
    if (((1.6 * t - 1.2) * t + 0.6) * t < i / 127) a = t
    else b = t
  }
  return i === 127 ? 0 : (1 - (3 - 2 * a) * a * a) ** 2.2
})

/** One tap. w: how firm, 0 to 1. at: seconds from now. pan: left to right, -1 to 1. out: letting go. dull: it can't, or it's wrong. */
type Tap = { w: number; at?: number; pan?: number; out?: boolean; dull?: boolean }

const bead = ({ w: firm, at = 0, pan = 0, out, dull }: Tap) => {
  if (!audio || !voice.out) return
  const t = audio.currentTime + 0.003 + at,
    w = Math.min(1, Math.max(0, firm)) * (out ? 0.62 : 1),
    close = w > 0.58 || dull ? 0.03 : 0.05
  // closer together than this they melt into a buzz, so a fast pull skips some; a firm one gets through
  if (voice.due.some((d) => Math.abs(t - d) < close)) return
  // many in a row step back, so a long pull stays pleasant
  voice.tired *= Math.exp(-Math.max(0, t - Math.max(-9, ...voice.due)) / 0.5)
  const loud = (0.1 + 0.33 * w) * (0.95 + Math.random() * 0.1) * (1 - 0.45 * Math.min(1, voice.tired / 6) * (1 - w)),
    long = 0.082 * (dull ? 0.7 : 0.8 + 0.5 * w),
    up = t + (out ? 0.009 : 0.004),
    soft = audio.createBiquadFilter(),
    side = audio.createStereoPanner()
  voice.tired = Math.min(6, voice.tired + 1)
  voice.due = [...voice.due.slice(-11), t]
  soft.type = "lowpass"
  // firmer is a little brighter too, the way a real touch is
  soft.frequency.value = 950 * (dull ? 0.7 : 0.8 + 0.4 * w)
  soft.Q.value = 0.5
  side.pan.value = Math.min(1, Math.max(-1, pan)) * 0.3
  soft.connect(side).connect(voice.out)
  for (const [times, much, share] of [
    [1, 1, 1],
    [2, 0.12, 0.5],
    [3, 0.03, 0.5],
  ]) {
    const o = audio.createOscillator(),
      g = audio.createGain()
    o.frequency.value = 415 * times
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(loud * much, up)
    g.gain.setValueCurveAtTime(Float32Array.from(DYING, (y) => y * loud * much), up, long * share)
    o.connect(g).connect(soft)
    o.start(t)
    o.stop(up + long * share + 0.02)
  }
}

/** It worked. */
const done = () => {
  bead({ w: 0.45 })
  bead({ w: 0.78, at: 0.085 })
}

export type Sfx = {
  key: () => void
  scan: (seconds: number) => void
  feed: () => void
  lidUp: () => void
  lidDown: () => void
  paper: () => void
  settle: () => void
  copied: () => void
}

export function createSound(opts: { enabled: () => boolean; haptics: () => boolean; later: (f: () => void, ms: number) => void }) {
  /** Starts (or resumes) the sound. Call it from a user gesture. */
  const wake = () => {
    if (opts.enabled()) warm()
  }
  const play = (make: () => void) => {
    if (!opts.enabled()) return
    warm()
    make()
  }
  const buzz = (ms: number) => {
    if (!opts.haptics()) return
    try {
      navigator.vibrate?.(ms)
    } catch {}
  }

  const sfx: Sfx = {
    key: () => { play(() => bead({ w: 0.52 })); buzz(8) },
    // the lamp crossing the glass: even, light taps, a little firmer towards the end
    scan: (seconds) => play(() => {
      const n = Math.max(1, Math.round(seconds / 0.16))
      for (let i = 1; i < n; i++) bead({ w: 0.08 + 0.16 * (i / n), at: (i / n) * seconds, pan: (i / n) * 2 - 1 })
    }),
    feed: () => play(() => { [0.1, 0.14, 0.18].forEach((w, i) => bead({ w, at: 0.08 + i * 0.12 })); bead({ w: 0.44, at: 0.55 }) }),
    lidUp: () => play(() => bead({ w: 0.44, out: true })),
    lidDown: () => { play(() => bead({ w: 0.68, at: 0.42 })); opts.later(() => { if (opts.enabled()) buzz(12) }, 420) },
    paper: () => play(() => bead({ w: 0.18 })),
    settle: () => { play(() => bead({ w: 0.46 })); buzz(6) },
    copied: () => { play(done); buzz(14) },
  }

  return { wake, sfx }
}
