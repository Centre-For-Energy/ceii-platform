#!/usr/bin/env node
/**
 * Downloads this month's DB-IP "IP to Country Lite" database (CC BY 4.0)
 * into data/geoip/. Run monthly (the deploy ships whatever is present).
 * Attribution required: "IP Geolocation by DB-IP" (see /legal/credits).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

const ym = new Date().toISOString().slice(0, 7)
const url = `https://download.db-ip.com/free/dbip-country-lite-${ym}.mmdb.gz`
const res = await fetch(url)
if (!res.ok) throw new Error(`${url} → ${res.status}`)
await mkdir(new URL('../data/geoip/', import.meta.url), { recursive: true })
await writeFile(new URL('../data/geoip/dbip-country-lite.mmdb', import.meta.url), gunzipSync(Buffer.from(await res.arrayBuffer())))
console.log(`✓ DB-IP country lite ${ym}`)
