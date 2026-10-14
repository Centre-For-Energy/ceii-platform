/**
 * CEII Energy Terminal snapshot: one compact payload with every live panel,
 * used for the server render and for the terminal's 60-second client poll
 * (/api/v1/terminal.json).
 */
import world from '@/data/world/countries.json'
import { getCrude, getFx, getIndicators, getNews, getSolar, type SourceStatus } from './data'
import { CORE_BENCHMARKS } from './data/sources'
import { readHistory } from './data/engine'
import { INDICATORS } from './data/indicators'
import { newsSlug } from './data/newsroom'
import { COUNTRY_NAMES } from './data/indicators'

export interface TerminalSnapshot {
  at: string
  status: Record<string, { status: SourceStatus; fetchedAt: string | null }>
  fx: { code: string; name: string; rate: number; prev: number | null }[] | null
  fxSince: string | null
  crude: { name: string; value: number; change: number | null; date: string; spark: number[] }[] | null
  solar: { city: string; today: number; week: number[] }[] | null
  macroFor: { iso3: string; name: string }
  macro: { slug: string; label: string; value: number; year: number; change: number | null; suffix: string; decimals: number; better: string }[]
  grid: { plants: number; mw: number; byFuel: { fuel: string; mw: number; n: number }[]; top: { name: string; mw: number; fuel: string }[] }
  wire: { title: string; source: string; at: string; href: string; topic: string | null; official: boolean }[]
}

const FX_NAMES: Record<string, string> = { EUR: 'Euro', GBP: 'Pound sterling', JPY: 'Japanese yen', CNY: 'Chinese yuan', INR: 'Indian rupee', NGN: 'Nigerian naira', ZAR: 'South African rand', BRL: 'Brazilian real', SAR: 'Saudi riyal', CAD: 'Canadian dollar' }
const MACRO = ['electricity-access', 'clean-cooking', 'renewable-electricity-share', 'renewable-electricity-ex-hydro', 'electricity-from-coal', 'electricity-from-gas', 'power-consumption-per-capita', 'co2-per-capita', 'energy-intensity', 'gdp-per-capita']

export async function terminalSnapshot(iso = 'WLD'): Promise<TerminalSnapshot> {
  const [fx, crude, solar, wb, news, fxHist] = await Promise.all([getFx(), getCrude(), getSolar(), getIndicators(), getNews(), readHistory('fx')])
  const prev = fxHist.length > 1 ? fxHist[fxHist.length - 2]!.v : null

  const macro = MACRO.map((slug) => INDICATORS.find((i) => i.slug === slug)!)
    .map((def) => {
      const s = wb.data?.[def.code]?.series[iso] ?? []
      const last = s.at(-1)
      const before = s.at(-2)
      if (!last) return null
      return { slug: def.slug, label: def.short, value: last.value, year: last.year, change: before ? last.value - before.value : null, suffix: def.suffix, decimals: def.decimals, better: def.better }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)

  // Worldwide installed capacity from WRI's Global Power Plant Database (2021 release).
  const fuelTotals = new Map<string, { mw: number; n: number }>()
  const allTop: { name: string; mw: number; fuel: string; iso3: string }[] = []
  for (const c of world.countries) {
    if (!c.plants) continue
    for (const [f, mw] of Object.entries(c.plants.byFuel)) {
      const e = fuelTotals.get(f) ?? { mw: 0, n: 0 }
      e.mw += mw as number
      fuelTotals.set(f, e)
    }
    for (const p of c.plants.top) allTop.push({ name: p.name, mw: p.mw, fuel: p.fuel, iso3: c.iso3 })
  }
  const plantCount = world.countries.reduce((a, c) => a + (c.plants?.count ?? 0), 0)
  const byFuel = [...fuelTotals].map(([fuel, e]) => ({ fuel, mw: Math.round(e.mw), n: 0 })).sort((a, b) => b.mw - a.mw).slice(0, 8)

  return {
    at: new Date().toISOString(),
    status: Object.fromEntries([fx, crude, solar, wb, news].map((s) => [s.meta.id, { status: s.status, fetchedAt: s.fetchedAt }])),
    fx: fx.data?.usd ? Object.keys(FX_NAMES).filter((c) => fx.data!.usd[c]).map((code) => ({ code, name: FX_NAMES[code]!, rate: fx.data!.usd[code]!, prev: prev?.[`USD${code}`] ?? null })) : null,
    fxSince: fxHist[0]?.t ?? null,
    crude: crude.data
      ? crude.data.series.filter((s) => CORE_BENCHMARKS.includes(s.id)).map((s) => {
          const last = s.points.at(-1)!
          const before = s.points.at(-2)
          return { name: s.name, value: last.value, change: before ? last.value - before.value : null, date: last.date, spark: s.points.slice(-60).map((p) => p.value) }
        })
      : null,
    solar: solar.data ? solar.data.map((c) => ({ city: c.name, today: c.days[0]?.kwhPerM2 ?? 0, week: c.days.map((d) => d.kwhPerM2) })) : null,
    macroFor: { iso3: iso, name: COUNTRY_NAMES[iso] ?? iso },
    macro,
    grid: {
      plants: plantCount,
      mw: byFuel.reduce((a, f) => a + f.mw, 0),
      byFuel,
      top: allTop.sort((a, b) => b.mw - a.mw).slice(0, 8).map((p) => ({ name: `${p.name} (${p.iso3})`, mw: p.mw, fuel: p.fuel.toLowerCase() })),
    },
    wire: (news.data?.items ?? []).slice(0, 16).map((n) => ({
      title: n.title, source: n.source, at: n.publishedAt, href: `/news/${newsSlug(n)}`, topic: n.topics[0] ?? null, official: n.kind === 'official',
    })),
  }
}
