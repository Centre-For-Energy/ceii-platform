import type { Series } from '@/components/LineChart.astro'
import { COUNTRY_NAMES, REGIONS } from './indicators'
import type { IndicatorSeries } from './sources'

interface Opts {
  from?: number
  /** Economy drawn as the emphasised line. Defaults to the world. */
  focus?: string
  /** Comparators drawn as context lines. Defaults to the world's regions. */
  compare?: string[]
}

/**
 * Focus economy in orange, the world as a dashed reference, comparators as
 * recessive context lines. Works for any economy or aggregate.
 */
export function chartSeries(ind: IndicatorSeries | undefined, { from = 2000, focus = 'WLD', compare }: Opts = {}): Series[] {
  if (!ind) return []
  const others = compare ?? REGIONS.map((r) => r.iso3).filter((k) => k !== 'WLD')
  const keys = [focus, ...(focus === 'WLD' ? [] : ['WLD']), ...others.filter((k) => k !== focus && k !== 'WLD')]
  return keys
    .map((k) => ({
      key: k,
      name: COUNTRY_NAMES[k] ?? k,
      role: (k === focus ? 'focus' : k === 'WLD' ? 'reference' : 'context') as Series['role'],
      points: (ind.series[k] ?? []).filter((o) => o.year >= from).map((o) => ({ x: o.year, y: o.value })),
    }))
    .filter((s) => s.points.length > 1)
}

export function latest(ind: IndicatorSeries | undefined, iso = 'NGA') {
  const s = ind?.series[iso]
  return s?.length ? s[s.length - 1]! : null
}

/** Change in a series over `years`, using the closest available year. */
export function changeOver(ind: IndicatorSeries | undefined, years: number, iso = 'NGA') {
  const s = ind?.series[iso]
  if (!s || s.length < 2) return null
  const last = s[s.length - 1]!
  const base = [...s].reverse().find((o) => o.year <= last.year - years)
  return base ? { from: base, to: last, delta: last.value - base.value } : null
}

/** Latest value for every economy (aggregates excluded), highest first. */
export function ranking(ind: IndicatorSeries | undefined, economies: Set<string>) {
  if (!ind) return []
  return Object.entries(ind.series)
    .filter(([k, obs]) => economies.has(k) && obs.length)
    .map(([k, obs]) => ({ iso3: k, ...obs[obs.length - 1]! }))
    .sort((a, b) => b.value - a.value)
}
