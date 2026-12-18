// The streets around one door: streets, water, parks and buildings within about 500 m, as shapes and street names only,
// packed small. They're read from OpenFreeMap's public map tiles, which hold OpenStreetMap's data and answer at once.
// Runs in Node (tools/streets.mjs) and in a browser. The data is © OpenStreetMap contributors (ODbL), the tiles' layout
// © OpenMapTiles (CC BY).

// what the sheet can show around the door, in metres: west, north, east, south
const VIEW = [-560, -380, 420, 430]

// ---- Packing: steps in half metres, in 91 plain characters. core/streets.ts reads it back. --------------------------

const sign = (n) => String.fromCharCode(n < 57 ? n + 35 : n + 36)
const step = (v) => {
  if (v >= -37 && v <= 37) return sign(v + 37)
  if (v >= -682 && v <= 682) return sign(75 + Math.floor((v + 682) / 91)) + sign((v + 682) % 91)
  const n = v + 376785
  return sign(90) + sign(Math.floor(n / 8281)) + sign(Math.floor(n / 91) % 91) + sign(n % 91)
}
export function pack(shape) {
  let [x, y, out] = [0, 0, ""]
  for (const p of shape) {
    const [a, b] = [Math.round(p[0] * 2), Math.round(p[1] * 2)]
    out += step(a - x) + step(b - y)
    ;[x, y] = [a, b]
  }
  return out
}

// ---- Shapes ---------------------------------------------------------------------------------------------------------

// closer than a metre is the same place: a line that crosses from one tile to the next ends a hair apart
const same = (a, b, by = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < by
const area = (p) => p.reduce((s, b, i) => { const a = p.at(i - 1); return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const length = (p) => p.reduce((s, b, i) => (i ? s + Math.hypot(b[0] - p[i - 1][0], b[1] - p[i - 1][1]) : 0), 0)

/** Drops the points a line doesn't need. */
function thin(p, off) {
  if (p.length < 3) return p
  const keep = new Set([0, p.length - 1])
  const todo = [[0, p.length - 1]]
  while (todo.length) {
    const [i, j] = todo.pop()
    const [a, b] = [p[i], p[j]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const L = Math.hypot(dx, dy)
    let [far, at] = [off, -1]
    for (let k = i + 1; k < j; k++) {
      const d = L ? Math.abs(dy * (p[k][0] - a[0]) - dx * (p[k][1] - a[1])) / L : Math.hypot(p[k][0] - a[0], p[k][1] - a[1])
      if (d > far) [far, at] = [d, k]
    }
    if (at > 0) { keep.add(at); todo.push([i, at], [at, j]) }
  }
  return p.filter((_, i) => keep.has(i))
}

/** The part of an area inside the view. */
function cutArea(p, [x0, y0, x1, y1] = VIEW) {
  for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = []
    p.forEach((b, i) => {
      const a = p.at(i - 1)
      const [ia, ib] = [(a[k] - v) * s >= 0, (b[k] - v) * s >= 0]
      if (ia !== ib) { const t = (v - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) }
      if (ib) out.push(b)
    })
    p = out
    if (p.length < 3) return []
  }
  return p
}

/** The parts of a line inside the view. */
function cutLine(p, [x0, y0, x1, y1] = VIEW) {
  const runs = []
  let run = null
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]]
    const d = [b[0] - a[0], b[1] - a[1]]
    let [t0, t1] = [0, 1]
    for (const [q, r] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) {
      if (!q) { if (r < 0) t1 = -1 }
      else if (q < 0) t0 = Math.max(t0, r / q)
      else t1 = Math.min(t1, r / q)
    }
    if (t0 >= t1) { run = null; continue }
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t]
    if (!run || t0 > 0) runs.push((run = [at(t0)]))
    run.push(at(t1))
    if (t1 < 1) run = null
  }
  return runs
}

/** Joins lines end to end. */
function join(ways) {
  const left = ways.filter((w) => w.length > 1).map((w) => [...w])
  const out = []
  while (left.length) {
    let cur = left.pop()
    for (let i = 0; i < left.length && !same(cur[0], cur.at(-1), 1); i++) {
      const w = left[i]
      if (same(cur.at(-1), w[0], 1)) cur = [...cur, ...w.slice(1)]
      else if (same(w.at(-1), cur[0], 1)) cur = [...w, ...cur.slice(1)]
      else if (same(cur.at(-1), w.at(-1), 1)) cur = [...cur, ...w.reverse().slice(1)]
      else if (same(cur[0], w[0], 1)) cur = [...w.reverse(), ...cur.slice(1)]
      else continue
      left.splice(i, 1)
      i = -1
    }
    out.push(cur)
  }
  return out
}

const inside = (p, rings) => rings.reduce((s, r) => { let c = false; r.forEach((b, i) => { const a = r.at(i - 1); if (b[1] > p[1] !== a[1] > p[1] && p[0] < ((a[0] - b[0]) * (p[1] - b[1])) / (a[1] - b[1]) + b[0]) c = !c }); return s !== c }, false)

/** How wide the water is along a line, in metres: enough to print its name on, or not. */
export function widthAt(l, water) {
  const L = length(l)
  const widths = [0.2, 0.35, 0.5, 0.65, 0.8].map((f) => {
    let d = L * f
    let i = 1
    while (i < l.length - 1 && d > Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])) d -= Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]), i++
    const [a, b] = [l[i - 1], l[i]]
    const k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [ux, uy] = [(b[0] - a[0]) / k, (b[1] - a[1]) / k]
    const p = [a[0] + ux * d, a[1] + uy * d]
    let n = 0
    for (const s of [1, -1]) for (let r = 0; r < 40 && inside([p[0] - uy * r * s, p[1] + ux * r * s], water); r++) n++
    return n
  })
  return widths.sort((a, b) => a - b)[2]
}

// ---- The map tiles --------------------------------------------------------------------------------------------------

const TILES = "https://tiles.openfreemap.org/planet"
const Z = 14

/** Reads a vector tile (Mapbox's MVT, a protocol buffer): its layers, each a list of shapes with their tags. */
export function readTile(bytes, want) {
  const text = new TextDecoder()
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const fields = (from, to, on) => {
    let at = from
    const num = () => {
      let [n, k, b] = [0, 1, 0]
      do { b = bytes[at++]; n += (b & 127) * k; k *= 128 } while (b > 127)
      return n
    }
    while (at < to) {
      const key = num()
      const [id, kind] = [key >> 3, key & 7]
      if (kind === 0) on(id, num(), 0)
      else if (kind === 2) { const n = num(); on(id, at, at + n); at += n }
      else { on(id, kind === 5 ? view.getFloat32(at, true) : view.getFloat64(at, true), 0); at += kind === 5 ? 4 : 8 }
    }
  }
  const list = (from, to) => {
    const out = []
    for (let at = from; at < to; ) {
      let [n, k, b] = [0, 1, 0]
      do { b = bytes[at++]; n += (b & 127) * k; k *= 128 } while (b > 127)
      out.push(n)
    }
    return out
  }
  const layers = {}
  fields(0, bytes.length, (id, from, to) => {
    if (id !== 3) return
    const [shapes, keys, values] = [[], [], []]
    let [name, extent] = ["", 4096]
    fields(from, to, (i, a, b) => {
      if (i === 1) name = text.decode(bytes.subarray(a, b))
      else if (i === 2) shapes.push([a, b])
      else if (i === 3) keys.push(text.decode(bytes.subarray(a, b)))
      else if (i === 4) { let v; fields(a, b, (t, p, q) => (v = t === 1 ? text.decode(bytes.subarray(p, q)) : p)); values.push(v) }
      else if (i === 5) extent = a
    })
    if (!want.includes(name)) return
    layers[name] = shapes.map(([a, b]) => {
      const shape = { kind: 0, tags: {}, lines: [], extent }
      fields(a, b, (i, p, q) => {
        if (i === 3) shape.kind = p
        else if (i === 2) list(p, q).forEach((v, n, all) => n % 2 && (shape.tags[keys[all[n - 1]]] = values[v]))
        else if (i === 4) {
          const c = list(p, q)
          let [x, y, n] = [0, 0, 0]
          while (n < c.length) {
            const [what, times] = [c[n] & 7, c[n] >> 3]
            n++
            if (what === 7) continue
            for (let t = 0; t < times; t++, n += 2) {
              x += c[n] % 2 ? -(c[n] + 1) / 2 : c[n] / 2
              y += c[n + 1] % 2 ? -(c[n + 1] + 1) / 2 : c[n + 1] / 2
              if (what === 1) shape.lines.push([])
              shape.lines.at(-1).push([x, y])
            }
          }
        }
      })
      return shape
    })
  })
  return layers
}

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) })
      if (r.ok) return r
      throw new Error(`${r.status}`)
    } catch {
      if (i > 1) throw new Error("The map service didn't answer. Try again in a minute.")
      await new Promise((ok) => setTimeout(ok, 600 * (i + 1)))
    }
  }
}

/** A file for FoldedMap, from shapes in metres around the door. */
export function build({ center, water, green, buildings, roads, names }) {
  const all = (l) => l.map(pack).join(" ")
  return { center, credit: "© OpenMapTiles © OpenStreetMap", water: all(water), green: all(green), buildings: all(buildings), roads: roads.map(all), names: names.map(([n, l, k]) => [n, pack(l), k]) }
}

// how wide a street is drawn: 0 main, 1 street, 2 lane, 3 path
const CLASS = { motorway: 0, trunk: 0, primary: 0, secondary: 0, tertiary: 0, minor: 1, busway: 1, service: 2, path: 3, track: 3 }
const GREEN = /^(park|garden|grass|meadow|recreation_ground|village_green|forest|wood|cemetery)$/

/** Everything around one door: the file, and how many of each thing is in it. */
export async function streetsAt(lat, lng) {
  const n = 2 ** Z
  const [kx, ky] = [111320 * Math.cos((lat * Math.PI) / 180), 110574]
  const across = (l) => ((l + 180) / 360) * n
  const down = (l) => ((1 - Math.asinh(Math.tan((l * Math.PI) / 180)) / Math.PI) / 2) * n
  const [west, east] = [VIEW[0], VIEW[2]].map((m) => Math.floor(across(lng + m / kx)))
  const [north, south] = [VIEW[1], VIEW[3]].map((m) => Math.floor(down(lat - m / ky)))
  const address = (await (await get(TILES)).json()).tiles[0]
  const want = ["water", "waterway", "landcover", "landuse", "park", "building", "transportation", "transportation_name"]
  const squares = []
  for (let x = west; x <= east; x++) for (let y = north; y <= south; y++) squares.push([x, y])
  const tiles = await Promise.all(
    squares.map(async ([x, y]) => {
      const r = await get(address.replace("{z}", Z).replace("{x}", ((x % n) + n) % n).replace("{y}", y))
      return { x, y, layers: readTile(new Uint8Array(await r.arrayBuffer()), want) }
    }),
  )

  const [water, green, buildings, streets] = [[], [], [], []]
  const roads = [[], [], [], []]
  for (const { x, y, layers } of tiles) {
    const metres = (extent) => ([a, b]) => [((((x + a / extent) / n) * 360 - 180) - lng) * kx, (lat - (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + b / extent)) / n))) * 180) / Math.PI) * ky]
    // areas all turn the same way and their holes the other, so overlaps stay filled and islands stay dry
    const areas = (shape, list, off, least = 0) => {
      if (shape.kind !== 3) return
      for (const ring of shape.lines) {
        const hole = area(ring) < 0
        const p = thin(cutArea(ring.map(metres(shape.extent))), off)
        if (p.length < 3 || Math.abs(area(p)) < least) continue
        list.push(area(p) > 0 === hole ? p.reverse() : p)
      }
    }
    // a tile carries a little of its neighbours; lines stop at its own edge, so nothing is there twice
    const lines = (shape) => (shape.kind === 2 ? shape.lines.flatMap((l) => cutLine(l, [0, 0, shape.extent, shape.extent])).flatMap((l) => cutLine(l.map(metres(shape.extent)))) : [])
    for (const s of layers.water ?? []) if (s.tags.brunnel !== "tunnel") areas(s, water, 0.6)
    for (const s of [...(layers.landcover ?? []), ...(layers.landuse ?? [])]) if (GREEN.test(s.tags.subclass ?? "") || GREEN.test(s.tags.class ?? "")) areas(s, green, 0.8, 30)
    for (const s of layers.building ?? []) areas(s, buildings, 0.45, 6)
    for (const s of layers.waterway ?? []) if (s.tags.name && s.tags.brunnel !== "tunnel") lines(s).forEach((l) => streets.push([s.tags.name, l, true]))
    for (const s of layers.transportation ?? []) {
      const k = s.tags.subclass === "pedestrian" ? 1 : CLASS[s.tags.class]
      if (k !== undefined && s.tags.brunnel !== "tunnel") lines(s).forEach((l) => roads[k].push(thin(l, 0.5)))
    }
    for (const s of layers.transportation_name ?? []) {
      const k = s.tags.subclass === "pedestrian" ? 1 : CLASS[s.tags.class]
      if (s.tags.name && k < 2) lines(s).forEach((l) => streets.push([s.tags.name, l, false]))
    }
  }

  // a street comes in many pieces; its name is printed on the longest run of them
  const named = new Map()
  for (const [name, p, wet] of streets) {
    const k = `${wet}${name}`
    if (!named.has(k)) named.set(k, { name, wet, parts: [] })
    named.get(k).parts.push(p)
  }
  const names = [...named.values()]
    .map((n) => ({ ...n, line: thin(join(n.parts).sort((a, b) => length(b) - length(a))[0], 1) }))
    .map((n) => ({ ...n, L: length(n.line) }))
    .filter((n) => n.L > 60)
    .sort((a, b) => b.L - a.L)
    .slice(0, 70)
    .map((n) => [n.name, n.line, n.wet ? (widthAt(n.line, water) >= 18 ? 2 : 1) : 0])

  if (!roads.flat().length) throw new Error(`No streets at ${lat}, ${lng}. Check it's latitude first, then longitude.`)
  return { streets: build({ center: [lat, lng], water, green, buildings, roads, names }), count: { streets: roads.flat().length, buildings: buildings.length, names: names.length } }
}
