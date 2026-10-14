/**
 * Initial payload for the full CEII Energy Terminal (/terminal). Rendered
 * into the page so the terminal paints instantly; the client then polls
 * /api/v1/terminal-pro.json every 60 s and fetches country panes on demand.
 */
import { getCrude, getEmber, getEntsoe, getEquities, getFred, getFx, getFxHistory, getIndicators, getIntl, getNews, getRetailFuel, getSolar, getWeekly } from './data'
import { ZONES } from './data/entsoe'
import { screen, type SignalSeries } from './data/signals'
import { ranking } from './data/intl'
import { upcomingReleases } from './data/calendar'
import { upcomingEvents } from './cms/content'
import { deskLinkSet } from './desk'
import { readHistory } from './data/engine'
import { FX_HISTORY_CODES } from './data/sources'
import { newsSlug } from './data/newsroom'
import { COUNTRIES } from './countries'
import type { SourceStatus } from './data'

const METRICS = [
  { id: 'access', code: 'EG.ELC.ACCS.ZS', label: 'Electricity access', suffix: '%', decimals: 1 },
  { id: 'renew', code: 'EG.ELC.RNEW.ZS', label: 'Renewable power', suffix: '%', decimals: 1 },
  { id: 'co2', code: 'EN.GHG.CO2.PC.CE.AR5', label: 'CO₂ per person', suffix: ' t', decimals: 2 },
  { id: 'power', code: 'EG.USE.ELEC.KH.PC', label: 'Power use per person', suffix: ' kWh', decimals: 0 },
  { id: 'cook', code: 'EG.CFT.ACCS.ZS', label: 'Clean cooking', suffix: '%', decimals: 0 },
]
const WORLD = [
  { code: 'EG.ELC.ACCS.ZS', label: 'Electricity access', suffix: '%', decimals: 1 },
  { code: 'EG.ELC.RNEW.ZS', label: 'Renewable electricity', suffix: '%', decimals: 1 },
  { code: 'EG.ELC.COAL.ZS', label: 'Coal in power mix', suffix: '%', decimals: 1 },
  { code: 'EN.GHG.CO2.MT.CE.AR5', label: 'CO₂ emissions', suffix: ' Mt', decimals: 0 },
  { code: 'EG.EGY.PRIM.PP.KD', label: 'Energy intensity', suffix: ' MJ/$', decimals: 2 },
]
const NAMES: Record<string, string> = {
  EUR: 'Euro', GBP: 'Pound sterling', JPY: 'Japanese yen', CNY: 'Chinese yuan', INR: 'Indian rupee', ZAR: 'South African rand',
  BRL: 'Brazilian real', CAD: 'Canadian dollar', AUD: 'Australian dollar', KRW: 'Korean won', MXN: 'Mexican peso', TRY: 'Turkish lira', NGN: 'Nigerian naira',
}

export async function terminalPro() {
  const [crude, fx, fxh, solar, wb, news, weekly, intl, fxLog, emb, fred, eq, fuel, ent] = await Promise.all([getCrude(), getFx(), getFxHistory(), getSolar(), getIndicators(), getNews(), getWeekly(), getIntl(), readHistory('fx').catch(() => []), getEmber(), getFred(), getEquities(), getRetailFuel(), getEntsoe()])
  const deskSet = deskLinkSet()
  const COUNTRY_ISO = new Set(COUNTRIES.map((c) => c.iso3))
  const last = (code: string, iso: string) => wb.data?.[code]?.series[iso]?.at(-1) ?? null
  const status: Record<string, SourceStatus> = Object.fromEntries([crude, fx, fxh, solar, wb, news, weekly, intl, emb, fred, eq, fuel, ent].map((s) => [s.meta.id, s.status]))

  // The ECB does not publish the naira: use the platform's own hourly observations, one point per day.
  const ngnDaily = new Map<string, number>()
  // Naira per dollar: recorded as USDNGN, and as rates.USD (NGN base) in every point.
  for (const h of fxLog) { const v = h.v.USDNGN ?? h.v.USD; if (v) ngnDaily.set(h.t.slice(0, 10), v) }
  const ngnHist = [...ngnDaily].map(([date, value]) => ({ date, value }))
  const watch = [...FX_HISTORY_CODES, 'NGN'].map((code) => {
    const hist = code === 'NGN' ? ngnHist : (fxh.data?.series[code] ?? [])
    const now = fx.data?.usd?.[code] ?? hist.at(-1)?.value ?? null
    return { code, name: NAMES[code] ?? code, now, hist: hist.slice(-260).map((p) => p.value), histFrom: hist.at(-260)?.date ?? hist[0]?.date ?? null }
  }).filter((w) => w.now)

  // European day-ahead power: today's average and range per zone, with tomorrow's once the auction has run.
  const curveStats = (h: (number | null)[] | undefined) => {
    const v = (h ?? []).map((x, i) => ({ h: i, v: x })).filter((x): x is { h: number; v: number } => x.v != null)
    if (!v.length) return null
    const lo = v.reduce((a, b) => (b.v < a.v ? b : a)), hi = v.reduce((a, b) => (b.v > a.v ? b : a))
    return { avg: v.reduce((s, x) => s + x.v, 0) / v.length, lo, hi }
  }
  const power = ZONES.flatMap((z) => {
    const e = ent.data?.[z.iso3]
    const today = curveStats(e?.today?.hours)
    if (!e || !today) return []
    const c = COUNTRIES.find((x) => x.iso3 === z.iso3)
    return [{ iso3: z.iso3, name: z.name, slug: c?.slug ?? '', date: e.today!.date, today, tomorrow: curveStats(e.tomorrow?.hours)?.avg ?? null, hours: e.today!.hours }]
  }).sort((a, b) => a.today.avg - b.today.avg)

  // The day in brief: plain sentences computed from the figures above, nothing else.
  const nf = (v: number, d = 2) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
  const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const brief: { text: string; href: string }[] = []
  const moves = (crude.data?.series ?? []).map((sr) => { const a = sr.points.at(-1), b = sr.points.at(-2); return a && b ? { sr, a, pct: ((a.value - b.value) / b.value) * 100 } : null }).filter((x) => x !== null)
  const brent = moves.find((m) => m.sr.id === 'RBRTE')
  if (brent) brief.push({ text: `Brent $${nf(brent.a.value)} a barrel on ${day(brent.a.date)}, ${brent.pct >= 0 ? 'up' : 'down'} ${nf(Math.abs(brent.pct), Math.abs(brent.pct) < 1 ? 2 : 1)}% on the previous session`, href: '/prices/brent-crude-oil' })
  const mover = [...moves].filter((m) => m.sr.id !== 'RBRTE').sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0]
  if (mover && Math.abs(mover.pct) >= 1) brief.push({ text: `Largest benchmark move: ${mover.sr.name} ${mover.pct >= 0 ? '+' : '−'}${nf(Math.abs(mover.pct), 1)}%`, href: '/prices' })
  if (fx.data?.usd?.NGN) brief.push({ text: `Naira ₦${nf(fx.data.usd.NGN)} per US dollar (reference rate, ${day(fx.data.providerUpdatedAt)})`, href: '/exchange-rates/usd-to-ngn' })
  if (power.length > 1) { const lo = power[0]!, hi = power.at(-1)!; brief.push({ text: `European power today: ${lo.name} cheapest at €${nf(lo.today.avg, 0)}/MWh, ${hi.name} dearest at €${nf(hi.today.avg, 0)}`, href: '/electricity-prices' }) }

  return {
    at: new Date().toISOString(),
    brief,
    power,
    status,
    benchmarks: (crude.data?.series ?? []).map((s) => ({ id: s.id, name: s.name, unit: s.unit, points: s.points.slice(-260) })),
    watch,
    world: WORLD.map((w) => ({ ...w, v: last(w.code, 'WLD') })).filter((w) => w.v),
    metrics: [
      ...METRICS.map((m) => ({
        id: m.id, label: m.label, suffix: m.suffix, decimals: m.decimals,
        values: Object.fromEntries(COUNTRIES.map((c) => [c.iso3, last(m.code, c.iso3)]).filter(([, v]) => v).map(([k, v]) => [k, [(v as { value: number }).value, (v as { year: number }).year]])),
      })),
      ...(emb.data ? [
        { id: 'clean', label: 'Clean power (Ember)', suffix: '%', decimals: 1, values: Object.fromEntries(Object.entries(emb.data.mix).filter(([k]) => COUNTRY_ISO.has(k)).map(([k, m]) => [k, [m.clean, m.year]])) },
        { id: 'ci', label: 'Grid carbon intensity', suffix: ' g/kWh', decimals: 0, values: Object.fromEntries(Object.entries(emb.data.intensity).filter(([k]) => COUNTRY_ISO.has(k)).map(([k, v]) => [k, [v.value, v.year]])) },
      ] : []),
    ],
    countries: COUNTRIES.map((c) => [c.iso3, c.common, c.flag, c.region] as const),
    solar: (solar.data ?? []).map((c) => ({ city: c.name, iso3: c.iso3 ?? null, week: c.days.map((d) => d.kwhPerM2) })),
    weekly: (weekly.data ?? []).map((w) => {
      const last = w.points.at(-1)!, prev = w.points.at(-2)
      return { id: w.id, name: w.name, unit: w.unit, decimals: w.decimals, date: last.date, value: last.value, change: prev ? last.value - prev.value : null, spark: w.points.slice(-52).map((p) => p.value) }
    }),
    producers: (intl.data ?? []).filter((s) => ['oil', 'gas', 'coal', 'power', 'renew'].includes(s.id)).map((s) => {
      const r = ranking(s)
      const ng = r.find((x) => x.iso3 === 'NGA')
      return { id: s.id, name: s.name, unit: s.unit, decimals: s.decimals, count: r.length, top: r.slice(0, 12), nga: ng && ng.rank > 12 ? ng : null }
    }),
    calendar: [
      ...upcomingReleases(10),
      ...upcomingEvents(4).map((e) => ({ at: e.starts_at!, title: e.title, who: 'CEII event', href: `/events/${e.slug}`, kind: 'ceii' as const })),
    ].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 10),
    commodities: (fred.data ?? []).map((c) => {
      const lastP = c.points.at(-1)!, prev = c.points.at(-2), yr = c.points.at(-13)
      return { id: c.id, name: c.name, unit: c.unit, group: c.group, decimals: c.decimals, date: lastP.date, value: lastP.value, mom: prev ? ((lastP.value - prev.value) / prev.value) * 100 : null, yoy: yr ? ((lastP.value - yr.value) / yr.value) * 100 : null, spark: c.points.slice(-36).map((p) => p.value) }
    }),
    equities: eq.data ?? [],
    equitiesAt: eq.fetchedAt,
    pump: fuel.data ? {
      europe: fuel.data.europe.filter((e) => e.gasoline).sort((a, b) => b.gasoline! - a.gasoline!),
      usAvg: (() => { const v = fuel.data.usa.map((u) => u.regular).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null })(),
      usDieselAvg: (() => { const v = fuel.data.usa.map((u) => u.diesel).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null })(),
      at: fuel.fetchedAt,
    } : null,
    signals: screen([
      ...(crude.data?.series ?? []).map((s): SignalSeries => ({ id: s.id, label: s.name, group: 'Prices', points: s.points, period: 'day', href: '/terminal' })),
      ...(weekly.data ?? []).map((w): SignalSeries => ({ id: w.id, label: w.name, group: 'US fundamentals', points: w.points, period: 'week', href: '/terminal', mode: w.unit.includes('$') ? 'pct' : 'abs' })),
      ...FX_HISTORY_CODES.map((code): SignalSeries => ({ id: `fx-${code}`, label: `USD/${code}`, group: 'Currencies', points: fxh.data?.series[code] ?? [], period: 'day', href: '/terminal' })),
      ...(fred.data ?? []).map((c): SignalSeries => ({ id: c.id, label: c.name, group: 'Commodities', points: c.points, period: 'month', href: '/terminal' })),
    ]).slice(0, 8),
    wire: (news.data?.items ?? []).slice(0, 80).map((n) => ({
      desk: deskSet.has(n.link),
      t: n.title, s: n.source, at: n.publishedAt, href: `/news/${newsSlug(n)}`, topic: n.topics[0] ?? null, off: n.kind === 'official', c: n.countries?.[0] ?? null,
    })),
  }
}
export type TerminalPro = Awaited<ReturnType<typeof terminalPro>>
