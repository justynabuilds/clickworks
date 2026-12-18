// A small QR code maker, run while the site is built. Byte mode, error correction L or M,
// versions 1 to 20, and the best mask chosen automatically.
const QR_ECC: Record<string, { perBlock: number[]; blocks: number[]; bits: number }> = {
  L: { perBlock: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8], bits: 1 },
  M: { perBlock: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16], bits: 0 },
}
function qrRawModules(ver: number): number {
  let r = (16 * ver + 128) * ver + 64
  if (ver >= 2) {
    const a = Math.floor(ver / 7) + 2
    r -= (25 * a - 10) * a - 55
    if (ver >= 7) r -= 36
  }
  return r
}
function gfMul(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}
function rsDivisor(degree: number): number[] {
  const out: number[] = new Array(degree).fill(0)
  out[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      out[j] = gfMul(out[j], root)
      if (j + 1 < degree) out[j] ^= out[j + 1]
    }
    root = gfMul(root, 2)
  }
  return out
}
function rsRemainder(data: number[], divisor: number[]): number[] {
  const out: number[] = divisor.map(() => 0)
  for (const b of data) {
    const factor = b ^ (out.shift() as number)
    out.push(0)
    divisor.forEach((c, i) => {
      out[i] ^= gfMul(c, factor)
    })
  }
  return out
}
function qrMatrix(text: string, level: "L" | "M"): boolean[][] {
  const bytes: number[] = Array.from(new TextEncoder().encode(text))
  const ecc = QR_ECC[level]
  let ver = 1
  for (; ver <= 20; ver++) {
    const cap = (Math.floor(qrRawModules(ver) / 8) - ecc.perBlock[ver - 1] * ecc.blocks[ver - 1]) * 8
    if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= cap) break
  }
  if (ver > 20) throw new Error("Too much text for a QR code")
  const dataCap = Math.floor(qrRawModules(ver) / 8) - ecc.perBlock[ver - 1] * ecc.blocks[ver - 1]
  const bits: number[] = []
  const add = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1)
  }
  add(4, 4)
  add(bytes.length, ver < 10 ? 8 : 16)
  bytes.forEach((b) => add(b, 8))
  add(0, Math.min(4, dataCap * 8 - bits.length))
  add(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < dataCap * 8; pad ^= 0xec ^ 0x11) add(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2))
  // Split into blocks, add error correction, interleave.
  const numBlocks = ecc.blocks[ver - 1]
  const eccLen = ecc.perBlock[ver - 1]
  const raw = Math.floor(qrRawModules(ver) / 8)
  const shortCount = numBlocks - (raw % numBlocks)
  const shortLen = Math.floor(raw / numBlocks)
  const divisor = rsDivisor(eccLen)
  const blocks: number[][] = []
  const eccs: number[][] = []
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const len = shortLen - eccLen + (i < shortCount ? 0 : 1)
    const d = data.slice(k, k + len)
    k += len
    blocks.push(d)
    eccs.push(rsRemainder(d, divisor))
  }
  const all: number[] = []
  for (let i = 0; i <= shortLen - eccLen; i++)
    blocks.forEach((b) => {
      if (i < b.length) all.push(b[i])
    })
  for (let i = 0; i < eccLen; i++) eccs.forEach((e) => all.push(e[i]))
  // Function patterns.
  const size = ver * 4 + 17
  const m: boolean[][] = []
  const fn: boolean[][] = []
  for (let y = 0; y < size; y++) {
    m.push(new Array(size).fill(false))
    fn.push(new Array(size).fill(false))
  }
  const set = (x: number, y: number, dark: boolean) => {
    m[y][x] = dark
    fn[y][x] = true
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx
        const y = cy + dy
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4)
      }
  }
  finder(3, 3)
  finder(size - 4, 3)
  finder(3, size - 4)
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2
    const step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2
    const pos = [6]
    for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p)
    pos.forEach((cy, i) =>
      pos.forEach((cx, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      })
    )
  }
  const format = (mask: number) => {
    const d = (ecc.bits << 3) | mask
    let rem = d
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const v = ((d << 10) | rem) ^ 0x5412
    const bit = (i: number) => ((v >>> i) & 1) !== 0
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0)
  if (ver >= 7) {
    let rem = ver
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const v = (ver << 12) | rem
    for (let i = 0; i < 18; i++) {
      const dark = ((v >>> i) & 1) !== 0
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }
  // Data, zigzag from the bottom right.
  let idx = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const up = ((right + 1) & 2) === 0
        const y = up ? size - 1 - vert : vert
        if (!fn[y][x] && idx < all.length * 8) {
          m[y][x] = ((all[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0
          idx++
        }
      }
    }
  }
  const invert = (mask: number) => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let flip = false
        if (mask === 0) flip = (x + y) % 2 === 0
        else if (mask === 1) flip = y % 2 === 0
        else if (mask === 2) flip = x % 3 === 0
        else if (mask === 3) flip = (x + y) % 3 === 0
        else if (mask === 4) flip = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
        else if (mask === 5) flip = ((x * y) % 2) + ((x * y) % 3) === 0
        else if (mask === 6) flip = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
        else flip = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
        if (!fn[y][x] && flip) m[y][x] = !m[y][x]
      }
  }
  const penalty = () => {
    let score = 0
    let dark = 0
    const runs = (get: (i: number) => boolean) => {
      let run = 1
      let hist = 0
      for (let i = 0; i < size; i++) {
        const v = get(i)
        if (i > 0 && v === get(i - 1)) {
          run++
          if (run === 5) score += 3
          else if (run > 5) score++
        } else run = 1
        hist = ((hist << 1) | (v ? 1 : 0)) & 0x7ff
        if (i >= 10 && (hist === 0x5d || hist === 0x5d0)) score += 40
      }
    }
    for (let y = 0; y < size; y++) {
      runs((i) => m[y][i])
      runs((i) => m[i][y])
      for (let x = 0; x < size; x++) {
        if (m[y][x]) dark++
        if (x < size - 1 && y < size - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3
      }
    }
    return score + (Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1) * 10
  }
  let best = 0
  let low = Infinity
  for (let mask = 0; mask < 8; mask++) {
    invert(mask)
    format(mask)
    const p = penalty()
    if (p < low) {
      low = p
      best = mask
    }
    invert(mask)
  }
  invert(best)
  format(best)
  return m
}

/** The code as one path, and how many squares wide it is. */
export function qrPath(text: string, level: "L" | "M") {
  const rows = qrMatrix(text, level)
  const d = rows.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("")
  return { d, size: rows.length }
}
