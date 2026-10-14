import { describe, expect, it } from 'vitest'
import { changeOver, chartSeries, latest, ranking } from '../src/lib/data/series'
import type { IndicatorSeries } from '../src/lib/data/sources'

const ind: IndicatorSeries = {
  code: 'X', label: 'X', sourceNote: null, sourceOrganization: null, lastUpdated: null,
  series: {
    NGA: [{ year: 2010, value: 50 }, { year: 2014, value: 54 }, { year: 2024, value: 62.5 }],
    SSF: [{ year: 2010, value: 30 }, { year: 2024, value: 50 }],
    WLD: [{ year: 2010, value: 80 }, { year: 2024, value: 92 }],
    GHA: [{ year: 2024, value: 88 }],
  },
}

describe('series helpers', () => {
  it('focuses the chosen economy, keeps the world as reference and drops single points', () => {
    const s = chartSeries(ind, { focus: 'NGA', compare: ['SSF', 'GHA'] })
    expect(s.map((x) => [x.key, x.role])).toEqual([['NGA', 'focus'], ['WLD', 'reference'], ['SSF', 'context']])
  })
  it('defaults to the world as focus with regions as context', () => {
    const s = chartSeries(ind)
    expect(s[0]).toMatchObject({ key: 'WLD', role: 'focus' })
  })
  it('finds the latest observation', () => expect(latest(ind)).toEqual({ year: 2024, value: 62.5 }))
  it('ranks economies only, highest first', () => {
    expect(ranking(ind, new Set(['NGA', 'GHA'])).map((r) => r.iso3)).toEqual(['GHA', 'NGA'])
  })
  it('measures change from the closest year at least N years earlier', () => {
    expect(changeOver(ind, 10)).toMatchObject({ from: { year: 2014 }, delta: 8.5 })
  })
})
