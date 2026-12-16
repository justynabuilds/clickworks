// Synthesized foley: no audio files. One AudioContext, made on the first sound, shared by every switch on the page.

let ac: AudioContext | null = null
function ctx(): AudioContext | null {
  if (!ac) {
    try {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      ac = C ? new C() : null
    } catch {
      ac = null
    }
  }
  if (ac?.state === "suspended") void ac.resume().catch(() => {})
  return ac
}
function noise(a: AudioContext, seconds: number): AudioBuffer {
  const n = Math.floor(a.sampleRate * seconds)
  const b = a.createBuffer(1, n, a.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  return b
}
function play(build: (a: AudioContext, t: number) => void) {
  const a = ctx()
  if (a) build(a, a.currentTime)
}

/** The switch's mechanical tick. */
export const tick = () =>
  play((a, t) => {
    const s = a.createBufferSource(); s.buffer = noise(a, 0.04)
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 1.2
    const g = a.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035)
    s.connect(bp).connect(g).connect(a.destination); s.start(t)
  })

/** The fire catching: a rising, then darkening rush of air. */
export const whoosh = () =>
  play((a, t) => {
    const s = a.createBufferSource(); s.buffer = noise(a, 0.8)
    const lp = a.createBiquadFilter(); lp.type = "lowpass"
    lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(4200, t + 0.25); lp.frequency.exponentialRampToValueAtTime(600, t + 0.7)
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75)
    s.connect(lp).connect(g).connect(a.destination); s.start(t)
  })

/** The fire settling: a soft breath out. */
export const puff = () =>
  play((a, t) => {
    const s = a.createBufferSource(); s.buffer = noise(a, 0.4)
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 0.6
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
    s.connect(bp).connect(g).connect(a.destination); s.start(t)
  })

/** The page burning: crackle over a low whoomp, for `seconds`. */
export const crackle = (seconds: number) =>
  play((a, t) => {
    const n = Math.floor(a.sampleRate * seconds)
    const buf = a.createBuffer(1, n, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) {
      const k = i / n
      const env = Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.8
      d[i] = (Math.random() * 2 - 1) * 0.1 * env
      if (Math.random() < 0.0009 * (0.4 + env)) {
        const len = 40 + Math.random() * 160, gain = 0.35 + Math.random() * 0.5
        for (let j = 0; j < len && i + j < n; j++) d[i + j] += (Math.random() * 2 - 1) * gain * (1 - j / len) ** 3
      }
    }
    const src = a.createBufferSource(); src.buffer = buf
    const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 700
    const g = a.createGain(); g.gain.value = 0.5
    src.connect(hp).connect(g).connect(a.destination); src.start(t)
    const o = a.createOscillator(), og = a.createGain()
    o.type = "sine"; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.5)
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.2, t + 0.05); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
    o.connect(og).connect(a.destination); o.start(t); o.stop(t + 0.75)
  })
