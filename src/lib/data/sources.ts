/**
 * Every external data source the platform reads, in one registry.
 *
 * Adding a source = add a SourceDefinition here and a reader in index.ts.
 * The /sources page, the footer status line and /api/status are all built
 * from this list, so a new provider is documented the moment it exists.
 */
import { env } from '@/lib/env'
import { XMLParser } from 'fast-xml-parser'
import { getJSON, getText, read, type SourceDefinition } from './engine'
import { ember, equities, fred, rapidNews, retailFuel } from './extra'
import { entsoe } from './entsoe'
import { events } from './events'
import { finance } from './finance'
import { INDICATORS } from './indicators'
import { archiveNews } from './newsroom'
import { COUNTRIES, countriesIn } from '@/lib/countries'

const HOUR = 3_600_000
const MIN = 60_000

/* ── Exchange rates ─────────────────────────────────────────────────── */

export interface FxData {
  base: 'NGN'
  /** Naira per one unit of each headline currency (HQ view). */
  rates: Record<'USD' | 'EUR' | 'GBP' | 'CNY' | 'XOF', number>
  /** Units of every currency per one US dollar (global view). */
  usd: Record<string, number>
  providerUpdatedAt: string
}

export const fx: SourceDefinition<FxData> = {
  id: 'fx',
  name: 'Global reference exchange rates',
  publisher: 'ExchangeRate-API (open access tier)',
  url: 'https://www.exchangerate-api.com',
  licence: 'Free use with attribution',
  kind: 'commercial',
  cadence: 'Provider updates daily; checked every 3 hours',
  caveat:
    'Mid-market reference rates for about 160 currencies, aggregated by a commercial provider. Not central-bank official rates and not dealing rates.',
  ttlMs: 3 * HOUR,
  history: (d) => ({ t: d.providerUpdatedAt, v: { ...d.rates, ...Object.fromEntries(['EUR', 'GBP', 'JPY', 'CNY', 'INR', 'NGN', 'ZAR', 'BRL', 'SAR', 'KES', 'EGP', 'GHS'].filter((c) => d.usd[c]).map((c) => [`USD${c}`, d.usd[c]!])) } }),
  async load(signal) {
    const res = await getJSON<{ result: string; rates: Record<string, number>; time_last_update_utc: string }>(
      'https://open.er-api.com/v6/latest/USD',
      signal,
    )
    if (res.result !== 'success' || !res.rates.NGN) throw new Error('Rate payload missing NGN')
    const ngnPerUsd = res.rates.NGN
    const per = (code: string) => {
      const v = res.rates[code]
      if (!v) throw new Error(`Rate payload missing ${code}`)
      return Math.round((ngnPerUsd / v) * 100) / 100
    }
    return {
      base: 'NGN',
      rates: { USD: per('USD'), EUR: per('EUR'), GBP: per('GBP'), CNY: per('CNY'), XOF: Math.round((ngnPerUsd / res.rates.XOF!) * 1e4) / 1e4 },
      usd: res.rates,
      providerUpdatedAt: new Date(res.time_last_update_utc).toISOString(),
    }
  },
}

/* ── Currency history (ECB reference rates) ───────────────────────── */

export const FX_HISTORY_CODES = ['EUR', 'GBP', 'JPY', 'CNY', 'INR', 'ZAR', 'BRL', 'CAD', 'AUD', 'KRW', 'MXN', 'TRY'] as const
export interface FxHistoryData {
  /** Units of each currency per US dollar, one point per ECB business day, oldest first. */
  series: Record<string, { date: string; value: number }[]>
}

export const fxHistory: SourceDefinition<FxHistoryData> = {
  id: 'fxhist',
  name: 'Currency history, 12 months',
  publisher: 'European Central Bank, via Frankfurter',
  url: 'https://www.frankfurter.app',
  licence: 'ECB reference rates, free reuse',
  kind: 'official',
  cadence: 'ECB publishes each business day around 16:00 CET; checked every 6 hours',
  caveat: 'ECB euro reference rates converted to a US-dollar base. Rates for currencies the ECB does not publish (such as the naira) come from the daily reference feed instead.',
  ttlMs: 6 * HOUR,
  async load(signal) {
    const from = new Date(Date.now() - 370 * 86_400_000).toISOString().slice(0, 10)
    const res = await getJSON<{ rates: Record<string, Record<string, number>> }>(
      `https://api.frankfurter.dev/v1/${from}..?base=USD&symbols=${FX_HISTORY_CODES.join(',')}`, signal,
    )
    const series: FxHistoryData['series'] = {}
    for (const date of Object.keys(res.rates).sort()) {
      for (const [code, v] of Object.entries(res.rates[date]!)) (series[code] ??= []).push({ date, value: v })
    }
    if (!Object.keys(series).length) throw new Error('No currency history returned')
    return { series }
  },
}

/* ── Solar resource ─────────────────────────────────────────────────── */

export const SOLAR_CITIES = [
  { name: 'Abuja', iso3: 'NGA', lat: 9.0579, lon: 7.4951 },
  { name: 'Lagos', iso3: 'NGA', lat: 6.4541, lon: 3.3947 },
  { name: 'Kano', iso3: 'NGA', lat: 12.0022, lon: 8.592 },
  { name: 'Nairobi', iso3: 'KEN', lat: -1.2864, lon: 36.8172 },
  { name: 'Cairo', iso3: 'EGY', lat: 30.0444, lon: 31.2357 },
  { name: 'Johannesburg', iso3: 'ZAF', lat: -26.2041, lon: 28.0473 },
  { name: 'Riyadh', iso3: 'SAU', lat: 24.7136, lon: 46.6753 },
  { name: 'Dubai', iso3: 'ARE', lat: 25.2048, lon: 55.2708 },
  { name: 'New Delhi', iso3: 'IND', lat: 28.6139, lon: 77.209 },
  { name: 'Beijing', iso3: 'CHN', lat: 39.9042, lon: 116.4074 },
  { name: 'Tokyo', iso3: 'JPN', lat: 35.6762, lon: 139.6503 },
  { name: 'Sydney', iso3: 'AUS', lat: -33.8688, lon: 151.2093 },
  { name: 'London', iso3: 'GBR', lat: 51.5072, lon: -0.1276 },
  { name: 'Berlin', iso3: 'DEU', lat: 52.52, lon: 13.405 },
  { name: 'Madrid', iso3: 'ESP', lat: 40.4168, lon: -3.7038 },
  { name: 'Houston', iso3: 'USA', lat: 29.7604, lon: -95.3698 },
  { name: 'São Paulo', iso3: 'BRA', lat: -23.5505, lon: -46.6333 },
  { name: 'Mexico City', iso3: 'MEX', lat: 19.4326, lon: -99.1332 },
] as const

export interface SolarCity {
  name: string
  iso3?: string
  days: { date: string; kwhPerM2: number; sunshineHours: number }[]
}

export const solar: SourceDefinition<SolarCity[]> = {
  id: 'solar',
  name: 'Daily solar irradiation forecast, 18 world cities',
  publisher: 'Open-Meteo',
  url: 'https://open-meteo.com',
  licence: 'CC BY 4.0',
  kind: 'open-data',
  cadence: 'Model runs hourly; checked every 3 hours',
  caveat:
    'Modelled global horizontal irradiation from numerical weather forecasts, not ground-station measurements.',
  ttlMs: 3 * HOUR,
  async load(signal) {
    const q = new URLSearchParams({
      latitude: SOLAR_CITIES.map((c) => c.lat).join(','),
      longitude: SOLAR_CITIES.map((c) => c.lon).join(','),
      daily: 'shortwave_radiation_sum,sunshine_duration',
      timezone: 'Africa/Lagos',
      forecast_days: '7',
    })
    type Day = { daily: { time: string[]; shortwave_radiation_sum: (number | null)[]; sunshine_duration: (number | null)[] } }
    const res = await getJSON<Day[]>(`https://api.open-meteo.com/v1/forecast?${q}`, signal)
    return res.map((loc, i) => ({
      name: SOLAR_CITIES[i]!.name,
      days: loc.daily.time.map((date, d) => ({
        date,
        // MJ/m² → kWh/m²
        kwhPerM2: Math.round(((loc.daily.shortwave_radiation_sum[d] ?? 0) / 3.6) * 100) / 100,
        sunshineHours: Math.round(((loc.daily.sunshine_duration[d] ?? 0) / 3600) * 10) / 10,
      })),
    }))
  },
}

/* ── Sector news wire ───────────────────────────────────────────────── */

export interface Feed {
  id: string
  name: string
  url: string
  home: string
  kind: 'official' | 'press'
  /** General-business feeds are filtered to energy stories. */
  filter?: boolean
  /** Nigerian feeds (the default) tag every story with Nigeria; global and African feeds do not. */
  scope?: 'global' | 'africa' | 'nigeria'
}

export const FEEDS: Feed[] = [
  // Global energy press
  { id: 'carbonbrief', name: 'Carbon Brief', url: 'https://www.carbonbrief.org/feed', home: 'https://www.carbonbrief.org', kind: 'press', scope: 'global' },
  { id: 'oilprice', name: 'OilPrice.com', url: 'https://oilprice.com/rss/main', home: 'https://oilprice.com', kind: 'press', scope: 'global', filter: true },
  { id: 'pvmagazine', name: 'pv magazine', url: 'https://www.pv-magazine.com/feed/', home: 'https://www.pv-magazine.com', kind: 'press', scope: 'global' },
  { id: 'utilitydive', name: 'Utility Dive', url: 'https://www.utilitydive.com/feeds/news/', home: 'https://www.utilitydive.com', kind: 'press', scope: 'global' },
  { id: 'rigzone', name: 'Rigzone', url: 'https://www.rigzone.com/news/rss/rigzone_latest.aspx', home: 'https://www.rigzone.com', kind: 'press', scope: 'global' },
  { id: 'energystorage', name: 'Energy-Storage.news', url: 'https://www.energy-storage.news/feed/', home: 'https://www.energy-storage.news', kind: 'press', scope: 'global' },
  { id: 'cleantechnica', name: 'CleanTechnica', url: 'https://cleantechnica.com/feed/', home: 'https://cleantechnica.com', kind: 'press', scope: 'global', filter: true },
  { id: 'offshoreenergy', name: 'Offshore Energy', url: 'https://www.offshore-energy.biz/feed/', home: 'https://www.offshore-energy.biz', kind: 'press', scope: 'global' },
  { id: 'powermag', name: 'POWER Magazine', url: 'https://www.powermag.com/feed/', home: 'https://www.powermag.com', kind: 'press', scope: 'global' },
  { id: 'powereng', name: 'Power Engineering', url: 'https://www.power-eng.com/feed/', home: 'https://www.power-eng.com', kind: 'press', scope: 'global' },
  { id: 'rew', name: 'Renewable Energy World', url: 'https://www.renewableenergyworld.com/feed/', home: 'https://www.renewableenergyworld.com', kind: 'press', scope: 'global' },
  { id: 'canary', name: 'Canary Media', url: 'https://www.canarymedia.com/rss.rss', home: 'https://www.canarymedia.com', kind: 'press', scope: 'global' },
  { id: 'worldoil', name: 'World Oil', url: 'https://www.worldoil.com/rss?feed=news', home: 'https://www.worldoil.com', kind: 'press', scope: 'global' },
  { id: 'offshoretech', name: 'Offshore Technology', url: 'https://www.offshore-technology.com/feed/', home: 'https://www.offshore-technology.com', kind: 'press', scope: 'global' },
  { id: 'powertech', name: 'Power Technology', url: 'https://www.power-technology.com/feed/', home: 'https://www.power-technology.com', kind: 'press', scope: 'global' },
  { id: 'guardianenergy', name: 'The Guardian', url: 'https://www.theguardian.com/environment/energy/rss', home: 'https://www.theguardian.com/environment/energy', kind: 'press', scope: 'global' },
  { id: 'insideclimate', name: 'Inside Climate News', url: 'https://insideclimatenews.org/feed/', home: 'https://insideclimatenews.org', kind: 'press', scope: 'global', filter: true },
  { id: 'electrek', name: 'Electrek', url: 'https://electrek.co/feed/', home: 'https://electrek.co', kind: 'press', scope: 'global', filter: true },
  { id: 'hydrogenfuel', name: 'Hydrogen Fuel News', url: 'https://www.hydrogenfuelnews.com/feed/', home: 'https://www.hydrogenfuelnews.com', kind: 'press', scope: 'global' },
  { id: 'lngprime', name: 'LNG Prime', url: 'https://lngprime.com/feed/', home: 'https://lngprime.com', kind: 'press', scope: 'global' },
  // Regional coverage, so readers in every region find news about their own country.
  { id: 'etenergy', name: 'ET EnergyWorld (India)', url: 'https://energy.economictimes.indiatimes.com/rss/topstories', home: 'https://energy.economictimes.indiatimes.com', kind: 'press', scope: 'global' },
  { id: 'mercom', name: 'Mercom India', url: 'https://www.mercomindia.com/feed', home: 'https://www.mercomindia.com', kind: 'press', scope: 'global' },
  { id: 'thenational', name: 'The National (UAE)', url: 'https://www.thenationalnews.com/arc/outboundfeeds/rss/category/business/energy/?outputType=xml', home: 'https://www.thenationalnews.com', kind: 'press', scope: 'global' },
  { id: 'dialogueearth', name: 'Dialogue Earth', url: 'https://dialogue.earth/en/feed/', home: 'https://dialogue.earth', kind: 'press', scope: 'global', filter: true },
  { id: 'hellenicshipping', name: 'Hellenic Shipping News', url: 'https://www.hellenicshippingnews.com/category/oil-energy/feed/', home: 'https://www.hellenicshippingnews.com', kind: 'press', scope: 'global' },
  { id: 'energymonitor', name: 'Energy Monitor', url: 'https://www.energymonitor.ai/feed/', home: 'https://www.energymonitor.ai', kind: 'press', scope: 'global' },
  { id: 'naturalgasworld', name: 'Natural Gas World', url: 'https://www.naturalgasworld.com/rss', home: 'https://www.naturalgasworld.com', kind: 'press', scope: 'global' },
  { id: 'windpower', name: 'Windpower Monthly', url: 'https://www.windpowermonthly.com/rss/news', home: 'https://www.windpowermonthly.com', kind: 'press', scope: 'global' },
  // Official, global (US federal works are public domain)
  { id: 'eia', name: 'US Energy Information Administration', url: 'https://www.eia.gov/rss/todayinenergy.xml', home: 'https://www.eia.gov/todayinenergy/', kind: 'official', scope: 'global' },
  { id: 'eiapress', name: 'US EIA press releases', url: 'https://www.eia.gov/rss/press_rss.xml', home: 'https://www.eia.gov/pressroom/', kind: 'official', scope: 'global' },
  { id: 'doe', name: 'US Department of Energy', url: 'https://www.energy.gov/rss/news.xml', home: 'https://www.energy.gov/newsroom', kind: 'official', scope: 'global' },
  // Africa
  { id: 'esiafrica', name: 'ESI Africa', url: 'https://www.esi-africa.com/feed/', home: 'https://www.esi-africa.com', kind: 'press', scope: 'africa' },
  { id: 'aec', name: 'African Energy Chamber', url: 'https://energychamber.org/feed/', home: 'https://energychamber.org', kind: 'press', scope: 'africa' },
  { id: 'ecp', name: 'Energy Capital & Power', url: 'https://energycapitalpower.com/feed/', home: 'https://energycapitalpower.com', kind: 'press', scope: 'africa' },
  { id: 'myjoy', name: 'MyJoyOnline (Ghana)', url: 'https://www.myjoyonline.com/business/energy/feed/', home: 'https://www.myjoyonline.com', kind: 'press', scope: 'africa' },
  { id: 'bdafrica', name: 'Business Daily (Kenya)', url: 'https://www.businessdailyafrica.com/service/rss/bd/1939132/feed.rss', home: 'https://www.businessdailyafrica.com', kind: 'press', scope: 'africa', filter: true },
  { id: 'ngi', name: 'Natural Gas Intelligence', url: 'https://www.naturalgasintel.com/feed/', home: 'https://www.naturalgasintel.com', kind: 'press', scope: 'global' },
  // Nigeria and Africa (headquarters desk)
  { id: 'nerc', name: 'Nigerian Electricity Regulatory Commission', url: 'https://nerc.gov.ng/feed/', home: 'https://nerc.gov.ng', kind: 'official' },
  { id: 'nairametrics', name: 'Nairametrics', url: 'https://nairametrics.com/category/energy/feed/', home: 'https://nairametrics.com', kind: 'press' },
  { id: 'businessday', name: 'BusinessDay', url: 'https://businessday.ng/category/energy/feed/', home: 'https://businessday.ng', kind: 'press' },
  { id: 'punch', name: 'Punch', url: 'https://punchng.com/topics/energy/feed/', home: 'https://punchng.com', kind: 'press', filter: true },
  { id: 'thisday', name: 'THISDAY', url: 'https://www.thisdaylive.com/index.php/category/energy/feed/', home: 'https://www.thisdaylive.com', kind: 'press' },
  { id: 'tribune', name: 'Nigerian Tribune', url: 'https://tribuneonlineng.com/category/business/energy/feed/', home: 'https://tribuneonlineng.com', kind: 'press' },
  { id: 'premiumtimes', name: 'Premium Times', url: 'https://www.premiumtimesng.com/category/business/feed', home: 'https://www.premiumtimesng.com', kind: 'press', filter: true },
]

/**
 * Applied to feeds that mix general news into their energy category. Bare
 * words such as "power" are deliberately absent: they match too much
 * unrelated copy ("power the payment stack").
 */
const ENERGY_TERMS =
  /\b(energy|electricity|grid|tariffs?|discos?|gencos?|nerc|niso|tcn|crude|petrol|pms|diesel|lpg|cng|gas|refiner(y|ies)|nnpc|nuprc|nmdpra|opec|barrels?|upstream|downstream|pipelines?|solar|renewables?|hydro|megawatts?|oil|fuel|subsidy|lng|power (plant|station|supply|sector|grid|generation)|blackout|mini-?grids?|coal|nuclear|hydrogen|batter(y|ies)|storage|wind|emissions?|carbon|climate|geothermal|uranium|heat pumps?)\b/i

/** Phrases that look like energy terms but are not ("drugs hidden in palm oil", "cooking gas" stays). */
const NOT_ENERGY = /\b(palm|olive|vegetable|cooking|groundnut|coconut|essential|castor|soybean|sunflower|engine|baby|hair|fish) oils?\b|\bgas(lighting|lit)\b|\btear gas\b/gi
const energyText = (t: string) => t.replace(NOT_ENERGY, ' ')
export const isEnergy = (title: string) => ENERGY_TERMS.test(energyText(title))
export const topicsOf = (text: string) => TOPIC_RULES.filter(([, re]) => re.test(energyText(text))).map(([t]) => t)

export type Topic = 'power' | 'oil' | 'gas' | 'renewables' | 'policy' | 'markets'
const TOPIC_RULES: [Topic, RegExp][] = [
  ['renewables', /\b(solar|renewable|hydro|wind|mini-?grid|clean energy|transition|carbon|emission|climate)\b/i],
  ['power', /\b(electric|electricity|grid|tariffs?|discos?|gencos?|nerc|niso|tcn|megawatts?|mw|band a|metering|blackout|power (plant|station|supply|sector|generation))\b/i],
  ['gas', /\b(gas|lng|lpg|cng|gas-to)\b/i],
  ['oil', /\b(oil|crude|petrol|pms|diesel|refiner|refinery|dangote|nnpc|nuprc|nmdpra|opec|barrel|upstream|downstream|pipeline|fuel)\b/i],
  ['policy', /\b(policy|regulat|bill|act|minister|ministry|federal government|fg|senate|reps|commission)\b/i],
  ['markets', /\b(price|naira|dollar|market|investor|investment|fund|stock|shares|revenue|profit)\b/i],
]

export interface NewsItem {
  title: string
  link: string
  source: string
  sourceId: string
  kind: 'official' | 'press'
  publishedAt: string
  topics: Topic[]
  /** Publisher-supplied summary from the feed, trimmed to a short excerpt. */
  excerpt: string | null
  via: 'rss' | 'rapidapi'
  /** ISO3 codes of countries named in the headline or excerpt. */
  countries?: string[]
}

export interface NewsData {
  items: NewsItem[]
  feeds: { id: string; name: string; ok: boolean; count: number; error?: string }[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' }
const entities = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '' }
  return ENTITIES[e.toLowerCase()] ?? m
})
/**
 * Feed text to plain text. Entities are decoded before tags are removed (some
 * feeds send markup as &lt;figure&gt;, a few encode it twice), and a tag cut
 * off by the feed's own truncation is dropped too.
 */
export const decode = (s: string) =>
  entities(entities(s))
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/<[^>]*$/, '')
    .replace(/'/g, '’')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * A short quotation from the publisher's own feed summary: at most two
 * sentences and 280 characters, never the article body. WordPress
 * "The post … appeared first on …" boilerplate is removed.
 */
export function shortExcerpt(text: string, title: string): string | null {
  let t = text
    .replace(/The post .* appeared first on .*$/i, '')
    .replace(/\s*(Read|Continue reading)( More)?:?\s*https?:\/\/\S+.*$/i, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\[(…|\.\.\.)\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (t.toLowerCase().startsWith(title.toLowerCase())) t = t.slice(title.length).replace(/^[\s:–—-]+/, '')
  if (t.length < 40) return null
  // Sentence ends: . ! ? followed by a space and a capital/quote/digit-free start — never inside "$2.5bn" or "U.S.".
  const ends: number[] = []
  const re = /[.!?](?=\s+["“‘(]?[A-Z])/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t)) && ends.length < 2) {
    const before = t.slice(Math.max(0, m.index - 3), m.index)
    if (/\b[A-Z]$|\b(Mr|Ms|Dr|St|No|vs)$/.test(before)) continue
    ends.push(m.index + 1)
  }
  let out = ''
  for (const e of ends) { if (e > 280) break; out = t.slice(0, e) }
  if (!out) out = t.length <= 280 ? t : `${t.slice(0, 277).replace(/\s+\S*$/, '')}…`
  return out.length >= 40 ? out.trim() : null
}

export function parseFeed(xml: string, feed: Feed): NewsItem[] {
  const parser = new XMLParser({ ignoreAttributes: true, processEntities: false })
  const doc = parser.parse(xml)
  const raw = doc?.rss?.channel?.item
  const items = Array.isArray(raw) ? raw : raw ? [raw] : []
  // Some feeds repeat one description (often about the publisher itself) on every item; it says nothing about the story.
  const descCount = new Map<string, number>()
  for (const it of items) { const d = String(it?.description ?? '').trim(); if (d) descCount.set(d, (descCount.get(d) ?? 0) + 1) }
  return items
    .map((it: Record<string, unknown>): NewsItem | null => {
      const title = decode(String(it.title ?? ''))
      const link = String(it.link ?? '').trim().replace(/&amp;/g, '&')
      // Feeds with a wrong time zone can date a story in the future: never later than now.
      const date = new Date(Math.min(Date.parse(String(it.pubDate ?? '')), Date.now()))
      if (!title || !/^https?:\/\//.test(link) || Number.isNaN(date.getTime())) return null
      if (feed.filter && !isEnergy(title)) return null
      const desc = String(it.description ?? '').trim()
      const excerpt = items.length >= 3 && (descCount.get(desc) ?? 0) >= 3 ? null : shortExcerpt(decode(desc), title)
      const topics = topicsOf(`${title} ${excerpt ?? ''}`)
      const countries = countriesIn(`${title} ${excerpt ?? ''}`)
      if ((feed.scope ?? 'nigeria') === 'nigeria' && !countries.includes('NGA')) countries.unshift('NGA')
      return { title, link, source: feed.name, sourceId: feed.id, kind: feed.kind, publishedAt: date.toISOString(), topics, excerpt, via: 'rss', countries }
    })
    .filter((x): x is NewsItem => x !== null)
}

/** Newest first, but at most `perSource` items from any one publisher. */
export function diverse(items: NewsItem[], n: number, perSource = 2) {
  const count = new Map<string, number>()
  const out: NewsItem[] = []
  for (const it of items) {
    const c = count.get(it.sourceId) ?? 0
    if (c >= perSource) continue
    count.set(it.sourceId, c + 1)
    out.push(it)
    if (out.length === n) break
  }
  return out
}

/**
 * Optional news search through RapidAPI (OpenWeb Ninja "Real-Time News
 * Data" by default). Enabled when RAPIDAPI_KEY is set; the host can be
 * changed with RAPIDAPI_NEWS_HOST if a different subscription is used.
 * Articles found this way still belong to their publishers and are
 * credited and linked exactly like RSS items.
 */
async function loadRapidNews(): Promise<NewsItem[]> {
  // The search runs on its own metered schedule (see extra.ts); the wire reuses its last result.
  const snap = await read(rapidNews)
  const out: NewsItem[] = []
  // A snippet repeated across several results is the publisher's own boilerplate, not the story.
  const snipCount = new Map<string, number>()
  for (const r of snap.data ?? []) if (r.snippet) snipCount.set(r.snippet, (snipCount.get(r.snippet) ?? 0) + 1)
  for (const r of snap.data ?? []) {
    const title = decode(r.title)
    const date = new Date(Math.min(Date.parse(r.publishedAt), Date.now()))
    if (!title || !/^https?:\/\//.test(r.link) || Number.isNaN(date.getTime()) || !isEnergy(title)) continue
    const excerpt = r.snippet && (snipCount.get(r.snippet) ?? 0) < 3 ? shortExcerpt(decode(r.snippet), title) : null
    out.push({
      title, link: r.link, source: r.source || new URL(r.link).hostname, sourceId: `rapid-${r.source.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      kind: 'press', publishedAt: date.toISOString(), topics: topicsOf(`${title} ${excerpt ?? ''}`),
      excerpt, via: 'rapidapi', countries: countriesIn(`${title} ${excerpt ?? ''}`),
    })
  }
  return out
}

export const news: SourceDefinition<NewsData> = {
  id: 'news',
  name: 'CEII Newsroom — global energy press',
  publisher: 'Publisher RSS feeds (see list)',
  url: '/sources#news',
  licence: 'Headlines and links only; articles remain on the publisher’s site',
  kind: 'press',
  cadence: 'Checked every five minutes',
  caveat:
    'Headlines are reproduced with attribution and link to the original publisher. CEII does not edit, endorse or verify third-party reporting.',
  ttlMs: 5 * MIN,
  async load(signal) {
    // At most 25 recent items per publisher, so no single feed dominates the wire.
    const tasks: Promise<NewsItem[]>[] = FEEDS.map((f) => getText(f.url, signal).then((xml) => parseFeed(xml, f).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 25)))
    const rapid = env('RAPIDAPI_KEY') ? loadRapidNews() : null
    const results = await Promise.allSettled(rapid ? [...tasks, rapid] : tasks)
    const names = [...FEEDS.map((f) => ({ id: f.id, name: f.name })), { id: 'rapidapi', name: 'RapidAPI news search' }]
    const feeds = results.map((r, i) => ({
      id: names[i]!.id,
      name: names[i]!.name,
      ok: r.status === 'fulfilled',
      count: r.status === 'fulfilled' ? r.value.length : 0,
      ...(r.status === 'rejected' ? { error: String((r.reason as Error)?.message ?? r.reason) } : {}),
    }))
    const seen = new Set<string>()
    const items = results
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .filter((it) => {
        const key = it.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 80)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      // The live wire carries the last 90 days; older stories stay reachable through the archive.
      .filter((it) => Date.now() - Date.parse(it.publishedAt) < 90 * 86_400_000)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 240)
    if (!items.length) throw new Error('No feed returned any items')
    await archiveNews(items).catch(() => {})
    return { items, feeds }
  },
}

/* ── World Bank development indicators ──────────────────────────────── */

export interface Observation {
  year: number
  value: number
}
export interface IndicatorSeries {
  code: string
  label: string
  /** ISO3 → observations, oldest first. */
  series: Record<string, Observation[]>
  sourceNote: string | null
  sourceOrganization: string | null
  lastUpdated: string | null
}

type WBRow = { countryiso3code: string; date: string; value: number | null }

const COUNTRY_CODES = new Set(COUNTRIES.map((c) => c.iso3))
/**
 * World and regional aggregates for the newest year are often computed from the
 * handful of countries that have reported so far (World Bank 2025 world coal share:
 * 15%, against 35% the year before, from 33 of 208 countries). Aggregates keep only years that at least 30%
 * of the best-covered year's countries have reported.
 */
export function trimPartialAggregates(series: Record<string, Observation[]>) {
  const perYear = new Map<number, number>()
  for (const [iso, obs] of Object.entries(series)) if (COUNTRY_CODES.has(iso)) for (const o of obs) perYear.set(o.year, (perYear.get(o.year) ?? 0) + 1)
  const best = Math.max(0, ...perYear.values())
  if (!best) return series
  const complete = (y: number) => (perYear.get(y) ?? 0) >= best * 0.3
  const out: Record<string, Observation[]> = {}
  for (const [iso, obs] of Object.entries(series)) out[iso] = COUNTRY_CODES.has(iso) ? obs : obs.filter((o) => complete(o.year))
  return out
}

async function loadIndicator(code: string, signal: AbortSignal) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&date=1990:2030`
  const res = await getJSON<[{ lastupdated?: string }, WBRow[] | null]>(url, signal)
  const rows = res[1] ?? []
  const series: Record<string, Observation[]> = {}
  for (const r of rows) {
    if (r.value == null) continue
    if (!r.countryiso3code) continue
    ;(series[r.countryiso3code] ??= []).push({ year: Number(r.date), value: Math.round(r.value * 1e4) / 1e4 })
  }
  for (const k of Object.keys(series)) series[k]!.sort((a, b) => a.year - b.year)
  return { series: trimPartialAggregates(series), lastUpdated: res[0]?.lastupdated ?? null }
}

async function loadIndicatorMeta(code: string, signal: AbortSignal) {
  type Meta = [unknown, { name: string; sourceNote: string; sourceOrganization: string }[]]
  const res = await getJSON<Meta>(`https://api.worldbank.org/v2/indicator/${code}?format=json`, signal)
  return res[1]?.[0] ?? null
}

export const worldbank: SourceDefinition<Record<string, IndicatorSeries>> = {
  id: 'worldbank',
  name: 'World Development Indicators — every country',
  publisher: 'The World Bank',
  url: 'https://data.worldbank.org',
  licence: 'CC BY 4.0',
  kind: 'open-data',
  cadence: 'Annual series; checked daily for revisions',
  caveat:
    'Annual national estimates compiled by the World Bank from IEA, IRENA, UN and national sources. The latest year typically lags by one to three years.',
  ttlMs: 24 * HOUR,
  timeoutMs: 240_000,
  async load(signal) {
    const out: Record<string, IndicatorSeries> = {}
    // Sequential in small batches: the API is generous but slow under bursts.
    for (let i = 0; i < INDICATORS.length; i += 4) {
      const batch = INDICATORS.slice(i, i + 4)
      const loaded = await Promise.all(
        batch.map(async (ind) => {
          const [data, meta] = await Promise.all([loadIndicator(ind.code, signal), loadIndicatorMeta(ind.code, signal).catch(() => null)])
          return [ind.code, { code: ind.code, label: meta?.name ?? ind.title, sourceNote: meta?.sourceNote ?? null, sourceOrganization: meta?.sourceOrganization ?? null, ...data }] as const
        }),
      )
      for (const [code, v] of loaded) out[code] = v
    }
    // A provider error page arrives as 200 with no rows: refuse it rather than overwrite good data.
    const filled = Object.values(out).filter((v) => Object.keys(v.series).length > 20).length
    if (filled < INDICATORS.length * 0.8) throw new Error(`World Bank returned data for only ${filled} of ${INDICATORS.length} indicators`)
    return out
  },
}

/* ── Crude oil benchmarks (EIA) ─────────────────────────────────────── */

/** The three headline benchmarks; the rest of the crude source is refined products. */
export const CORE_BENCHMARKS = ['RBRTE', 'RWTC', 'RNGWHHD']

export interface CrudeData {
  series: { id: string; name: string; unit: string; points: { date: string; value: number }[] }[]
}

export const crude: SourceDefinition<CrudeData> = {
  id: 'crude',
  name: 'Energy benchmarks (crude, gas and refined products)',
  publisher: 'U.S. Energy Information Administration',
  url: 'https://www.eia.gov/opendata/',
  licence: 'Public domain (U.S. Government work)',
  kind: 'official',
  cadence: 'Daily spot prices, published with a short lag; checked every 6 hours',
  caveat:
    'Brent is the international benchmark against which Nigerian grades such as Bonny Light are priced; it is not the price of Nigerian crude itself.',
  ttlMs: 6 * HOUR,
  configured: () => Boolean(env('EIA_API_KEY')),
  async load(signal) {
    const series = []
    const SERIES = [
      { id: 'RBRTE', name: 'Brent', unit: 'US$ per barrel', route: 'petroleum/pri/spt' },
      { id: 'RWTC', name: 'WTI', unit: 'US$ per barrel', route: 'petroleum/pri/spt' },
      { id: 'RNGWHHD', name: 'Henry Hub gas', unit: 'US$ per MMBtu', route: 'natural-gas/pri/fut' },
      { id: 'EER_EPMRU_PF4_Y35NY_DPG', name: 'Gasoline', unit: 'US$ per gallon, New York Harbor', route: 'petroleum/pri/spt' },
      { id: 'EER_EPD2DXL0_PF4_RGC_DPG', name: 'Diesel', unit: 'US$ per gallon, ULSD US Gulf Coast', route: 'petroleum/pri/spt' },
      { id: 'EER_EPJK_PF4_RGC_DPG', name: 'Jet fuel', unit: 'US$ per gallon, US Gulf Coast', route: 'petroleum/pri/spt' },
      { id: 'EER_EPD2F_PF4_Y35NY_DPG', name: 'Heating oil', unit: 'US$ per gallon, New York Harbor', route: 'petroleum/pri/spt' },
      { id: 'EER_EPLLPA_PF4_Y44MB_DPG', name: 'Propane', unit: 'US$ per gallon, Mont Belvieu', route: 'petroleum/pri/spt' },
    ] as const
    for (const { id, name, unit, route } of SERIES) {
      const q = new URLSearchParams({
        api_key: env('EIA_API_KEY') ?? '',
        frequency: 'daily',
        'data[0]': 'value',
        'facets[series][]': id,
        'sort[0][column]': 'period',
        'sort[0][direction]': 'desc',
        length: '400',
      })
      const res = await getJSON<{ response: { data: { period: string; value: string | number }[] } }>(
        `https://api.eia.gov/v2/${route}/data/?${q}`,
        signal,
      )
      const points = res.response.data
        .map((d) => ({ date: d.period, value: Number(d.value) }))
        .filter((d) => Number.isFinite(d.value))
        .reverse()
      if (!points.length) { if (id === 'RBRTE' || id === 'RWTC') throw new Error(`EIA returned no ${name} observations`); continue }
      series.push({ id, name, unit, points })
    }
    return { series }
  },
}

/* ── Retail fuel prices (RapidAPI, optional) ────────────────────────── */

export interface FuelData {
  products: { product: string; priceNgnPerLitre: number; region: string; asOf: string }[]
}

/**
 * Optional adapter. No RapidAPI listing for Nigerian pump prices has been
 * validated for this platform yet, so the adapter stays dormant until both
 * RAPIDAPI_KEY and RAPIDAPI_FUEL_HOST are set. The response is expected to
 * be an array of { product, price, region, date }; adjust `load` to the
 * chosen provider's schema and add a test before enabling in production.
 * Until then the site points readers to the NBS Price Watch series.
 */
export const fuel: SourceDefinition<FuelData> = {
  id: 'fuel',
  name: 'Retail petroleum product prices',
  publisher: 'RapidAPI provider (to be selected)',
  url: 'https://rapidapi.com',
  licence: 'Per provider subscription terms',
  kind: 'commercial',
  cadence: 'Daily once configured',
  caveat:
    'Official monthly averages are published by the National Bureau of Statistics in its Petroleum Products Price Watch.',
  ttlMs: 12 * HOUR,
  configured: () => Boolean(env('RAPIDAPI_KEY') && env('RAPIDAPI_FUEL_HOST')),
  async load(signal) {
    const host = env('RAPIDAPI_FUEL_HOST')!
    const rows = await getJSON<{ product: string; price: number; region: string; date: string }[]>(`https://${host}/`, signal, {
      headers: { 'X-RapidAPI-Key': env('RAPIDAPI_KEY')!, 'X-RapidAPI-Host': host },
    })
    return {
      products: rows
        .filter((r) => Number.isFinite(r.price))
        .map((r) => ({ product: r.product, priceNgnPerLitre: r.price, region: r.region, asOf: r.date })),
    }
  },
}

/* ── US weekly fundamentals (EIA) ────────────────────────────────────── */

export interface WeeklySeries { id: string; name: string; unit: string; decimals: number; points: { date: string; value: number }[] }
export const WEEKLY: { id: string; name: string; unit: string; decimals: number; route: string }[] = [
  { id: 'WCESTUS1', name: 'US crude stocks (excl. SPR)', unit: 'million barrels', decimals: 1, route: 'petroleum/stoc/wstk' },
  { id: 'WCSSTUS1', name: 'Strategic Petroleum Reserve', unit: 'million barrels', decimals: 1, route: 'petroleum/stoc/wstk' },
  { id: 'NW2_EPG0_SWO_R48_BCF', name: 'US gas in storage', unit: 'billion cubic feet', decimals: 0, route: 'natural-gas/stor/wkly' },
  { id: 'WCRFPUS2', name: 'US crude production', unit: 'million barrels per day', decimals: 2, route: 'petroleum/sum/sndw' },
  { id: 'EMM_EPMR_PTE_NUS_DPG', name: 'US retail gasoline', unit: 'US$ per gallon', decimals: 3, route: 'petroleum/pri/gnd' },
  { id: 'EMD_EPD2D_PTE_NUS_DPG', name: 'US retail diesel', unit: 'US$ per gallon', decimals: 3, route: 'petroleum/pri/gnd' },
]
/** EIA reports stocks in thousand barrels and production in thousand b/d; show millions. */
const WEEKLY_SCALE: Record<string, number> = { WCESTUS1: 1000, WCSSTUS1: 1000, WCRFPUS2: 1000 }

export const eiaWeekly: SourceDefinition<WeeklySeries[]> = {
  id: 'eiaweekly',
  name: 'US weekly oil and gas fundamentals',
  publisher: 'U.S. Energy Information Administration',
  url: 'https://www.eia.gov/petroleum/supply/weekly/',
  licence: 'Public domain (U.S. Government work)',
  kind: 'official',
  cadence: 'Weekly (petroleum status report on Wednesdays, gas storage on Thursdays); checked every 3 hours',
  caveat: 'United States figures. US inventories and production move world oil and gas prices, which is why markets everywhere watch them.',
  ttlMs: 3 * HOUR,
  timeoutMs: 60_000,
  configured: () => Boolean(env('EIA_API_KEY')),
  async load(signal) {
    const out: WeeklySeries[] = []
    for (const w of WEEKLY) {
      const q = new URLSearchParams({ api_key: env('EIA_API_KEY') ?? '', frequency: 'weekly', 'data[0]': 'value', 'facets[series][]': w.id, 'sort[0][column]': 'period', 'sort[0][direction]': 'desc', length: '110' })
      const res = await getJSON<{ response: { data: { period: string; value: string | number }[] } }>(`https://api.eia.gov/v2/${w.route}/data/?${q}`, signal)
      const k = WEEKLY_SCALE[w.id] ?? 1
      const points = res.response.data.map((d) => ({ date: d.period, value: Number(d.value) / k })).filter((d) => Number.isFinite(d.value)).reverse()
      if (points.length) out.push({ id: w.id, name: w.name, unit: w.unit, decimals: w.decimals, points })
    }
    if (!out.length) throw new Error('EIA returned no weekly series')
    return out
  },
}

/* ── International energy statistics (EIA): every country ─────────────── */

export interface IntlSeries { id: string; name: string; unit: string; decimals: number; values: Record<string, { year: number; value: number }[]> }
/** `scale` divides EIA's unit into the displayed one (EIA "MT" for coal is thousand tonnes). */
export const INTL: { id: string; name: string; unit: string; decimals: number; product: number; activity: number; unitId: string; scale?: number }[] = [
  { id: 'oil', name: 'Crude oil production', unit: 'thousand b/d', decimals: 0, product: 57, activity: 1, unitId: 'TBPD' },
  { id: 'oilcons', name: 'Oil consumption', unit: 'thousand b/d', decimals: 0, product: 5, activity: 2, unitId: 'TBPD' },
  { id: 'gas', name: 'Gas production', unit: 'bcm', decimals: 1, product: 26, activity: 1, unitId: 'BCM' },
  { id: 'gascons', name: 'Gas consumption', unit: 'bcm', decimals: 1, product: 26, activity: 2, unitId: 'BCM' },
  { id: 'coal', name: 'Coal production', unit: 'million tonnes', decimals: 1, product: 7, activity: 1, unitId: 'MT', scale: 1000 },
  { id: 'power', name: 'Electricity generation', unit: 'TWh', decimals: 1, product: 2, activity: 12, unitId: 'BKWH' },
  { id: 'renew', name: 'Renewable generation', unit: 'TWh', decimals: 1, product: 29, activity: 12, unitId: 'BKWH' },
  { id: 'energy', name: 'Primary energy consumption', unit: 'quad Btu', decimals: 2, product: 44, activity: 2, unitId: 'QBTU' },
]

export const eiaIntl: SourceDefinition<IntlSeries[]> = {
  id: 'eiaintl',
  name: 'Production and consumption by country (oil, gas, coal, power)',
  publisher: 'U.S. Energy Information Administration, International Energy Statistics',
  url: 'https://www.eia.gov/international/data/world',
  licence: 'Public domain (U.S. Government work)',
  kind: 'official',
  cadence: 'Annual national statistics, revised through the year; checked daily',
  caveat: 'Annual figures; the latest year is often an EIA estimate and can be revised. Coal tonnes are not adjusted for quality.',
  ttlMs: 24 * HOUR,
  timeoutMs: 180_000,
  configured: () => Boolean(env('EIA_API_KEY')),
  async load(signal) {
    const out: IntlSeries[] = []
    const start = String(new Date().getUTCFullYear() - 11)
    for (const s of INTL) {
      const q = new URLSearchParams({ api_key: env('EIA_API_KEY') ?? '', frequency: 'annual', 'data[0]': 'value', 'facets[productId][]': String(s.product), 'facets[activityId][]': String(s.activity), 'facets[unit][]': s.unitId, start, length: '5000' })
      const res = await getJSON<{ response: { data: { period: string; countryRegionId: string; countryRegionTypeId: string; value: string | number }[] } }>(`https://api.eia.gov/v2/international/data/?${q}`, signal)
      const values: IntlSeries['values'] = {}
      for (const d of res.response.data) {
        const v = Number(d.value) / (s.scale ?? 1)
        if (!Number.isFinite(v) || (d.countryRegionTypeId !== 'c' && d.countryRegionId !== 'WORL')) continue
        const iso = d.countryRegionId === 'WORL' ? 'WLD' : d.countryRegionId
        ;(values[iso] ??= []).push({ year: Number(d.period), value: v })
      }
      for (const k in values) values[k]!.sort((a, b) => a.year - b.year)
      if (Object.keys(values).length) out.push({ id: s.id, name: s.name, unit: s.unit, decimals: s.decimals, values })
    }
    if (!out.length) throw new Error('EIA returned no international statistics')
    return out
  },
}

export const ALL_SOURCES = [news, fx, fxHistory, solar, crude, eiaWeekly, eiaIntl, worldbank, ember, fred, equities, retailFuel, rapidNews, entsoe, events, finance] as const

/* ── Per-country solar (on demand, cached per capital) ──────────────── */

const solarDefs = new Map<string, SourceDefinition<SolarCity>>()
/** Seven-day irradiation forecast for one location, created on first use. */
export function solarAt(iso3: string, place: string, lat: number, lon: number): SourceDefinition<SolarCity> {
  const existing = solarDefs.get(iso3)
  if (existing) return existing
  const def: SourceDefinition<SolarCity> = {
    ...solar,
    id: `solar-${iso3.toLowerCase()}`,
    name: `Solar irradiation forecast, ${place}`,
    history: undefined,
    async load(signal) {
      const q = new URLSearchParams({ latitude: String(lat), longitude: String(lon), daily: 'shortwave_radiation_sum,sunshine_duration', timezone: 'auto', forecast_days: '7' })
      type Day = { daily: { time: string[]; shortwave_radiation_sum: (number | null)[]; sunshine_duration: (number | null)[] } }
      const loc = await getJSON<Day>(`https://api.open-meteo.com/v1/forecast?${q}`, signal)
      return {
        name: place,
        iso3,
        days: loc.daily.time.map((date, d) => ({
          date,
          kwhPerM2: Math.round(((loc.daily.shortwave_radiation_sum[d] ?? 0) / 3.6) * 100) / 100,
          sunshineHours: Math.round(((loc.daily.sunshine_duration[d] ?? 0) / 3600) * 10) / 10,
        })),
      }
    },
  }
  solarDefs.set(iso3, def)
  return def
}
