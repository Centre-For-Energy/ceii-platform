#!/usr/bin/env node
/**
 * Copies the current data snapshots (var/cache) into seed/, which ships with
 * every release. A freshly deployed server therefore shows real, dated data
 * labelled "Last known" until its first refresh — never an empty page and
 * never a fabricated value. Run after `npm run dev` has refreshed the cache.
 */
import { copyFile, mkdir, readdir, readFile } from 'node:fs/promises'

const SRC = new URL('../var/cache/', import.meta.url)
const DST = new URL('../seed/', import.meta.url)
await mkdir(DST, { recursive: true })
// Per-country solar forecasts are fetched on demand and are not worth shipping.
for (const f of (await readdir(SRC)).filter((f) => f.endsWith('.json') && !/^solar-[a-z]{3}\.json$/.test(f))) {
  const body = JSON.parse(await readFile(new URL(f, SRC), 'utf8'))
  await copyFile(new URL(f, SRC), new URL(f, DST))
  const when = body.fetchedAt ? `retrieved ${new Date(body.fetchedAt).toISOString()}` : `${Array.isArray(body) ? body.length : 0} records`
  console.log(`✓ ${f}  ${when}`)
}
