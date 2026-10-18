/**
 * The CEII Desk: the Centre's automated newsroom.
 *
 * For each new story on the wire it gathers every outlet covering the same
 * event, reads the original reporting as fact input, and has Claude write an
 * original CEII article in house style: our own words, combined across
 * sources, with CEII's own data for context. Every article credits and links
 * the reporting it draws on, and is labelled as written by the CEII Desk.
 *
 * Guard rails:
 *  - Facts may come only from the source reporting or the CEII data supplied.
 *  - Drafts that reuse long passages verbatim from a source are rejected.
 *  - Sites whose robots.txt disallows us are not fetched; their feed excerpt is used.
 *  - A daily article cap bounds cost; usage is recorded per day.
 *
 * Runs from cron via POST /api/desk/run. Works with any of these writers:
 *   - Google Gemini (free tier):  DESK_API_KEY from aistudio.google.com, DESK_PROVIDER=gemini (default model gemini-3.5-flash-lite: the free tier's most available)
 *   - Cloudflare Workers AI (free daily allowance): DESK_PROVIDER=cloudflare, CF_ACCOUNT_ID, DESK_API_KEY (API token)
 *   - Groq (free tier):           DESK_PROVIDER=groq, DESK_API_KEY
 *   - Anthropic Claude:           ANTHROPIC_API_KEY (or DESK_PROVIDER=anthropic + DESK_API_KEY)
 *   - any OpenAI-compatible API:  DESK_PROVIDER=openai, DESK_API_URL, DESK_API_KEY, DESK_MODEL
 * It stays off until one is configured.
 */
import { dataDir, getDb, now, slugify } from '@/lib/cms/db'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { env } from '@/lib/env'
import { getCrude, getFx, getIndicators, getNews } from '@/lib/data'
import type { NewsItem } from '@/lib/data/sources'
import { newsSlug } from '@/lib/data/newsroom'
import { COUNTRIES, countryByIso } from '@/lib/countries'
import { extractArticle } from './extract'

export interface DeskArticle {
  id: number; slug: string; title: string; standfirst: string; body: string; topic: string | null
  countries: string[]; sources: { name: string; url: string; title: string }[]; key_points: string[]
  status: 'published' | 'withdrawn'; model: string | null; words: number; published_at: string; created_at: string
}

type Provider = 'anthropic' | 'gemini' | 'cloudflare' | 'groq' | 'openai'
const PROVIDER = (): Provider => (env('DESK_PROVIDER') as Provider | undefined) ?? (env('ANTHROPIC_API_KEY') ? 'anthropic' : 'gemini')
const KEY = () => env('DESK_API_KEY') ?? (PROVIDER() === 'anthropic' ? env('ANTHROPIC_API_KEY') : undefined)
const DEFAULTS: Record<Provider, { url: () => string; model: string }> = {
  anthropic: { url: () => 'https://api.anthropic.com/v1/messages', model: 'claude-sonnet-5-5' },
  gemini: { url: () => 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-3.5-flash-lite' },
  cloudflare: { url: () => `https://api.cloudflare.com/client/v4/accounts/${env('CF_ACCOUNT_ID')}/ai/v1/chat/completions`, model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
  groq: { url: () => 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile' },
  openai: { url: () => env('DESK_API_URL') ?? '', model: 'gpt-4o-mini' },
}
const MODEL = () => env('DESK_MODEL') ?? DEFAULTS[PROVIDER()].model
const API = () => env('DESK_API_URL') ?? DEFAULTS[PROVIDER()].url()
export const deskConfigured = () => Boolean(KEY()) && (PROVIDER() !== 'cloudflare' || Boolean(env('CF_ACCOUNT_ID'))) && Boolean(API())
export const deskWriter = () => ({ provider: PROVIDER(), model: MODEL() })
/** Quality over volume: a few well-sourced articles a day, not a flood of rewrites. */
const DAILY_LIMIT = () => Number(env('DESK_DAILY_LIMIT') ?? 30)
const MIN_WORDS = 300
const PER_RUN = () => Number(env('DESK_PER_RUN') ?? 6)
const WINDOW_MS = 36 * 3600_000

// "May" is left out: as a verb it is far more common in headlines.
const MONTHS = ['January', 'February', 'March', 'April', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const ACRONYMS = ['OPEC', 'OPEC+', 'NNPC', 'NNPCL', 'NUPRC', 'NMDPRA', 'NERC', 'NBET', 'TCN', 'CBN', 'FEC', 'FG', 'IMF', 'IEA', 'EIA', 'IRENA', 'AfDB', 'ECOWAS', 'LNG', 'LPG', 'CNG', 'PMS', 'AGO', 'NLNG', 'EU', 'UK', 'USA', 'UAE', 'UN', 'COP28', 'COP29', 'COP30', 'IPO', 'GDP', 'CEO', 'MW', 'GW', 'TWh', 'BPD']
const PROPER = new Map<string, string>([...MONTHS, ...ACRONYMS, ...COUNTRIES.map((c) => c.common), 'Dangote', 'Chevron', 'ExxonMobil', 'TotalEnergies', 'Eni', 'Seplat', 'Africa', 'Europe', 'Asia', 'Niger Delta', 'Lagos', 'Abuja', 'Brent', 'WTI'].map((w) => [w.toLowerCase(), w]))
/** Sentence case done right: restores capitals on names, acronyms and months that a writer lowercased. */
export function properCase(text: string) {
  let out = text
  for (const [low, proper] of PROPER) {
    if (!proper.includes(' ')) continue
    out = out.replace(new RegExp(`\\b${low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), proper)
  }
  return out.replace(/[A-Za-z][A-Za-z0-9+]*/g, (w) => PROPER.get(w.toLowerCase()) ?? w)
}

const row = (r: Record<string, unknown> | undefined): DeskArticle | null =>
  r ? ({ ...(r as unknown as DeskArticle), title: properCase(String(r.title)), standfirst: properCase(String(r.standfirst)), countries: JSON.parse(String(r.countries)), sources: JSON.parse(String(r.sources)), key_points: JSON.parse(String(r.key_points)) }) : null

export function deskForLink(link: string) {
  return row(getDb().prepare(`SELECT d.* FROM desk_links l JOIN desk d ON d.id = l.desk_id WHERE l.link = ? AND d.status = 'published'`).get(link) as Record<string, unknown> | undefined)
}
/** Links that have a published CEII Desk article. */
export function deskLinkSet(): Set<string> {
  const rows = getDb().prepare(`SELECT l.link FROM desk_links l JOIN desk d ON d.id = l.desk_id WHERE d.status = 'published' AND d.published_at > ?`).all(new Date(Date.now() - 120 * 86_400_000).toISOString()) as { link: string }[]
  return new Set(rows.map((r) => r.link))
}
/**
 * The news item a Desk article was written from, rebuilt from the article's own
 * record. Used when that item has left both the live feed and the archive (for
 * example after the publisher edited its headline): the article keeps its address.
 */
export function deskStoryForSlug(slug: string): NewsItem | null {
  for (const d of listDesk(5000)) {
    const first = d.sources[0]
    if (d.status !== 'published' || !first || newsSlug({ title: first.title, link: first.url }) !== slug) continue
    return { title: first.title, link: first.url, source: first.name, sourceId: '', kind: 'press', publishedAt: d.published_at, topics: (d.topic ? [d.topic] : []) as NewsItem['topics'], excerpt: d.standfirst, via: 'rss', countries: d.countries }
  }
  return null
}
export function listDesk(limit = 100) {
  return (getDb().prepare('SELECT * FROM desk ORDER BY published_at DESC LIMIT ?').all(limit) as Record<string, unknown>[]).map((r) => row(r)!)
}
export const setDeskStatus = (id: number, status: 'published' | 'withdrawn') => getDb().prepare('UPDATE desk SET status = ? WHERE id = ?').run(status, id)
export function deskUsage(days = 30) {
  return getDb().prepare('SELECT * FROM desk_usage ORDER BY day DESC LIMIT ?').all(days) as { day: string; articles: number; input_tokens: number; output_tokens: number }[]
}

/* ── Clustering: one article per real-world story, however many outlets ran it ── */

const STOP = new Set('the a an and or of to in on for with at by from as is are was were be its it this that new says said will could after over amid into than more about up out per year years week first plans plan set sets deal'.split(' '))
const tokens = (t: string) => new Set(t.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)))
function similar(a: Set<string>, b: Set<string>) {
  let inter = 0
  for (const w of a) if (b.has(w)) inter++
  return inter / Math.max(1, Math.min(a.size, b.size))
}
export function cluster(items: NewsItem[]) {
  const groups: { lead: NewsItem; items: NewsItem[]; t: Set<string> }[] = []
  for (const it of [...items].sort((a, b) => a.publishedAt.localeCompare(b.publishedAt))) {
    const t = tokens(it.title)
    const g = groups.find((g) => similar(g.t, t) >= 0.6 && Math.abs(Date.parse(g.lead.publishedAt) - Date.parse(it.publishedAt)) < WINDOW_MS)
    if (g) { if (!g.items.some((x) => x.source === it.source)) g.items.push(it) } else groups.push({ lead: it, items: [it], t })
  }
  return groups
}
/**
 * True when a story's headline matches one the Desk covered recently (its own
 * headline or a source headline), so a second outlet reporting the same event
 * hours later does not produce a second article.
 */
export function alreadyCovered(title: string, covered: string[]) {
  const t = tokens(title)
  return t.size >= 3 && covered.some((c) => similar(tokens(c), t) >= 0.6)
}
const COVERED_MS = 24 * 3600_000
function recentHeadlines() {
  const rows = getDb().prepare('SELECT title, sources FROM desk WHERE created_at > ?').all(new Date(Date.now() - COVERED_MS).toISOString()) as { title: string; sources: string | null }[]
  return rows.flatMap((r) => [r.title, ...((JSON.parse(r.sources ?? '[]') as { title?: string }[]).map((s) => s.title ?? '').filter(Boolean))])
}

// World Bank regions put North Africa with the Middle East, so those five are listed.
const NORTH_AFRICA = new Set(['DZA', 'EGY', 'LBY', 'MAR', 'TUN'])
const african = (i: NewsItem) => /nigeria|africa/i.test(i.title) || (i.countries ?? []).some((c) => NORTH_AFRICA.has(c) || countryByIso(c)?.region === 'Sub-Saharan Africa')
/**
 * Worth a CEII article: reported by two or more outlets, from an official
 * source, or clearly about a particular country (readers come from every
 * country, and each sees the news about their own). A single outlet's story
 * tied to no country, such as a product launch, stays a headline.
 */
export const eligible = (g: { items: NewsItem[] }) => g.items.length >= 2 || g.items.some((i) => i.kind === 'official' || african(i) || Boolean(i.countries?.length))
/** At most this many articles a day about any one country, so the daily quota covers the world. */
const PER_COUNTRY = () => Number(env('DESK_PER_COUNTRY') ?? 4)
/** Articles already published today per country (first country of each). */
function countriesToday() {
  const rows = getDb().prepare('SELECT countries FROM desk WHERE created_at >= ?').all(`${now().slice(0, 10)}T00:00:00`) as { countries: string | null }[]
  const m = new Map<string, number>()
  for (const r of rows) { const iso = (JSON.parse(r.countries ?? '[]') as string[])[0]; if (iso) m.set(iso, (m.get(iso) ?? 0) + 1) }
  return m
}

/** Stories most worth a full article first: official, Nigeria and Africa, widely covered, newest. */
const priority = (g: { lead: NewsItem; items: NewsItem[] }) =>
  (g.items.some((i) => i.kind === 'official') ? 3 : 0) + (g.items.some((i) => i.countries?.includes('NGA')) ? 3 : 0) +
  (g.items.some(african) ? 1 : 0) + (g.items.some((i) => i.countries?.length) ? 1 : 0) + Math.min(3, g.items.length - 1) * 3 + Date.parse(g.lead.publishedAt) / 1e13

/* ── Plagiarism guard ── */

const shingles = (text: string, n = 9) => {
  const w = text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean)
  const out = new Set<string>()
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' '))
  return out
}
/** The draft's word runs that also appear in a source, merged into readable phrases (for the rewrite request). */
export function copiedPhrases(draft: string, sources: string[], n = 9) {
  const src = new Set(sources.flatMap((s) => [...shingles(s, n)]))
  const w = draft.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean)
  const out: string[] = []
  let start = -1, end = -1
  for (let i = 0; i + n <= w.length; i++) {
    if (!src.has(w.slice(i, i + n).join(' '))) continue
    if (i <= end) end = i + n
    else { if (start >= 0) out.push(w.slice(start, end).join(' ')); start = i; end = i + n }
  }
  if (start >= 0) out.push(w.slice(start, end).join(' '))
  return out
}

export function verbatimOverlap(draft: string, sources: string[]) {
  const d = shingles(draft)
  let hits = 0
  for (const s of sources) for (const sh of shingles(s)) if (d.has(sh)) hits++
  return hits
}

/* ── Writing ── */

const SYSTEM = `You are the CEII Desk, the newsroom of the Centre for Energy Investment and Innovation (CEII), an energy policy and investment think tank in Abuja, Nigeria.

You write original news articles for centreforenergy.org from reporting by other outlets. Your readers are policymakers, investors, regulators and energy professionals in Nigeria, Africa and worldwide.

Rules you must follow without exception:
1. FACTS: Use only facts stated in the SOURCE REPORTING or the CEII DATA provided. Never invent or estimate numbers, names, dates, quotes, or outcomes. If a detail is not in the material, leave it out. If sources disagree, say so and attribute each version.
2. ORIGINAL WORDING: Write entirely in your own words and structure. Do not copy or closely paraphrase sentences from the sources. You may quote a person's words only if the source quotes them directly, at most one short quote (under 25 words) per article, attributed to the speaker and the outlet.
3. ATTRIBUTION: Attribute key claims in the text ("according to Reuters", "Punch reported"). The source list is added automatically after your article.
4. CONTEXT: Where it is relevant, use the CEII DATA to explain why the story matters, stating the year and source of each figure. Do not force data in when it does not fit.
5. STYLE: British English. Clear, neutral, authoritative, no hype, no opinion presented as fact, no exclamation marks, no clichés ("game-changer", "landmark", "in today's fast-paced world"). Short paragraphs. Sentence-case headline under 90 characters, no clickbait; proper nouns, acronyms and month names keep their capitals (OPEC, NNPC, September, Nigeria).
6. LENGTH: At least 300 words and up to 800 when the material is rich. Never pad: reach the length with analysis, not repetition.
7. ANALYSIS: Every article must include a section headed exactly "## Why it matters" that explains the significance for Nigeria, Africa or energy investors, using the CEII DATA where it is relevant. This is the Centre's own contribution; it must not simply restate the news.

Respond with only a JSON object, no other text:
{"headline": string, "standfirst": string (one sentence, under 40 words), "key_points": [3 to 4 short strings], "body_markdown": string (paragraphs with up to three "## " subheadings; one must be "## Why it matters"; others may be "## What happened" or "## What comes next"; no title, no source list), "topic": one of "power","oil","gas","renewables","policy","markets", "countries": [ISO 3166-1 alpha-3 codes of countries the story is about]}`

async function contextData(countries: string[]) {
  const [crude, fx, wb] = await Promise.all([getCrude(), getFx(), getIndicators()])
  const lines: string[] = []
  for (const s of crude.data?.series ?? []) {
    const l = s.points.at(-1)
    if (l) lines.push(`${s.name} spot price: ${l.value} ${s.unit} on ${l.date} (US EIA)`)
  }
  if (fx.data?.usd?.NGN) lines.push(`Naira reference rate: ${fx.data.usd.NGN.toFixed(2)} per US dollar today (open.er-api.com)`)
  const IND: [string, string][] = [['EG.ELC.ACCS.ZS', 'Access to electricity, % of population'], ['EG.ELC.RNEW.ZS', 'Renewable share of electricity output, %'], ['EG.USE.ELEC.KH.PC', 'Electricity use per person, kWh'], ['EG.CFT.ACCS.ZS', 'Access to clean cooking, % of population'], ['TX.VAL.FUEL.ZS.UN', 'Fuel exports, % of merchandise exports']]
  for (const iso of [...countries.slice(0, 3), 'WLD']) {
    const name = iso === 'WLD' ? 'World' : countryByIso(iso)?.common ?? iso
    for (const [code, label] of IND) {
      const l = wb.data?.[code]?.series[iso]?.at(-1)
      if (l) lines.push(`${name}, ${label}: ${Math.round(l.value * 10) / 10} in ${l.year} (World Bank)`)
    }
  }
  return lines.join('\n')
}

interface Draft { headline: string; standfirst: string; key_points: string[]; body_markdown: string; topic: string; countries: string[] }

/** Free tiers allow only a few requests a minute: space calls out (DESK_MIN_GAP_MS, default 7 s for Gemini). */
let lastCall = 0
async function pace() {
  const gap = Number(env('DESK_MIN_GAP_MS') ?? (PROVIDER() === 'gemini' ? 7000 : 0))
  const wait = lastCall + gap - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  lastCall = Date.now()
}

async function callModel(user: string): Promise<{ draft: Draft; usage: { input_tokens: number; output_tokens: number } }> {
  const anthropic = PROVIDER() === 'anthropic'
  const res = await fetch(API(), {
    method: 'POST',
    // Free tiers can take well over a minute per article; a run never overlaps the next (see runDesk).
    signal: AbortSignal.timeout(Number(env('DESK_TIMEOUT_MS') ?? 240_000)),
    headers: anthropic
      ? { 'content-type': 'application/json', 'x-api-key': KEY()!, 'anthropic-version': '2023-06-01' }
      : { 'content-type': 'application/json', authorization: `Bearer ${KEY()}` },
    body: JSON.stringify(anthropic
      ? { model: MODEL(), max_tokens: 2500, system: SYSTEM, messages: [{ role: 'user', content: user }] }
      : {
          model: MODEL(), temperature: 0.3, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }],
          ...(PROVIDER() === 'cloudflare' ? {} : { response_format: { type: 'json_object' } }),
          // Gemini "thinks" before answering and bills it as output: keep the thinking short
          // and leave headroom so the article itself is never cut off.
          ...(PROVIDER() === 'gemini' ? { reasoning_effort: 'low', max_tokens: 6000 } : { max_tokens: 2500 }),
        }),
  })
  if (!res.ok) throw new Error(`Writer API ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const j = (await res.json()) as {
    content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number; prompt_tokens?: number; completion_tokens?: number }
    choices?: { message: { content: string } }[]
  }
  const text = anthropic ? (j.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('') : (j.choices?.[0]?.message.content ?? '')
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) throw new Error('Writer returned no JSON')
  const u = j.usage ?? {}
  return { draft: JSON.parse(m[0]) as Draft, usage: { input_tokens: u.input_tokens ?? u.prompt_tokens ?? 0, output_tokens: u.output_tokens ?? u.completion_tokens ?? 0 } }
}

function validate(d: Draft, sourceTexts: string[]) {
  if (!d?.headline || !d.standfirst || !d.body_markdown) return 'missing fields'
  const words = d.body_markdown.split(/\s+/).length
  if (words < MIN_WORDS) return `too short (${words} words; at least ${MIN_WORDS})`
  if (!/^##\s+why it matters/im.test(d.body_markdown)) return 'no "Why it matters" section'
  if (words > 1100) return `too long (${words} words)`
  const overlap = verbatimOverlap(`${d.standfirst} ${d.body_markdown}`, sourceTexts)
  if (overlap > 3) return `copies ${overlap} long passages from the source`
  return null
}

function usage(u: { input_tokens: number; output_tokens: number }, articles: number) {
  getDb().prepare(`INSERT INTO desk_usage (day, articles, input_tokens, output_tokens) VALUES (?, ?, ?, ?)
    ON CONFLICT(day) DO UPDATE SET articles = articles + excluded.articles, input_tokens = input_tokens + excluded.input_tokens, output_tokens = output_tokens + excluded.output_tokens`)
    .run(now().slice(0, 10), articles, u.input_tokens, u.output_tokens)
}
const todayCount = () => (getDb().prepare('SELECT articles FROM desk_usage WHERE day = ?').get(now().slice(0, 10)) as { articles: number } | undefined)?.articles ?? 0
const mark = (links: string[], state: string, deskId: number | null = null) => {
  const st = getDb().prepare(`INSERT INTO desk_links (link, desk_id, state, attempts, updated_at) VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(link) DO UPDATE SET desk_id = COALESCE(excluded.desk_id, desk_id), state = excluded.state, attempts = attempts + 1, updated_at = excluded.updated_at`)
  for (const l of links) st.run(l, deskId, state, now())
}

/** Write up to `limit` new CEII Desk articles. Safe to call often; does nothing when there is nothing new. */
let active: Promise<Awaited<ReturnType<typeof deskRun>>> | null = null
export function runDesk(limit = PER_RUN()) {
  // One run at a time: a slow run must not overlap the next cron tick and write the same story twice.
  if (active) return Promise.resolve({ status: 'busy' as const, written: 0, log: ['a run is already in progress'] })
  const started = new Date().toISOString()
  active = deskRun(limit)
    .then((r) => { record({ started, finished: new Date().toISOString(), ...r }); return r })
    .catch((e) => { record({ started, finished: new Date().toISOString(), status: 'ok', written: 0, log: [`error: ${(e as Error).message}`] }); throw e })
    .finally(() => { active = null })
  return active
}
/** The most recent completed run, for the admin Desk page (kept on disk so it survives restarts). */
type Run = { started: string; finished: string; status: string; written: number; log: string[] }
const runFile = () => path.join(dataDir(), 'desk-last-run.json')
function record(r: Run) { try { writeFileSync(runFile(), JSON.stringify(r, null, 2)) } catch { /* the log is a convenience */ } }
export function lastRun(): Run | null { try { return JSON.parse(readFileSync(runFile(), 'utf8')) as Run } catch { return null } }
export const deskBusy = () => active !== null
async function deskRun(limit: number) {
  if (!deskConfigured()) return { status: 'not-configured' as const, written: 0, log: [] as string[] }
  const room = Math.max(0, DAILY_LIMIT() - todayCount())
  if (!room) return { status: 'daily-limit' as const, written: 0, log: [] as string[] }
  const news = await getNews()
  const db = getDb()
  const seen = new Set((db.prepare(`SELECT link FROM desk_links WHERE state IN ('done','skipped') OR attempts >= 2`).all() as { link: string }[]).map((r) => r.link))
  const fresh = (news.data?.items ?? []).filter((i) => Date.now() - Date.parse(i.publishedAt) < WINDOW_MS)
  const log: string[] = []
  const covered = recentHeadlines()
  const perCountry = countriesToday()
  const groups = cluster(fresh).filter((g) => !g.items.some((i) => seen.has(i.link))).filter(eligible).filter((g) => {
    if (!g.items.some((i) => alreadyCovered(i.title, covered))) return true
    mark(g.items.map((i) => i.link), 'skipped'); log.push(`skipped (already covered): ${g.lead.title}`)
    return false
  }).sort((a, b) => priority(b) - priority(a)).filter((g) => {
    // Spread the day's articles across countries: skip a story when its country already has its share today.
    const iso = g.items.flatMap((i) => i.countries ?? [])[0]
    if (!iso) return true
    const n = perCountry.get(iso) ?? 0
    if (n >= PER_COUNTRY()) return false
    perCountry.set(iso, n + 1)
    return true
  }).slice(0, Math.min(limit, room))
  let written = 0

  for (const g of groups) {
    const links = g.items.map((i) => i.link)
    try {
      const reads = await Promise.all(g.items.slice(0, 3).map(async (i) => ({ item: i, text: await extractArticle(i.link).catch(() => null) })))
      const material = reads.map((r) => ({ ...r, body: r.text && r.text.length > 300 ? r.text : (r.item.excerpt ?? '') }))
      const total = material.reduce((n, m) => n + m.body.length, 0)
      // A full article needs full reporting: never build one from feed excerpts alone.
      if (!material.some((m) => m.text && m.text.length > 300) || total < 600) { mark(links, 'skipped'); log.push(`skipped (full text unavailable): ${g.lead.title}`); continue }
      const countries = [...new Set(g.items.flatMap((i) => i.countries ?? []))]
      const user = [
        'SOURCE REPORTING',
        ...material.map((m, k) => `--- Source ${k + 1}: ${m.item.source}, published ${m.item.publishedAt}\nHeadline: ${m.item.title}\n${m.text && m.text.length > 300 ? 'Article text' : 'Summary only (full text unavailable)'}:\n${m.body.slice(0, 9000)}`),
        '', 'CEII DATA (use only where relevant)', await contextData(countries), '',
        'Write the CEII Desk article as JSON.',
      ].join('\n')
      await pace()
      let { draft, usage: u } = await callModel(user)
      let problem = validate(draft, material.map((m) => m.body))
      if (problem) {
        // Show the writer exactly which phrases matched the sources, so the rewrite can fix them.
        const copied = copiedPhrases(`${draft.standfirst ?? ''} ${draft.body_markdown ?? ''}`, material.map((m) => m.body)).slice(0, 12)
        const detail = copied.length ? `\nThese passages match the source reporting word for word and must not appear:\n${copied.map((c) => `- "${c}"`).join('\n')}\nExpress each fact in a different sentence structure and vocabulary; keep only names, numbers and titles.` : ''
        await pace()
        const retry = await callModel(`${user}\n\nYour previous draft was rejected: ${problem}.${detail}\nRewrite the whole article in your own words and follow every rule.`)
        u = { input_tokens: u.input_tokens + retry.usage.input_tokens, output_tokens: u.output_tokens + retry.usage.output_tokens }
        draft = retry.draft
        problem = validate(draft, material.map((m) => m.body))
      }
      usage(u, problem ? 0 : 1)
      if (problem) { mark(links, 'failed'); log.push(`rejected (${problem}): ${g.lead.title}`); continue }

      const slug = `${slugify(draft.headline).slice(0, 70)}-${Date.now().toString(36).slice(-5)}`
      const sources = g.items.map((i) => ({ name: i.source, url: i.link, title: i.title }))
      const res = db.prepare(`INSERT INTO desk (slug, title, standfirst, body, topic, countries, sources, key_points, model, words, published_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        slug, properCase(draft.headline.trim()), properCase(draft.standfirst.trim()), draft.body_markdown.trim(), draft.topic ?? null,
        JSON.stringify((draft.countries ?? []).filter((c) => /^[A-Z]{3}$/.test(c))), JSON.stringify(sources),
        JSON.stringify((draft.key_points ?? []).slice(0, 4)), MODEL(), draft.body_markdown.split(/\s+/).length, now(), now())
      mark(links, 'done', Number(res.lastInsertRowid))
      covered.push(draft.headline, ...g.items.map((i) => i.title))
      written++
      log.push(`written (${g.items.length} source${g.items.length > 1 ? 's' : ''}): ${draft.headline}`)
    } catch (e) {
      const msg = (e as Error).message
      // Out of quota, overloaded or slow: stop for now and leave the stories for the next run instead of failing them.
      if (/Writer API (429|5\d\d)|timeout|aborted/i.test(msg)) { log.push(`paused (${/429/.test(msg) ? 'rate limit' : 'writer unavailable'}: ${msg.replace(/\s+/g, ' ').slice(0, 160)}): ${g.lead.title} will be retried next run`); break }
      mark(links, 'failed')
      log.push(`error: ${msg} :: ${g.lead.title}`)
    }
  }
  return { status: 'ok' as const, written, log }
}
