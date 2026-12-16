#!/usr/bin/env node
// Makes the streets file the Folded Map prints its map from, once, for one address:
//
//   node streets.mjs 52.375735,4.885948 public/folded-map.json
//
// It reads the streets, water, parks and buildings within about 500 m of the door from OpenFreeMap's public map tiles,
// keeps only their shapes and street names, and packs them small. Needs Node 18 or newer, and make.mjs next to it.
// The data is © OpenStreetMap contributors (ODbL), the tiles' layout © OpenMapTiles; the map prints both credits for you.

import { writeFileSync } from "node:fs"
import { streetsAt } from "./make.mjs"

const [where = "", file] = process.argv.slice(2)
const [lat, lng] = where.split(",").map(Number)
if (!where.includes(",") || !Number.isFinite(lat) || !Number.isFinite(lng) || !file) {
  console.error("Usage: node streets.mjs <latitude>,<longitude> <file.json>")
  process.exit(1)
}
try {
  const { streets, count } = await streetsAt(lat, lng)
  const text = JSON.stringify(streets)
  writeFileSync(file, text)
  console.log(`${file}: ${count.streets} streets, ${count.buildings} buildings, ${count.names} names, ${Math.round(text.length / 1024)} kB`)
} catch (e) {
  console.error(e.message)
  process.exit(1)
}
