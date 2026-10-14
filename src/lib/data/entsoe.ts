/**
 * Day-ahead wholesale electricity prices for European bidding zones, from the
 * ENTSO-E Transparency Platform (the European grid operators' data service).
 *
 * The official price is the single day-ahead coupling (SDAC) auction result,
 * published around 13:00 CET for the next day. Responses can also carry
 * later intraday auction series (tagged with a classification sequence);
 * those are ignored. Days are counted in Central European Time, the market's
 * own clock.
 */
import { env } from '@/lib/env'
import { getText, type SourceDefinition } from './engine'

const HOUR = 3_600_000
const DAY = 24 * HOUR

export interface PowerZone { iso3: string; code: string; name: string; note?: string }
/** One zone per country; where a country has several, the most-traded one. */
export const ZONES: PowerZone[] = [
  { iso3: 'DEU', code: '10Y1001A1001A82H', name: 'Germany', note: 'Germany–Luxembourg bidding zone' },
  { iso3: 'FRA', code: '10YFR-RTE------C', name: 'France' },
  { iso3: 'ESP', code: '10YES-REE------0', name: 'Spain' },
  { iso3: 'PRT', code: '10YPT-REN------W', name: 'Portugal' },
  { iso3: 'ITA', code: '10Y1001A1001A73I', name: 'Italy', note: 'Northern Italy bidding zone' },
  { iso3: 'NLD', code: '10YNL----------L', name: 'Netherlands' },
  { iso3: 'BEL', code: '10YBE----------2', name: 'Belgium' },
  { iso3: 'AUT', code: '10YAT-APG------L', name: 'Austria' },
  { iso3: 'CHE', code: '10YCH-SWISSGRIDZ', name: 'Switzerland' },
  { iso3: 'POL', code: '10YPL-AREA-----S', name: 'Poland' },
  { iso3: 'CZE', code: '10YCZ-CEPS-----N', name: 'Czechia' },
  { iso3: 'SVK', code: '10YSK-SEPS-----K', name: 'Slovakia' },
  { iso3: 'HUN', code: '10YHU-MAVIR----U', name: 'Hungary' },
  { iso3: 'SVN', code: '10YSI-ELES-----O', name: 'Slovenia' },
  { iso3: 'HRV', code: '10YHR-HEP------M', name: 'Croatia' },
  { iso3: 'ROU', code: '10YRO-TEL------P', name: 'Romania' },
  { iso3: 'BGR', code: '10YCA-BULGARIA-R', name: 'Bulgaria' },
  { iso3: 'GRC', code: '10YGR-HTSO-----Y', name: 'Greece' },
  { iso3: 'SRB', code: '10YCS-SERBIATSOV', name: 'Serbia' },
  { iso3: 'DNK', code: '10YDK-1--------W', name: 'Denmark', note: 'Western Denmark (DK1) bidding zone' },
  { iso3: 'SWE', code: '10Y1001A1001A46L', name: 'Sweden', note: 'Stockholm area (SE3) bidding zone' },
  { iso3: 'NOR', code: '10YNO-1--------2', name: 'Norway', note: 'Oslo area (NO1) bidding zone' },
  { iso3: 'FIN', code: '10YFI-1--------U', name: 'Finland' },
  { iso3: 'EST', code: '10Y1001A1001A39I', name: 'Estonia' },
  { iso3: 'LVA', code: '10YLV-1001A00074', name: 'Latvia' },
  { iso3: 'LTU', code: '10YLT-1001A0008Q', name: 'Lithuania' },
  { iso3: 'IRL', code: '10Y1001A1001A59C', name: 'Ireland', note: 'Single Electricity Market of Ireland and Northern Ireland' },
]

export interface PowerDay { date: string; avg: number; min: number; max: number }
export interface PowerCurve { date: string; hours: (number | null)[] }
export interface PowerPrices {
  /** Daily average, minimum and maximum, oldest first (about 30 days). */
  days: PowerDay[]
  today: PowerCurve | null
  tomorrow: PowerCurve | null
}
export type EntsoeData = Record<string, PowerPrices>

// Formatters are costly to build: create them once (a refresh formats ~150,000 timestamps).
const CET_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' })
const CET_HOUR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', hour: '2-digit', hourCycle: 'h23' })
const cetDate = (t: number) => CET_DATE.format(t)
const cetHour = (t: number) => Number(CET_HOUR.format(t))
const stamp = (d: Date) => d.toISOString().replace(/[-:T]/g, '').slice(0, 12)

/** Day-ahead price points (timestamp, EUR/MWh) from one A44 document. */
export function parseDayAhead(xml: string): { t: number; v: number }[] {
  const series = [...xml.matchAll(/<TimeSeries>([\s\S]*?)<\/TimeSeries>/g)].map((m) => m[1]!)
  const seq = (ts: string) => /classificationSequence_AttributeInstanceComponent\.position>(\d+)</.exec(ts)?.[1] ?? null
  // The untagged series is the day-ahead auction; fall back to sequence 1 when a zone only publishes tagged ones.
  const chosen = series.some((s) => seq(s) === null) ? series.filter((s) => seq(s) === null) : series.filter((s) => seq(s) === '1')
  const out = new Map<number, number>()
  for (const ts of chosen) {
    for (const per of ts.matchAll(/<Period>([\s\S]*?)<\/Period>/g)) {
      const body = per[1]!
      const start = Date.parse(/<start>([^<]+)</.exec(body)![1]!)
      const end = Date.parse(/<end>([^<]+)</.exec(body)![1]!)
      const res = /<resolution>PT(\d+)M</.exec(body)
      if (!res) continue
      const step = Number(res[1]) * 60_000
      const pts = new Map([...body.matchAll(/<position>(\d+)<\/position>\s*<price\.amount>([-\d.]+)<\/price\.amount>/g)].map((m) => [Number(m[1]), Number(m[2])]))
      // Curve type A03: a missing position repeats the previous price.
      let last: number | null = null
      for (let i = 1; start + (i - 1) * step < end; i++) {
        const v: number | null = pts.get(i) ?? last
        if (v == null) continue
        last = v
        out.set(start + (i - 1) * step, v)
      }
    }
  }
  return [...out].map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t)
}

export function summarise(points: { t: number; v: number }[], now = Date.now()): PowerPrices {
  const byDay = new Map<string, number[]>()
  const byHour = new Map<string, number[][]>()
  for (const p of points) {
    const d = cetDate(p.t)
    byDay.set(d, [...(byDay.get(d) ?? []), p.v])
    const hours = byHour.get(d) ?? Array.from({ length: 24 }, () => [])
    hours[cetHour(p.t)]!.push(p.v)
    byHour.set(d, hours)
  }
  const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  const round = (v: number) => Math.round(v * 100) / 100
  const curve = (date: string): PowerCurve | null => {
    const h = byHour.get(date)
    return h && h.some((x) => x.length) ? { date, hours: h.map((x) => (x.length ? round(avg(x)) : null)) } : null
  }
  const today = cetDate(now), tomorrow = cetDate(now + DAY)
  return {
    days: [...byDay].filter(([, v]) => v.length >= 20).map(([date, v]) => ({ date, avg: round(avg(v)), min: round(Math.min(...v)), max: round(Math.max(...v)) })).sort((a, b) => a.date.localeCompare(b.date)),
    today: curve(today),
    tomorrow: curve(tomorrow),
  }
}

export const entsoe: SourceDefinition<EntsoeData> = {
  id: 'entsoe',
  name: 'European wholesale electricity prices (day-ahead)',
  publisher: 'ENTSO-E Transparency Platform',
  url: 'https://transparency.entsoe.eu',
  licence: 'ENTSO-E Transparency Platform terms; free reuse with attribution',
  kind: 'official',
  cadence: 'Day-ahead auction results each day around 13:00 CET; checked hourly',
  caveat: 'Wholesale day-ahead prices in euros per megawatt-hour, before network charges, taxes and retail margins. Not the price households pay.',
  ttlMs: HOUR,
  minIntervalMs: 45 * 60_000,
  timeoutMs: 180_000,
  configured: () => Boolean(env('ENTSOE_KEY')),
  async load(signal) {
    const end = new Date(Date.now() + 2 * DAY), start = new Date(Date.now() - 31 * DAY)
    const out: EntsoeData = {}
    const queue = [...ZONES]
    // A few requests at a time: well inside ENTSO-E's limit of 400 a minute.
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let z = queue.shift(); z; z = queue.shift()) {
        try {
          const xml = await getText(`https://web-api.tp.entsoe.eu/api?securityToken=${env('ENTSOE_KEY')}&documentType=A44&in_Domain=${z.code}&out_Domain=${z.code}&periodStart=${stamp(start)}&periodEnd=${stamp(end)}`, signal)
          const s = summarise(parseDayAhead(xml))
          if (s.days.length) out[z.iso3] = s
        } catch { /* one zone failing never blocks the others */ }
      }
    }))
    if (Object.keys(out).length < ZONES.length / 2) throw new Error(`Only ${Object.keys(out).length} of ${ZONES.length} zones returned prices`)
    return out
  },
}
