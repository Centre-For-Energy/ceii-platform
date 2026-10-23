#!/usr/bin/env node
/**
 * Google Search Console from the command line, as the site's service account
 * (added as an Owner of the property in Search Console).
 *
 *   node scripts/gsc.mjs sites                    properties this account can see
 *   node scripts/gsc.mjs submit                   (re)submit the sitemaps
 *   node scripts/gsc.mjs sitemaps                 sitemap status, errors, indexed counts
 *   node scripts/gsc.mjs inspect <url|path> …     index status of pages (URL Inspection API)
 *   node scripts/gsc.mjs coverage [section]       inspect every URL in a sitemap section
 *   node scripts/gsc.mjs queries [days]           top search queries and pages
 *
 * Key file: GSC_KEY_FILE or .secrets/gsc-service-account.json (never committed).
 */
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const SITE = 'https://centreforenergy.org'
const PROPERTY = process.env.GSC_PROPERTY ?? 'sc-domain:centreforenergy.org'
const SITEMAPS = [`${SITE}/sitemap.xml`, `${SITE}/news-sitemap.xml`]
const key = JSON.parse(readFileSync(process.env.GSC_KEY_FILE ?? '.secrets/gsc-service-account.json', 'utf8'))

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
async function token() {
  const now = Math.floor(Date.now() / 1000)
  const head = b64({ alg: 'RS256', typ: 'JWT' })
  const claim = b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(key.private_key).toString('base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }) })
  const j = await r.json()
  if (!j.access_token) throw new Error(`Sign-in failed: ${JSON.stringify(j)}`)
  return j.access_token
}
const T = await token()
async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${T}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  if (!r.ok) throw new Error(`${r.status} ${text.slice(0, 400)}`)
  return text ? JSON.parse(text) : {}
}
const WM = 'https://www.googleapis.com/webmasters/v3'
const prop = encodeURIComponent(PROPERTY)
const abs = (u) => (u.startsWith('http') ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`)

async function inspect(url) {
  const j = await api('POST', 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: abs(url), siteUrl: PROPERTY })
  const r = j.inspectionResult?.indexStatusResult ?? {}
  const rich = j.inspectionResult?.richResultsResult
  const issues = (rich?.detectedItems ?? []).flatMap((d) => (d.items ?? []).flatMap((it) => (it.issues ?? []).map((i) => `${d.richResultType}: ${i.severity} ${i.issueMessage}`)))
  return {
    url: abs(url).replace(SITE, '') || '/', verdict: r.verdict, coverage: r.coverageState, crawled: r.lastCrawlTime ?? '',
    canonical: r.googleCanonical && r.googleCanonical !== abs(url) ? r.googleCanonical : '',
    ...(rich ? { rich: `${rich.verdict} ${(rich.detectedItems ?? []).map((d) => d.richResultType).join(', ')}`, issues } : {}),
  }
}

const [cmd = 'sites', ...args] = process.argv.slice(2)
if (cmd === 'sites') {
  console.log((await api('GET', `${WM}/sites`)).siteEntry ?? 'No properties: add the service account as an Owner in Search Console.')
} else if (cmd === 'submit') {
  for (const s of SITEMAPS) { await api('PUT', `${WM}/sites/${prop}/sitemaps/${encodeURIComponent(s)}`); console.log('submitted', s) }
} else if (cmd === 'sitemaps') {
  for (const s of (await api('GET', `${WM}/sites/${prop}/sitemaps`)).sitemap ?? []) {
    console.log(`${s.path}  submitted ${s.lastSubmitted ?? '-'}  downloaded ${s.lastDownloaded ?? 'pending'}  errors ${s.errors ?? 0}  warnings ${s.warnings ?? 0}  pending ${s.isPending}`)
    for (const c of s.contents ?? []) console.log(`   ${c.type}: ${c.submitted} submitted, ${c.indexed ?? '?'} indexed`)
  }
} else if (cmd === 'inspect') {
  for (const u of args) console.log(await inspect(u))
} else if (cmd === 'coverage') {
  const section = args[0] ?? 'pages'
  const xml = await (await fetch(`${SITE}/sitemaps/${section}.xml`)).text()
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  const tally = {}
  for (const u of urls) {
    const r = await inspect(u)
    tally[r.coverage ?? 'unknown'] = (tally[r.coverage ?? 'unknown'] ?? 0) + 1
    if (r.verdict !== 'PASS') console.log(`${r.verdict ?? '?'}  ${r.coverage ?? ''}  ${r.url}`)
    for (const i of r.issues ?? []) console.log(`   rich  ${i}  ${r.url}`)
    if (r.canonical) console.log(`   canonical  ${r.url} -> ${r.canonical}`)
  }
  console.log(section, tally)
} else if (cmd === 'queries') {
  const days = Number(args[0] ?? 28)
  const end = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10)
  const start = new Date(Date.now() - (days + 2) * 86_400_000).toISOString().slice(0, 10)
  for (const dim of ['query', 'page']) {
    const j = await api('POST', `${WM}/sites/${prop}/searchAnalytics/query`, { startDate: start, endDate: end, dimensions: [dim], rowLimit: 25 })
    console.log(`\nTop ${dim}s ${start} to ${end}`)
    for (const r of j.rows ?? []) console.log(`${String(r.clicks).padStart(5)} clicks ${String(r.impressions).padStart(7)} impr  pos ${r.position.toFixed(1).padStart(5)}  ${r.keys[0]}`)
    if (!j.rows) console.log('  no data yet')
  }
} else if (!['prune', 'pages'].includes(cmd)) console.log('Commands: sites, submit, sitemaps, inspect, coverage, queries, prune, pages')

// Maintenance commands (appended): remove stale sitemaps; list every page Google has shown in search.
if (cmd === 'prune') {
  for (const s of (await api('GET', `${WM}/sites/${prop}/sitemaps`)).sitemap ?? []) {
    if (SITEMAPS.includes(s.path)) continue
    await api('DELETE', `${WM}/sites/${prop}/sitemaps/${encodeURIComponent(s.path)}`)
    console.log('removed', s.path)
  }
} else if (cmd === 'pages') {
  const end = new Date().toISOString().slice(0, 10)
  const start = new Date(Date.now() - 480 * 86_400_000).toISOString().slice(0, 10)
  const j = await api('POST', `${WM}/sites/${prop}/searchAnalytics/query`, { startDate: start, endDate: end, dimensions: ['page'], rowLimit: 1000 })
  for (const r of j.rows ?? []) console.log(`${String(r.clicks).padStart(4)} ${String(r.impressions).padStart(6)}  ${r.keys[0]}`)
  if (!j.rows) console.log('no search data')
}
