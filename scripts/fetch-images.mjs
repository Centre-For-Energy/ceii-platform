#!/usr/bin/env node
/**
 * Fetches the site's photography from Wikimedia Commons and records
 * licence + attribution for every file in src/data/image-credits.json.
 *
 * Only freely licensed files are accepted (CC0, public domain, CC BY,
 * CC BY-SA). Anything else aborts the run, so an unlicensed image can never
 * slip into the build. Re-run with `node scripts/fetch-images.mjs` after
 * editing the IMAGES list.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const UA = 'CEII-build/1.0 (https://centreforenergy.org; info@centreforenergy.org)'
const OUT_DIR = new URL('../public/images/', import.meta.url)
const CREDITS = new URL('../src/data/image-credits.json', import.meta.url)
const WIDTHS = [960, 1600, 2560]
const ALLOWED = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/i

/** slug → Commons file title, plus the alt text we publish with it. */
const IMAGES = [
  { slug: 'offshore-dusk', title: 'File:Marco Polo at Dusk.jpg', alt: 'Offshore oil and gas production platform lit at dusk, with a gas flare' },
  { slug: 'offshore-holstein', title: 'File:Holstein at Dusk.jpg', alt: 'Offshore production platform at twilight' },
  { slug: 'national-assembly', title: 'File:The National Assembly Globe.jpg', alt: 'The National Assembly complex, Abuja' },
  { slug: 'abuja-aso-rock', title: 'File:View of Abuja from Katampe hill 07.jpg', alt: 'Abuja and Aso Rock seen from Katampe Hill' },
  { slug: 'abuja-grid', title: 'File:View of Abuja from Katampe hill 02.jpg', alt: 'High-voltage lines and a substation on the edge of Abuja below Katampe Hill' },
  { slug: 'abuja-city', title: 'File:View of Abuja from Katampe hill 05.jpg', alt: 'Abuja’s skyline from Katampe Hill' },
  { slug: 'abuja-gate', title: 'File:Abuja city gate.jpg', alt: 'The Abuja City Gate' },
  { slug: 'ptdf-abuja', title: 'File:Petroleum Technology Development Fund Abuja.jpg', alt: 'Petroleum Technology Development Fund headquarters, Abuja' },
  { slug: 'minigrid-bayelsa', title: 'File:Mini-Grid Bayelsa.jpg', alt: 'A solar mini-grid among palms and river creeks in Bayelsa State' },
  { slug: 'solar-irrigation', title: 'File:SOLAR POWER IRRIGATION RICE FARMING.jpg', alt: 'Solar panels powering irrigation on a rice farm' },
  { slug: 'solar-karibib', title: 'File:Solar Power Plant Karibib.jpg', alt: 'Aerial view of a utility-scale solar power plant in the African savannah' },
  { slug: 'solar-thermal', title: 'File:PS20 & PS10 solar power plants.jpg', alt: 'Concentrated solar power towers surrounded by fields of mirrors' },
  { slug: 'offshore-wind', title: 'File:Middelgrunden offshore wind farm 03.jpg', alt: 'Offshore wind turbines at sea' },
]

const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

async function info(title) {
  const url = new URL('https://commons.wikimedia.org/w/api.php')
  Object.entries({
    action: 'query', format: 'json', titles: title, prop: 'imageinfo',
    iiprop: 'url|size|extmetadata', iiurlwidth: '2560',
  }).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  const page = Object.values((await res.json()).query.pages)[0]
  if (!page.imageinfo) throw new Error(`Not found on Commons: ${title}`)
  return page.imageinfo[0]
}

await mkdir(OUT_DIR, { recursive: true })
const credits = {}
for (const img of IMAGES) {
  const ii = await info(img.title)
  const m = ii.extmetadata
  const licence = m.LicenseShortName?.value ?? ''
  if (!ALLOWED.test(licence)) throw new Error(`${img.title}: licence "${licence}" is not on the allow-list`)
  const res = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${img.title}: download failed (${res.status})`)
  const raw = new URL(`${img.slug}.src.jpg`, OUT_DIR)
  await writeFile(raw, Buffer.from(await res.arrayBuffer()))
  // Re-encode to two responsive widths with macOS `sips` or ImageMagick if present.
  for (const w of WIDTHS) {
    const out = fileURLToPath(new URL(`${img.slug}-${w}.jpg`, OUT_DIR))
    try { execFileSync('magick', [fileURLToPath(raw), '-resize', `${w}x>`, '-strip', '-quality', '78', '-interlace', 'Plane', out]) }
    catch { execFileSync('sips', ['-Z', String(w), '-s', 'formatOptions', '78', fileURLToPath(raw), '--out', out], { stdio: 'ignore' }) }
  }
  // WebP companions (≈4× smaller). Requires `cwebp` (brew install webp).
  for (const w of WIDTHS) {
    const jpg = fileURLToPath(new URL(`${img.slug}-${w}.jpg`, OUT_DIR))
    try { execFileSync('cwebp', ['-quiet', '-q', '72', jpg, '-o', jpg.replace(/\.jpg$/, '.webp')]) }
    catch { console.warn(`  ! cwebp not available — ${img.slug}-${w}.webp not generated`) }
  }
  await rm(raw)
  credits[img.slug] = {
    alt: img.alt,
    title: img.title.replace(/^File:/, ''),
    author: strip(m.Artist?.value) || 'Unknown',
    licence,
    licenceUrl: m.LicenseUrl?.value ?? null,
    source: ii.descriptionurl,
    width: ii.thumbwidth,
    height: ii.thumbheight,
  }
  console.log(`✓ ${img.slug}  ${licence}  ${credits[img.slug].author}`)
}
await writeFile(CREDITS, JSON.stringify(credits, null, 2) + '\n')
