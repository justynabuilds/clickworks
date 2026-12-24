// The page transition. A real site has one copy of its page, so the burn uses the View Transitions API:
// the browser freezes the current page as an image, we switch the theme underneath, then burn a growing
// hole through the frozen image while the fire is drawn live on a layer above it.
// Browsers without View Transitions, and reduced motion, switch the theme straight away.

import { WAVES, burnEase, burnFrame, farthest, holeClip, makeSeed, parseColor, ring, type FrontSeed, type Theme } from "../core/engine"
import { BURN_FS, FULLSCREEN_VS } from "../core/shaders"
import { PAGE_STYLES } from "../core/styles"

type VT = { ready: Promise<void>; finished: Promise<void> }
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT }

export interface BurnOptions {
  to: Theme
  /** Viewport point the fire starts from. */
  origin: [number, number]
  /** Milliseconds for the front to cross the page. */
  duration: number
  /** Switches the site's theme. Called once, inside the transition. */
  apply: () => void
  /** Element to keep live above the transition (the switch itself). */
  keep?: HTMLElement
  /** A CSS filter over the fire, for another colour of flame. */
  filter?: string
}

export const canBurn = (): boolean =>
  typeof document !== "undefined" && typeof (document as DocVT).startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches

let running = false
export const isBurning = () => running

// ---------- the fire layer: one fixed overlay, made once ----------
export interface Fire {
  glc: HTMLCanvasElement
  cv: HTMLCanvasElement
  cx: CanvasRenderingContext2D
  gl: WebGLRenderingContext | null
  u: Record<string, WebGLUniformLocation | null>
}
interface Layer extends Fire {
  root: HTMLDivElement
  clip: HTMLStyleElement
}
let layer: Layer | null = null
function getLayer(): Layer {
  if (layer) return layer
  const page = document.createElement("style")
  page.textContent = PAGE_STYLES
  const clip = document.createElement("style")
  document.head.append(page, clip)
  const root = document.createElement("div")
  root.setAttribute("aria-hidden", "true")
  root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647;display:none;view-transition-name:burn-fx;contain:strict"
  const fire = makeFire()
  root.append(fire.glc, fire.cv)
  document.body.append(root)
  layer = { root, clip, ...fire }
  return layer
}
/** Two canvases that fill their box: the burning edge, and the flames and ash above it. */
export function makeFire(): Fire {
  const glc = document.createElement("canvas"), cv = document.createElement("canvas")
  for (const c of [glc, cv]) c.style.cssText = "position:absolute;inset:0;width:100%;height:100%"
  const gl = glc.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false })
  const u: Fire["u"] = {}
  if (gl) {
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, FULLSCREEN_VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, BURN_FS)); gl.linkProgram(prog); gl.useProgram(prog)
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    for (const n of ["uRes", "uDpr", "uO", "uR", "uAmp", "uTime", "uMode", "uK", "uP", "uS", "uAsh"]) u[n] = gl.getUniformLocation(prog, n)
    gl.uniform1fv(u.uK, new Float32Array(WAVES))
  }
  return { glc, cv, cx: cv.getContext("2d")!, gl, u }
}

// ---------- ash, sparks and flames along the front (2D) ----------
export interface Bit { x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; sq: number; life: number; max: number; spark: boolean }
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

export function spawn(bits: Bit[], pts: [number, number][], count: number, w: number, h: number) {
  for (let i = 0; i < count; i++) {
    const p = pts[(Math.random() * pts.length) | 0]
    if (p[0] < -20 || p[1] < -20 || p[0] > w + 20 || p[1] > h + 20) continue
    const spark = Math.random() < 0.18
    bits.push({ x: p[0], y: p[1], vx: (Math.random() - 0.5) * 36, vy: -24 - Math.random() * 60, r: spark ? 0.8 + Math.random() * 1.1 : 1.4 + Math.random() * 3.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 7, sq: 0.4 + Math.random() * 0.6, life: 0, max: spark ? 0.45 + Math.random() * 0.55 : 1 + Math.random() * 1.2, spark })
  }
}
// The glow of a spark and of a hot flake, drawn once and used again: a fresh blur for every one of them drops frames.
const SPARKS = [0.95, 1.2, 1.45, 1.75]
const glows = new Map<number, { half: number; pic: HTMLCanvasElement }[]>()
function sparkGlow(r: number, dpr: number) {
  let set = glows.get(dpr)
  if (!set) {
    set = SPARKS.map((radius) => {
      const half = radius + 12 / dpr, pic = document.createElement("canvas")
      pic.width = pic.height = Math.ceil(half * 2 * dpr)
      const g = pic.getContext("2d")!
      // only the glow: the spark itself is drawn off to the side
      g.scale(pic.width / (half * 2), pic.width / (half * 2))
      g.shadowColor = "#FF7A1A"; g.shadowBlur = 7; g.shadowOffsetX = pic.width * 2; g.arc(half - half * 4, half, radius, 0, 7); g.fill()
      return { half, pic }
    })
    glows.set(dpr, set)
  }
  const i = SPARKS.reduce((best, radius, n) => (Math.abs(radius - r) < Math.abs(SPARKS[best] - r) ? n : best), 0)
  return { ...set[i], size: r / SPARKS[i] }
}
let heatPic: HTMLCanvasElement | null = null
function heatGlow() {
  if (heatPic) return heatPic
  heatPic = document.createElement("canvas"); heatPic.width = heatPic.height = 64
  const g = heatPic.getContext("2d")!, fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (let i = 0; i <= 12; i++) fade.addColorStop(i / 12, `rgb(255 110 30 / ${(Math.exp(-((i / 4) ** 2) / 2) * (1 - (i / 12) ** 6)).toFixed(3)})`)
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64)
  return heatPic
}
export function drawBits(cx: CanvasRenderingContext2D, bits: Bit[], dt: number): Bit[] {
  const left = bits.filter((q) => (q.life += dt) < q.max)
  const at = cx.getTransform(), dpr = Math.hypot(at.a, at.b) || 1
  for (const q of left) {
    q.vy -= 16 * dt; q.vx += Math.sin((q.life + q.rot) * 5) * 14 * dt
    q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt
    const f = 1 - q.life / q.max
    cx.save(); cx.translate(q.x, q.y); cx.rotate(q.rot)
    if (q.spark) {
      cx.globalCompositeOperation = "lighter"; cx.globalAlpha = f
      const { half, pic, size } = sparkGlow(q.r, dpr)
      cx.drawImage(pic, -half * size, -half * size, half * 2 * size, half * 2 * size)
      cx.fillStyle = "#FFC277"; cx.beginPath(); cx.arc(0, 0, q.r, 0, 7); cx.fill()
    } else {
      // a flake of ash tumbling: it flips as it turns, and cools from glowing orange to grey
      const flat = Math.max(0.15, Math.abs(Math.sin(q.rot * 1.3)) * q.sq + 0.1)
      cx.scale(1, flat)
      const heat = Math.max(0, 1 - q.life / 0.45)
      const solid = f * (0.55 + 0.35 * (1 - heat))
      if (heat > 0.05) {
        const soft = (3 * heat) / dpr, rx = q.r / 2, ry = (q.r * 0.62) / 2, sx = Math.hypot(rx, soft), sy = Math.hypot(ry, soft / flat)
        cx.globalAlpha = solid * 0.8 * Math.min(1, (2 * rx * ry) / (sx * sy))
        cx.drawImage(heatGlow(), -3 * sx, -3 * sy, 6 * sx, 6 * sy)
      }
      cx.globalAlpha = solid
      cx.fillStyle = `rgb(${Math.round(58 + 197 * heat)} ${Math.round(52 + 70 * heat)} ${Math.round(48 - 20 * heat)})`
      cx.beginPath(); cx.ellipse(0, 0, q.r, q.r * 0.62, 0.4, 0, 7); cx.fill()
    }
    cx.restore()
  }
  return left
}
/** Flames licking up from the front. Painted opaque, so they show on a white page too. */
export function drawFlames(cx: CanvasRenderingContext2D, pts: [number, number][], time: number, k: number, w: number, h: number) {
  if (k <= 0.01) return
  cx.save()
  for (let i = 0; i < pts.length; i += 3) {
    const [x, y] = pts[i]
    if (x < -40 || x > w + 40 || y < -40 || y > h + 80) continue
    const r = hash(i), f = 0.45 + 0.55 * Math.abs(Math.sin(time * (7 + r * 6) + i)) * (0.6 + 0.4 * Math.sin(time * 3.1 + r * 9))
    const fh = (20 + 62 * r * r) * f * k, fw = (6 + 8 * hash(i + 7)) * (0.6 + 0.4 * k), sway = Math.sin(time * 5 + r * 20) * fh * 0.18
    const tear = (ww: number, hh: number, c0: string, c1: string) => {
      const tx = x + sway * (hh / fh), ty = y - hh
      cx.beginPath(); cx.moveTo(tx, ty)
      cx.bezierCurveTo(x + ww * 1.05, y - hh * 0.42, x + ww, y + ww * 0.4, x, y + ww * 0.45)
      cx.bezierCurveTo(x - ww, y + ww * 0.4, x - ww * 1.05, y - hh * 0.42, tx, ty)
      const g = cx.createLinearGradient(0, ty, 0, y + ww * 0.45); g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, c1)
      cx.fillStyle = g; cx.fill()
    }
    tear(fw, fh, "rgb(232 72 12 / 0)", `rgb(240 96 20 / ${0.78 * k})`)
    tear(fw * 0.64, fh * 0.66, "rgb(255 150 40 / 0)", `rgb(255 168 52 / ${0.9 * k})`)
    tear(fw * 0.32, fh * 0.34, "rgb(255 236 170 / 0)", `rgb(255 244 200 / ${0.95 * k})`)
  }
  cx.restore()
}

/** The page's background colour as it is drawn now, walking up from body to html if body is transparent. */
function pageColor(): [number, number, number] | null {
  for (const el of [document.body, document.documentElement]) {
    const c = parseColor(getComputedStyle(el).backgroundColor)
    if (c && c[3] > 0.5) return [c[0], c[1], c[2]]
  }
  return null
}

/**
 * Burn (or pour light back over) the page from `origin`. Resolves when the new theme is fully in place.
 * Returns false when the theme was switched straight away (no View Transitions, reduced motion, or a burn already running).
 */
export async function burnPage(o: BurnOptions): Promise<boolean> {
  const doc = document as DocVT
  if (running || !canBurn()) { o.apply(); return false }
  running = true
  const L = getLayer()
  const root = document.documentElement
  const before = pageColor()
  root.classList.add("burn-vt")
  if (o.keep) o.keep.style.setProperty("view-transition-name", "burn-switch")
  const W = innerWidth, H = innerHeight, DPR = Math.min(2, devicePixelRatio || 1)
  for (const c of [L.glc, L.cv]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.filter = o.to === "dark" ? (o.filter ?? "") : "" }
  L.cx.setTransform(DPR, 0, 0, DPR, 0, 0); L.cx.clearRect(0, 0, W, H)
  if (L.gl) { L.gl.viewport(0, 0, L.glc.width, L.glc.height); L.gl.clearColor(0, 0, 0, 0); L.gl.clear(L.gl.COLOR_BUFFER_BIT) }
  L.clip.textContent = ""

  let vt: VT
  try {
    vt = doc.startViewTransition!(() => { o.apply(); L.root.style.display = "block" })
    await vt.ready
  } catch {
    cleanup(L, o)
    return false
  }
  // the dark colour the char melts into: whatever the site's dark theme paints
  const after = pageColor()
  const dark = (o.to === "dark" ? after : before) ?? [0.06, 0.06, 0.07]
  const seed: FrontSeed = makeSeed()
  const [ox, oy] = o.origin
  const max = farthest(ox, oy, W, H)
  const dur = o.duration
  // keep the transition open for as long as the fire runs
  root.animate({ opacity: [1, 1] }, { duration: dur + 60, pseudoElement: "::view-transition-old(root)" })

  let bits: Bit[] = []
  const t0 = performance.now()
  let last = t0
  await new Promise<void>((done) => {
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const t = Math.min(1, (now - t0) / dur), secs = (now - t0) / 1000
      const f = burnFrame(o.to, t, secs, max)
      // the frozen page keeps everything outside the hole; the hole sits a little inside the drawn front, under the char
      L.clip.textContent = `:root.burn-vt::view-transition-old(root){clip-path:${holeClip(W, H, ring(seed, ox, oy, f.radius, f.amp, f.time, o.to === "dark" ? 9 : 0))}}`
      if (L.gl) drawGL(L, W, H, DPR, [ox, oy], f.radius, f.amp, f.time, o.to === "dark" ? 0 : 1, dark, seed)
      L.cx.setTransform(DPR, 0, 0, DPR, 0, 0); L.cx.clearRect(0, 0, W, H)
      if (o.to === "dark" && t < 1) {
        const pts = ring(seed, ox, oy, f.radius, f.amp, f.time, 0)
        drawFlames(L.cx, pts, secs, Math.min(1, burnEase(t) * 6) * (1 - Math.max(0, (t - 0.86) / 0.14)), W, H)
        spawn(bits, pts, 3, W, H)
      }
      bits = drawBits(L.cx, bits, dt)
      if (t < 1) requestAnimationFrame(frame)
      else done()
    }
    requestAnimationFrame(frame)
  })
  await vt.finished.catch(() => {})
  cleanup(L, o)
  return true
}

export function drawGL(L: Fire, W: number, H: number, DPR: number, o: [number, number], R: number, amp: number, time: number, mode: number, ash: [number, number, number], seed: FrontSeed) {
  const gl = L.gl!, u = L.u
  gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uDpr, DPR); gl.uniform2f(u.uO, o[0], o[1])
  gl.uniform1f(u.uR, R); gl.uniform1f(u.uAmp, amp); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uMode, mode)
  gl.uniform1fv(u.uP, new Float32Array(seed.phase)); gl.uniform1fv(u.uS, new Float32Array(seed.drift)); gl.uniform3f(u.uAsh, ash[0], ash[1], ash[2])
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

function cleanup(L: Layer, o: BurnOptions) {
  L.root.style.display = "none"
  L.clip.textContent = ""
  if (L.gl) { L.gl.clearColor(0, 0, 0, 0); L.gl.clear(L.gl.COLOR_BUFFER_BIT) }
  L.cx.setTransform(1, 0, 0, 1, 0, 0); L.cx.clearRect(0, 0, L.cv.width, L.cv.height)
  document.documentElement.classList.remove("burn-vt")
  o.keep?.style.removeProperty("view-transition-name")
  running = false
}
