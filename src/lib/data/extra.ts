/**
 * Additional providers: Ember (electricity), FRED (IMF commodity prices),
 * and RapidAPI services (energy equities, retail fuel prices, news search).
 *
 * RapidAPI's free plans allow very few calls a month, so those sources set
 * `minIntervalMs`: the engine never calls them more often than that, even
 * when an operator forces a refresh.
 */
import { env } from '@/lib/env'
import { getJSON, type SourceDefinition } from './engine'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/* ── Ember: electricity generation and carbon intensity ─────────────── */

export const EMBER_SOURCES = ['Coal', 'Gas', 'Other fossil', 'Nuclear', 'Hydro', 'Wind', 'Solar', 'Bioenergy', 'Other renewables'] as const
const CLEAN = new Set(['Nuclear', 'Hydro', 'Wind', 'Solar', 'Bioenergy', 'Other renewables'])
const RENEW = new Set(['Hydro', 'Wind', 'Solar', 'Bioenergy', 'Other renewables'])

export interface EmberMix { year: number; total: number; twh: Record<string, number>; share: Record<string, number>; clean: number; renewable: number }
export interface EmberMonth { date: string; total: number; clean: number; solar: number; wind: number; fossil: number; intensity: number | null }
export interface EmberData {
  /** Latest full year, per ISO3 (and aggregates such as WLD where Ember publishes them). */
  mix: Record<string, EmberMix>
  intensity: Record<string, { year: number; value: number }>
  /** Last 13 months for the countries Ember tracks monthly. */
  monthly: Record<string, EmberMonth[]>
  names: Record<string, string>
}

type EmberRow = { entity: string; entity_code: string; date: string; series?: string; generation_twh?: number; share_of_generation_pct?: number; emissions_intensity_gco2_per_kwh?: number }

export const ember: SourceDefinition<EmberData> = {
  id: 'ember',
  name: 'Electricity generation, mix and carbon intensity',
  publisher: 'Ember',
  url: 'https://ember-energy.org/data/',
  licence: 'CC BY 4.0',
  kind: 'open-data',
  cadence: 'Monthly and yearly national electricity data; checked daily',
  caveat: 'Ember compiles national statistics and its own estimates. The most recent months are provisional and are revised as official data arrive.',
  ttlMs: DAY,
  timeoutMs: 120_000,
  configured: () => Boolean(env('EMBER_API_KEY')),
  async load(signal) {
    const key = env('EMBER_API_KEY')!
    const now = new Date()
    const y0 = now.getUTCFullYear() - 2
    const m0 = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7)
    const q = (path: string, params: Record<string, string>) => getJSON<{ data: EmberRow[] }>(`https://api.ember-energy.org/v1/${path}?${new URLSearchParams({ ...params, api_key: key })}`, signal)
    const [genY, ciY, genM, ciM] = await Promise.all([
      q('electricity-generation/yearly', { start_date: String(y0), is_aggregate_series: 'false' }),
      q('carbon-intensity/yearly', { start_date: String(y0) }),
      q('electricity-generation/monthly', { start_date: m0, is_aggregate_series: 'false' }),
      q('carbon-intensity/monthly', { start_date: m0 }),
    ])
    const names: Record<string, string> = {}
    const iso = (r: EmberRow) => { const c = r.entity_code === 'World' ? 'WLD' : r.entity_code; names[c] = r.entity; return c }

    // Yearly mix: keep each entity's latest year.
    const byYear: Record<string, Record<number, Record<string, number>>> = {}
    for (const r of genY.data) {
      if (!r.series || r.generation_twh == null || !EMBER_SOURCES.includes(r.series as never)) continue
      ;((byYear[iso(r)] ??= {})[Number(r.date)] ??= {})[r.series] = r.generation_twh
    }
    const mix: EmberData['mix'] = {}
    for (const [c, years] of Object.entries(byYear)) {
      const year = Math.max(...Object.keys(years).map(Number))
      const twh = years[year]!
      const total = Object.values(twh).reduce((a, b) => a + Math.max(0, b), 0)
      if (total <= 0) continue
      const share = Object.fromEntries(Object.entries(twh).map(([k, v]) => [k, (Math.max(0, v) / total) * 100]))
      const sum = (set: Set<string>) => Object.entries(share).filter(([k]) => set.has(k)).reduce((a, [, v]) => a + v, 0)
      mix[c] = { year, total, twh, share, clean: sum(CLEAN), renewable: sum(RENEW) }
    }
    const intensity: EmberData['intensity'] = {}
    for (const r of ciY.data) {
      if (r.emissions_intensity_gco2_per_kwh == null) continue
      const c = iso(r), y = Number(r.date)
      if (!intensity[c] || intensity[c]!.year < y) intensity[c] = { year: y, value: r.emissions_intensity_gco2_per_kwh }
    }
    // Monthly: totals and key shares per month.
    const months: Record<string, Record<string, Record<string, number>>> = {}
    for (const r of genM.data) {
      if (!r.series || r.generation_twh == null || !EMBER_SOURCES.includes(r.series as never)) continue
      ;((months[iso(r)] ??= {})[r.date.slice(0, 7)] ??= {})[r.series] = r.generation_twh
    }
    const ciMonth: Record<string, Record<string, number>> = {}
    for (const r of ciM.data) if (r.emissions_intensity_gco2_per_kwh != null) (ciMonth[iso(r)] ??= {})[r.date.slice(0, 7)] = r.emissions_intensity_gco2_per_kwh
    const monthly: EmberData['monthly'] = {}
    for (const [c, ms] of Object.entries(months)) {
      monthly[c] = Object.entries(ms).sort(([a], [b]) => a.localeCompare(b)).map(([date, t]) => {
        const total = Object.values(t).reduce((a, b) => a + Math.max(0, b), 0)
        const pick = (k: string) => (total ? ((t[k] ?? 0) / total) * 100 : 0)
        const clean = Object.entries(t).filter(([k]) => CLEAN.has(k)).reduce((a, [, v]) => a + Math.max(0, v), 0)
        return { date, total, clean: total ? (clean / total) * 100 : 0, solar: pick('Solar'), wind: pick('Wind'), fossil: total ? 100 - (clean / total) * 100 : 0, intensity: ciMonth[c]?.[date] ?? null }
      })
    }
    if (!Object.keys(mix).length) throw new Error('Ember returned no generation data')
    return { mix, intensity, monthly, names }
  },
}

/* ── FRED: IMF primary commodity prices (monthly) ───────────────────── */

export const COMMODITIES = [
  { id: 'PNGASEUUSDM', name: 'European gas (TTF)', unit: 'US$/MMBtu', group: 'gas', decimals: 2 },
  { id: 'PNGASJPUSDM', name: 'Asian LNG (Japan)', unit: 'US$/MMBtu', group: 'gas', decimals: 2 },
  { id: 'PCOALAUUSDM', name: 'Coal (Australia)', unit: 'US$/tonne', group: 'coal', decimals: 1 },
  { id: 'PURANUSDM', name: 'Uranium', unit: 'US$/lb', group: 'nuclear', decimals: 2 },
  { id: 'PCOPPUSDM', name: 'Copper', unit: 'US$/tonne', group: 'metals', decimals: 0 },
  { id: 'PALUMUSDM', name: 'Aluminium', unit: 'US$/tonne', group: 'metals', decimals: 0 },
  { id: 'PNICKUSDM', name: 'Nickel', unit: 'US$/tonne', group: 'metals', decimals: 0 },
  { id: 'PZINCUSDM', name: 'Zinc', unit: 'US$/tonne', group: 'metals', decimals: 0 },
  { id: 'PIORECRUSDM', name: 'Iron ore', unit: 'US$/tonne', group: 'metals', decimals: 1 },
] as const
export interface Commodity { id: string; name: string; unit: string; group: string; decimals: number; points: { date: string; value: number }[] }

export const fred: SourceDefinition<Commodity[]> = {
  id: 'fred',
  name: 'Global commodity prices: gas, LNG, coal, uranium and transition metals',
  publisher: 'IMF Primary Commodity Prices, via the Federal Reserve Bank of St. Louis (FRED)',
  url: 'https://fred.stlouisfed.org/',
  licence: 'Public data; cite IMF and FRED',
  kind: 'official',
  cadence: 'Monthly averages, published with a lag of a few weeks; checked every 12 hours',
  caveat: 'Monthly average benchmark prices, not daily spot quotes.',
  ttlMs: 12 * HOUR,
  timeoutMs: 60_000,
  configured: () => Boolean(env('FRED_API_KEY')),
  async load(signal) {
    const out = await Promise.all(COMMODITIES.map(async (c) => {
      const q = new URLSearchParams({ series_id: c.id, api_key: env('FRED_API_KEY')!, file_type: 'json', observation_start: `${new Date().getUTCFullYear() - 6}-01-01` })
      const r = await getJSON<{ observations: { date: string; value: string }[] }>(`https://api.stlouisfed.org/fred/series/observations?${q}`, signal)
      const points = r.observations.map((o) => ({ date: o.date, value: Number(o.value) })).filter((p) => Number.isFinite(p.value))
      return { ...c, points }
    }))
    const ok = out.filter((c) => c.points.length)
    if (!ok.length) throw new Error('FRED returned no commodity prices')
    return ok
  },
}

/* ── RapidAPI: energy equities (one call returns every ticker) ──────── */

export const EQUITIES = [
  { symbol: 'XOM:NYSE', name: 'ExxonMobil', group: 'Oil majors' },
  { symbol: 'CVX:NYSE', name: 'Chevron', group: 'Oil majors' },
  { symbol: 'SHEL:NYSE', name: 'Shell', group: 'Oil majors' },
  { symbol: 'BP:NYSE', name: 'BP', group: 'Oil majors' },
  { symbol: 'TTE:NYSE', name: 'TotalEnergies', group: 'Oil majors' },
  { symbol: 'E:NYSE', name: 'Eni', group: 'Oil majors' },
  { symbol: 'EQNR:NYSE', name: 'Equinor', group: 'Oil majors' },
  { symbol: 'PBR:NYSE', name: 'Petrobras', group: 'National oil companies' },
  { symbol: 'NEE:NYSE', name: 'NextEra Energy', group: 'Power and renewables' },
  { symbol: 'ENPH:NASDAQ', name: 'Enphase Energy', group: 'Power and renewables' },
  { symbol: 'FSLR:NASDAQ', name: 'First Solar', group: 'Power and renewables' },
  { symbol: 'VWS:CPH', name: 'Vestas', group: 'Power and renewables' },
  { symbol: 'SLB:NYSE', name: 'SLB', group: 'Oilfield services' },
  { symbol: 'CCJ:NYSE', name: 'Cameco', group: 'Nuclear fuel' },
  { symbol: 'ALB:NYSE', name: 'Albemarle', group: 'Battery materials' },
] as const
export interface Equity { symbol: string; name: string; group: string; price: number; change: number; changePct: number; currency: string | null; asOf: string | null }

export const equities: SourceDefinition<Equity[]> = {
  id: 'equities',
  name: 'Energy company share prices',
  publisher: 'Real-Time Finance Data (via RapidAPI)',
  url: 'https://rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-finance-data',
  licence: 'Licensed API; prices for information only',
  kind: 'commercial',
  cadence: 'Once a day',
  caveat: 'Daily snapshot of the last traded price and change; not a live quote and not investment advice.',
  ttlMs: 20 * HOUR,
  minIntervalMs: 20 * HOUR,
  timeoutMs: 30_000,
  configured: () => Boolean(env('RAPIDAPI_KEY')),
  async load(signal) {
    const host = 'real-time-finance-data.p.rapidapi.com'
    type Q = { symbol: string; price: number; change: number; change_percent: number; currency?: string; last_update_utc?: string }
    const r = await getJSON<{ data: Q[] | Q }>(`https://${host}/stock-quote?${new URLSearchParams({ symbol: EQUITIES.map((e) => e.symbol).join(',') })}`, signal, { headers: { 'X-RapidAPI-Key': env('RAPIDAPI_KEY')!, 'X-RapidAPI-Host': host } })
    const rows = Array.isArray(r.data) ? r.data : [r.data]
    const out = EQUITIES.flatMap((e) => {
      const q = rows.find((x) => x?.symbol === e.symbol)
      return q && Number.isFinite(q.price) ? [{ symbol: e.symbol, name: e.name, group: e.group, price: q.price, change: q.change, changePct: q.change_percent, currency: q.currency ?? (e.symbol.endsWith(':CPH') ? 'DKK' : 'USD'), asOf: q.last_update_utc ?? null }] : []
    })
    if (!out.length) throw new Error('No equity quotes returned')
    return out
  },
}

/* ── RapidAPI: retail fuel prices (US states, Europe) ───────────────── */

export interface RetailFuel {
  europe: { country: string; gasoline: number | null; diesel: number | null; lpg: number | null }[]
  usa: { state: string; regular: number | null; diesel: number | null }[]
}
const num = (s: string | undefined) => { if (!s) return null; const v = Number(s.replace(/[$€\s]/g, '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null }

export const retailFuel: SourceDefinition<RetailFuel> = {
  id: 'retailfuel',
  name: 'Retail petrol, diesel and LPG prices (Europe, United States)',
  publisher: 'Gas Price API (via RapidAPI)',
  url: 'https://rapidapi.com/collectapi/api/gas-price',
  licence: 'Licensed API',
  kind: 'commercial',
  cadence: 'Weekly',
  caveat: 'Average pump prices per country (EUR per litre) or US state (US$ per gallon), compiled by the provider from national sources.',
  ttlMs: 8 * DAY,
  minIntervalMs: 8 * DAY,
  timeoutMs: 40_000,
  configured: () => Boolean(env('RAPIDAPI_KEY')),
  // Keep a dated record of every snapshot so the pump-price pages can show change over time.
  history: (d) => ({
    t: new Date().toISOString().slice(0, 10),
    v: Object.fromEntries([
      ...d.europe.flatMap((r) => [[`${r.country}|gasoline`, r.gasoline], [`${r.country}|diesel`, r.diesel]]),
      ...d.usa.flatMap((r) => [[`US:${r.state}|gasoline`, r.regular], [`US:${r.state}|diesel`, r.diesel]]),
    ].filter((e): e is [string, number] => e[1] != null)),
  }),
  async load(signal) {
    const host = 'gas-price.p.rapidapi.com'
    const h = { headers: { 'X-RapidAPI-Key': env('RAPIDAPI_KEY')!, 'X-RapidAPI-Host': host } }
    const eu = await getJSON<{ result: { country: string; gasoline?: string; diesel?: string; lpg?: string }[] }>(`https://${host}/europeanCountries`, signal, h)
    await new Promise((r) => setTimeout(r, 1500)) // provider allows one call per second
    const us = await getJSON<{ result: { name: string; regular?: string; diesel?: string }[] }>(`https://${host}/allUsaPrice`, signal, h)
    return {
      europe: eu.result.map((r) => ({ country: r.country, gasoline: num(r.gasoline), diesel: num(r.diesel), lpg: num(r.lpg) })),
      usa: us.result.map((r) => ({ state: r.name, regular: num(r.regular), diesel: num(r.diesel) })),
    }
  },
}

/* ── RapidAPI: news search, to widen the wire beyond RSS ────────────── */

export interface RapidNewsRow { title: string; link: string; source: string; publishedAt: string; snippet: string | null }
const QUERIES = [
  '(oil OR gas OR electricity OR "energy transition" OR solar OR OPEC) (Nigeria OR Africa)',
  '(OPEC OR "oil prices" OR LNG OR "power grid" OR renewables OR "energy investment")',
]

export const rapidNews: SourceDefinition<RapidNewsRow[]> = {
  id: 'rapidnews',
  name: 'Energy news search',
  publisher: 'Real-Time News Data (via RapidAPI)',
  url: 'https://rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-news-data',
  licence: 'Licensed API; headlines and links only',
  kind: 'commercial',
  cadence: 'About three times a day',
  caveat: 'Search results from many publishers. Each story links to and is credited to its publisher.',
  ttlMs: 8 * HOUR,
  minIntervalMs: 7 * HOUR,
  timeoutMs: 30_000,
  configured: () => Boolean(env('RAPIDAPI_KEY')),
  async load(signal) {
    const host = env('RAPIDAPI_NEWS_HOST') ?? 'real-time-news-data.p.rapidapi.com'
    const query = QUERIES[Math.floor(Date.now() / (8 * HOUR)) % QUERIES.length]!
    type Row = { title?: string; link?: string; snippet?: string; published_datetime_utc?: string; source_name?: string }
    const r = await getJSON<{ data?: Row[] }>(`https://${host}/search?${new URLSearchParams({ query, limit: '60', time_published: '1d', lang: 'en' })}`, signal, { headers: { 'X-RapidAPI-Key': env('RAPIDAPI_KEY')!, 'X-RapidAPI-Host': host } })
    return (r.data ?? []).filter((x) => x.title && x.link && x.published_datetime_utc).map((x) => ({ title: x.title!, link: x.link!, source: x.source_name ?? 'News', publishedAt: x.published_datetime_utc!, snippet: x.snippet ?? null }))
  },
}

export const EXTRA_SOURCES = [ember, fred, equities, retailFuel, rapidNews] as const
