#!/usr/bin/env node
/**
 * Builds src/data/geo/nigeria.json — the projected geometry behind the
 * interactive infrastructure map. Runs at development time, not on the
 * server: output is committed so production never depends on these
 * upstream services being reachable.
 *
 * Sources
 *  - State boundaries: geoBoundaries gbOpen NGA ADM1 (GRID3), CC BY 4.0
 *  - Power plants:     OpenStreetMap contributors via Overpass, ODbL 1.0
 *  - Transmission:     OpenStreetMap contributors via Overpass, ODbL 1.0
 *    (132 kV and 330 kV lines; skipped with a warning if Overpass is busy)
 *
 * Usage: node scripts/build-geo.mjs [--refresh]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { geoArea, geoMercator, geoPath } from 'd3-geo'

const UA = 'CEII-build/1.0 (https://centreforenergy.org)'
const CACHE = new URL('../.cache/geo/', import.meta.url)
const OUT = new URL('../src/data/geo/nigeria.json', import.meta.url)
const refresh = process.argv.includes('--refresh')

const BOUNDARIES_URL =
  'https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/NGA/ADM1/geoBoundaries-NGA-ADM1_simplified.geojson'
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]
const AREA = 'area["ISO3166-1"="NG"][admin_level=2]->.ng;'
const PLANTS_Q = `[out:json][timeout:170];${AREA}nwr["power"="plant"](area.ng);out center tags;`
const LINES_Q = `[out:json][timeout:280];${AREA}way["power"="line"]["voltage"~"(330000|132000)"](area.ng);out geom qt;`

async function cached(name, load) {
  const file = new URL(name, CACHE)
  if (!refresh && existsSync(file)) return JSON.parse(await readFile(file, 'utf8'))
  const data = await load()
  await writeFile(file, JSON.stringify(data))
  return data
}

async function overpass(query) {
  for (const endpoint of OVERPASS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(300_000),
      })
      const text = await res.text()
      if (res.ok && text.startsWith('{')) return JSON.parse(text)
      console.warn(`  overpass ${endpoint} → ${res.status}`)
    } catch (err) {
      console.warn(`  overpass ${endpoint} → ${err.message}`)
    }
  }
  throw new Error('All Overpass endpoints failed')
}

/** Parse OSM capacity strings ("414 MW", "185kW", "0.085MW") to MW. */
export function parseMW(raw) {
  if (!raw) return null
  const m = String(raw).replace(',', '.').match(/([\d.]+)\s*(gw|mw|kw|w)\b/i)
  if (!m) return null
  const n = Number(m[1])
  const unit = m[2].toLowerCase()
  const mw = unit === 'gw' ? n * 1000 : unit === 'mw' ? n : unit === 'kw' ? n / 1000 : n / 1e6
  return Number.isFinite(mw) ? Math.round(mw * 1000) / 1000 : null
}

const FUELS = ['gas', 'hydro', 'solar', 'oil', 'wind', 'coal', 'biomass']
function fuelOf(tags) {
  const src = (tags['plant:source'] || tags['generator:source'] || '').toLowerCase()
  const first = src.split(';')[0].trim()
  if (first === 'diesel') return 'oil'
  return FUELS.includes(first) ? first : 'other'
}

/** Drop vertices closer than `tol` px to the previously kept one. */
function thin(ring, tol) {
  const out = [ring[0]]
  for (let i = 1; i < ring.length - 1; i++) {
    const [x0, y0] = out[out.length - 1]
    const [x, y] = ring[i]
    if (Math.hypot(x - x0, y - y0) >= tol) out.push(ring[i])
  }
  out.push(ring[ring.length - 1])
  return out
}

function pathFromRings(rings) {
  return rings
    .filter((r) => r.length >= 4)
    .map((r) => 'M' + r.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join('L') + 'Z')
    .join('')
}

await mkdir(CACHE, { recursive: true })
await mkdir(new URL('./', OUT), { recursive: true })

console.log('• state boundaries')
const states = await cached('adm1.json', async () => {
  const res = await fetch(BOUNDARIES_URL, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`geoBoundaries download failed: ${res.status}`)
  return res.json()
})

// geoBoundaries rings use the opposite winding to d3's spherical convention,
// which d3 reads as "the whole globe minus the state". Rewind any polygon
// whose area exceeds a hemisphere.
for (const f of states.features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  for (const poly of polys) {
    if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) poly.forEach((ring) => ring.reverse())
  }
}

console.log('• power plants')
const plantsRaw = await cached('plants.json', () => overpass(PLANTS_Q))

console.log('• transmission lines')
let linesRaw = null
try {
  linesRaw = await cached('lines.json', () => overpass(LINES_Q))
} catch (err) {
  console.warn(`  ! transmission lines skipped: ${err.message}`)
}

const WIDTH = 1000
const proj = geoMercator().fitWidth(WIDTH - 20, states)
{
  // fitWidth centres vertically on the origin; shift so the top edge sits at y=10.
  const [[x0, y0]] = geoPath(proj).bounds(states)
  const [tx, ty] = proj.translate()
  proj.translate([tx + 10 - x0, ty + 10 - y0])
}
const bounds = geoPath(proj).bounds(states)
const HEIGHT = Math.ceil(bounds[1][1] + 10)

const stateOut = states.features
  .map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    const rings = polys.flatMap((poly) => poly.map((ring) => thin(ring.map((c) => proj(c)), 2.4)))
    const [cx, cy] = geoPath(proj).centroid(f)
    return {
      name: f.properties.shapeName === 'Federal Capital Territory' ? 'FCT Abuja' : f.properties.shapeName,
      iso: f.properties.shapeISO,
      d: pathFromRings(rings),
      cx: Math.round(cx),
      cy: Math.round(cy),
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

const plants = plantsRaw.elements
  .map((el) => {
    const t = el.tags ?? {}
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (lat == null || lon == null) return null
    const mw = parseMW(t['plant:output:electricity'])
    if (!t.name && mw == null) return null
    const [x, y] = proj([lon, lat])
    return {
      id: `${el.type}/${el.id}`,
      name: t.name ?? 'Unnamed facility',
      fuel: fuelOf(t),
      mw,
      operator: t.operator ?? null,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      lat: Math.round(lat * 1e4) / 1e4,
      lon: Math.round(lon * 1e4) / 1e4,
    }
  })
  .filter(Boolean)
  .sort((a, b) => (b.mw ?? -1) - (a.mw ?? -1))

let grid = null
if (linesRaw) {
  const by = { '330': [], '132': [] }
  for (const way of linesRaw.elements) {
    if (!way.geometry) continue
    const kv = String(way.tags?.voltage ?? '').includes('330000') ? '330' : '132'
    by[kv].push(thin(way.geometry.map((g) => proj([g.lon, g.lat])), 3))
  }
  const toD = (lines) =>
    lines.filter((l) => l.length > 1).map((l) => 'M' + l.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join('L')).join('')
  grid = { kv330: toD(by['330']), kv132: toD(by['132']), segments: linesRaw.elements.length }
}

const CITIES = [
  ['Abuja', 7.4951, 9.0579], ['Lagos', 3.3947, 6.4541], ['Kano', 8.592, 12.0022], ['Port Harcourt', 7.0498, 4.8156],
  ['Maiduguri', 13.151, 11.8311], ['Ibadan', 3.947, 7.3775], ['Enugu', 7.5086, 6.5244], ['Sokoto', 5.2476, 13.0059],
]
const cities = CITIES.map(([name, lon, lat]) => {
  const [x, y] = proj([lon, lat])
  return { name, x: Math.round(x), y: Math.round(y) }
})

const out = {
  generatedAt: new Date().toISOString(),
  viewBox: [0, 0, WIDTH, HEIGHT],
  sources: {
    boundaries: { name: 'geoBoundaries gbOpen — Nigeria ADM1 (GRID3)', licence: 'CC BY 4.0', url: 'https://www.geoboundaries.org/' },
    plants: { name: 'OpenStreetMap contributors', licence: 'ODbL 1.0', url: 'https://www.openstreetmap.org/copyright' },
    grid: grid ? { name: 'OpenStreetMap contributors', licence: 'ODbL 1.0', url: 'https://www.openstreetmap.org/copyright' } : null,
  },
  states: stateOut,
  cities,
  plants,
  grid,
}
await writeFile(OUT, JSON.stringify(out))
console.log(`✓ ${stateOut.length} states, ${plants.length} plants, grid: ${grid ? grid.segments + ' ways' : 'none'}`)
