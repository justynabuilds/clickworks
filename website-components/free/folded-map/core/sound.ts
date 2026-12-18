// Dry paper, a pat as it lands and a pen, made live with Web Audio, no files. Nothing can play before the visitor's
// first press.

let ac: AudioContext | null = null
let out: GainNode | null = null
let hiss: AudioBuffer | null = null

/** Call it in a press, so the browser lets the sound start. */
export function wakeSound() {
  try {
    ac ??= new AudioContext()
    if (ac.state === "suspended") void ac.resume().catch(() => {})
    if (out) return
    out = ac.createGain()
    out.gain.value = 0.5
    out.connect(ac.destination)
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  } catch {}
}

function grain(wait: number, freq: number, len: number, level: number, q: number) {
  if (!ac || !out || ac.state !== "running") return
  const at = ac.currentTime + wait
  const from = ac.createBufferSource()
  const band = ac.createBiquadFilter()
  const gain = ac.createGain()
  from.buffer = hiss
  band.type = "bandpass"
  band.frequency.value = freq
  band.Q.value = q
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(level, at + Math.min(0.004, len / 4))
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len)
  from.connect(band).connect(gain).connect(out)
  from.start(at, Math.random() * 0.8, len + 0.02)
}

/** Paper moving, 0 to 1. Call it every frame while it does. */
export function rustleSound(k: number) {
  if (Math.random() < k * 0.75) grain(Math.random() * 0.012, 1400 + Math.random() ** 2 * 4200, 0.02 + Math.random() * 0.05, 0.03 + Math.random() * 0.1 * k, 0.8)
}

/** A panel coming down flat. */
export function patSound(k: number) {
  for (let i = 0; i < 8; i++) grain(Math.random() * 0.018, 220 + Math.random() * 900, 0.05 + Math.random() * 0.05, k * 0.16, 1.2)
}

/** The pen on paper. */
export function penSound() {
  grain(0, 3200 + Math.random() * 1400, 0.03, 0.02 + Math.random() * 0.02, 0.9)
}
