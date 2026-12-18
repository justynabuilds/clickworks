// Synthesized foley and phone haptics. Everything is generated with the Web Audio API (no files):
// filtered noise for paper, lid and motor, a sawtooth hum for the scan, two square-wave beeps when copied.
// The audio context starts on the first gesture, as browsers require.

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

type NoiseOpts = { type?: BiquadFilterType; f?: number; f2?: number; q?: number; gain?: number; attack?: number; hold?: number; dur?: number; delay?: number }

export function createSound(opts: { enabled: () => boolean; haptics: () => boolean; later: (f: () => void, ms: number) => void }) {
  let actx: AudioContext | null = null
  let noiseBuf: AudioBuffer | null = null

  /** Starts (or resumes) audio. Call it from a user gesture. Returns null when sound is off or unavailable. */
  function wake() {
    if (!opts.enabled()) return null
    try {
      if (!actx) {
        actx = new (window.AudioContext || (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!)()
        noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate)
        const samples = noiseBuf.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (actx.state === "suspended") actx.resume().catch(() => {})
      return actx
    } catch {
      return null
    }
  }

  function noise({ type = "bandpass", f = 1000, f2 = 0, q: Q = 1, gain = 0.05, attack = 0.005, hold = 0, dur = 0.05, delay = 0 }: NoiseOpts) {
    const a = wake()
    if (!a || !noiseBuf) return
    const t = a.currentTime + delay
    const src = a.createBufferSource()
    const filter = a.createBiquadFilter()
    const amp = a.createGain()
    src.buffer = noiseBuf
    filter.type = type
    filter.frequency.setValueAtTime(f, t)
    if (f2) filter.frequency.exponentialRampToValueAtTime(f2, t + attack + hold + dur)
    filter.Q.value = Q
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(gain, t + attack)
    amp.gain.setValueAtTime(gain, t + attack + hold)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + dur)
    src.connect(filter).connect(amp).connect(a.destination)
    src.start(t, Math.random())
    src.stop(t + attack + hold + dur + 0.05)
  }

  function tone(f: number, dur: number, gain: number, delay = 0) {
    const a = wake()
    if (!a) return
    const t = a.currentTime + delay
    const osc = a.createOscillator()
    const amp = a.createGain()
    osc.type = "square"
    osc.frequency.value = f
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(gain, t + 0.005)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(amp).connect(a.destination)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  function hum(dur: number) {
    const a = wake()
    if (!a) return
    const t = a.currentTime
    const osc = a.createOscillator()
    const filter = a.createBiquadFilter()
    const amp = a.createGain()
    osc.type = "sawtooth"
    osc.frequency.setValueAtTime(46, t)
    osc.frequency.linearRampToValueAtTime(60, t + 0.25)
    osc.frequency.setValueAtTime(60, t + dur - 0.2)
    osc.frequency.linearRampToValueAtTime(42, t + dur)
    filter.type = "lowpass"
    filter.frequency.value = 240
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.05, t + 0.15)
    amp.gain.setValueAtTime(0.05, t + dur - 0.2)
    amp.gain.linearRampToValueAtTime(0.0001, t + dur)
    osc.connect(filter).connect(amp).connect(a.destination)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  const buzz = (ms: number) => {
    if (!opts.haptics()) return
    try {
      navigator.vibrate?.(ms)
    } catch {}
  }

  const sfx: Sfx = {
    key: () => { noise({ type: "lowpass", f: 800, gain: 0.09, dur: 0.05 }); noise({ f: 3000, q: 1.5, gain: 0.025, dur: 0.02 }); buzz(8) },
    scan: (seconds) => { hum(seconds); noise({ f: 650, q: 0.7, gain: 0.016, attack: 0.15, hold: seconds - 0.35, dur: 0.2 }); noise({ type: "lowpass", f: 480, gain: 0.07, dur: 0.06, delay: seconds - 0.05 }) },
    feed: () => { noise({ f: 1700, f2: 4000, q: 0.6, gain: 0.04, attack: 0.04, hold: 0.25, dur: 0.18 }); noise({ type: "lowpass", f: 1100, gain: 0.05, dur: 0.06, delay: 0.55 }) },
    lidUp: () => { noise({ type: "lowpass", f: 600, gain: 0.05, dur: 0.05 }); noise({ f: 900, f2: 500, q: 0.6, gain: 0.015, attack: 0.1, dur: 0.3 }) },
    lidDown: () => { noise({ f: 600, f2: 1400, q: 0.6, gain: 0.012, attack: 0.15, dur: 0.15 }); noise({ type: "lowpass", f: 380, gain: 0.12, dur: 0.09, delay: 0.42 }); opts.later(() => buzz(12), 420) },
    paper: () => noise({ f: 2600, q: 0.8, gain: 0.025, dur: 0.08 }),
    settle: () => { noise({ f: 1900, f2: 900, q: 0.7, gain: 0.03, attack: 0.02, dur: 0.16 }); buzz(6) },
    copied: () => { tone(1568, 0.09, 0.035); tone(2093, 0.14, 0.03, 0.09); buzz(14) },
  }

  function close() {
    try {
      void actx?.close().catch(() => {})
    } catch {}
  }

  return { wake, sfx, close }
}
