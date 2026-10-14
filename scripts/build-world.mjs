#!/usr/bin/env node
/**
 * Builds the global reference data behind /countries and the world maps.
 * Runs at development time; output is committed so production never
 * depends on these upstream services.
 *
 * Sources
 *  - Country shapes:   Natural Earth 1:110m Admin 0 — public domain
 *  - Country registry: World Bank country API (regions, income groups) — CC BY 4.0
 *  - Currencies, capitals, flags: mledoze/countries — ODbL 1.0
 *  - Power plants:     WRI Global Power Plant Database v1.3 (2021) — CC BY 4.0
 *
 * Output
 *  - src/data/world/countries.json  (metadata + power-plant summary per country)
 *  - src/data/world/map.json        (Equal Earth projected SVG paths)
 *
 * Usage: node scripts/build-world.mjs [--refresh]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { geoArea, geoEqualEarth, geoPath } from 'd3-geo'

const UA = 'CEII-build/1.0 (https://centreforenergy.org)'
const CACHE = new URL('../.cache/world/', import.meta.url)
const OUT = new URL('../src/data/world/', import.meta.url)
const refresh = process.argv.includes('--refresh')

const NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
const MLEDOZE_URL = 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json'
const WB_URL = 'https://api.worldbank.org/v2/country?format=json&per_page=400'
const GPPD_URL = 'https://wri-dataportal-prod.s3.amazonaws.com/manual/global_power_plant_database_v_1_3.zip'

await mkdir(CACHE, { recursive: true })
await mkdir(OUT, { recursive: true })

async function cachedJSON(name, url) {
  const file = new URL(name, CACHE)
  if (!refresh && existsSync(file)) return JSON.parse(await readFile(file, 'utf8'))
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${url} → ${res.status}`)
  const text = await res.text()
  await writeFile(file, text)
  return JSON.parse(text)
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes). */
function parseCSV(text) {
  const rows = []
  let row = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') q = false
      else field += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

console.log('• World Bank country registry')
const wb = (await cachedJSON('wb-countries.json', WB_URL))[1]
const economies = wb.filter((c) => c.region?.id && c.region.id !== 'NA')
const aggregates = wb.filter((c) => c.region?.id === 'NA').map((c) => ({ iso3: c.id, name: c.name }))

console.log('• currencies, capitals, flags')
const md = await cachedJSON('mledoze.json', MLEDOZE_URL)
const mdBy = new Map(md.map((c) => [c.cca3, c]))

console.log('• power plants (WRI GPPD v1.3)')
const gppdCsv = new URL('global_power_plant_database.csv', CACHE)
if (!existsSync(gppdCsv)) {
  const zip = new URL('gppd.zip', CACHE)
  const res = await fetch(GPPD_URL, { headers: { 'User-Agent': UA } })
  await writeFile(zip, Buffer.from(await res.arrayBuffer()))
  execFileSync('unzip', ['-o', '-q', zip.pathname, 'global_power_plant_database.csv', '-d', CACHE.pathname])
}
const plants = parseCSV(await readFile(gppdCsv, 'utf8'))
const byCountry = new Map()
for (const p of plants) {
  const mw = Number(p.capacity_mw)
  if (!Number.isFinite(mw)) continue
  const e = byCountry.get(p.country) ?? { count: 0, mw: 0, byFuel: {}, list: [] }
  e.count++
  e.mw += mw
  e.byFuel[p.primary_fuel] = (e.byFuel[p.primary_fuel] ?? 0) + mw
  e.list.push({ name: p.name, fuel: p.primary_fuel, mw, year: p.commissioning_year ? Math.round(Number(p.commissioning_year)) : null, owner: p.owner || null })
  byCountry.set(p.country, e)
}

const countries = economies
  .map((c) => {
    const m = mdBy.get(c.id)
    const g = byCountry.get(c.id)
    return {
      iso3: c.id,
      iso2: c.iso2Code,
      name: c.name,
      common: m?.name?.common ?? c.name,
      slug: slugify(m?.name?.common ?? c.name),
      region: c.region.value.trim(),
      regionId: c.region.id,
      income: c.incomeLevel?.value ?? null,
      capital: c.capitalCity || m?.capital?.[0] || null,
      lat: c.latitude ? Number(c.latitude) : m?.latlng?.[0] ?? null,
      lon: c.longitude ? Number(c.longitude) : m?.latlng?.[1] ?? null,
      // World Bank codes like XK (Kosovo) are not in the flag dataset but have emoji flags.
      flag: m?.flag ?? (/^X[A-Z]$|^[A-Z]{2}$/.test(c.iso2Code) && c.iso2Code !== 'JG' ? String.fromCodePoint(...[...c.iso2Code].map((ch) => 0x1f1a5 + ch.charCodeAt(0))) : ''),
      currencies: m ? Object.keys(m.currencies ?? {}) : [],
      plants: g
        ? {
            count: g.count,
            mw: Math.round(g.mw),
            byFuel: Object.fromEntries(Object.entries(g.byFuel).map(([k, v]) => [k, Math.round(v)]).sort((a, b) => b[1] - a[1])),
            top: g.list.sort((a, b) => b.mw - a.mw).slice(0, 12).map((p) => ({ ...p, mw: Math.round(p.mw * 10) / 10 })),
          }
        : null,
    }
  })
  .sort((a, b) => a.common.localeCompare(b.common))

// Guard against slug collisions.
const seen = new Map()
for (const c of countries) {
  if (seen.has(c.slug)) c.slug = `${c.slug}-${c.iso3.toLowerCase()}`
  seen.set(c.slug, c.iso3)
}

console.log('• world map')
const ne = await cachedJSON('ne110.json', NE_URL)
for (const f of ne.features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  for (const poly of polys) if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) poly.forEach((r) => r.reverse())
}
const features = ne.features.filter((f) => f.properties.ADM0_A3 !== 'ATA')
const proj = geoEqualEarth().fitWidth(1000, { type: 'FeatureCollection', features })
const path = geoPath(proj).digits(0)
const [[, y0], [, y1]] = geoPath(proj).bounds({ type: 'FeatureCollection', features })
const NE_FIX = { SDS: 'SSD', KOS: 'XKX', PSX: 'PSE', SAH: 'ESH' }
const shapes = features.map((f) => {
  const a3 = NE_FIX[f.properties.ADM0_A3] ?? f.properties.ADM0_A3
  const [cx, cy] = geoPath(proj).centroid(f)
  return { iso3: a3, name: f.properties.NAME, d: path(f), cx: Math.round(cx), cy: Math.round(cy - y0) }
})
// Shift so the top edge sits at y=0.
const shift = (d) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${x},${Math.round(Number(y) - y0)}`)
for (const s of shapes) s.d = shift(s.d)

await writeFile(new URL('countries.json', OUT), JSON.stringify({ generatedAt: new Date().toISOString(), countries, aggregates }))
await writeFile(new URL('map.json', OUT), JSON.stringify({ viewBox: [0, 0, 1000, Math.ceil(y1 - y0)], shapes }))
const withPlants = countries.filter((c) => c.plants).length
console.log(`✓ ${countries.length} economies (${withPlants} with plant data), ${aggregates.length} aggregates, ${shapes.length} map shapes`)
