import { describe, expect, it } from 'vitest'
import { COUNTRIES, countriesIn, countryBySlug } from '../src/lib/countries'

describe('country registry', () => {
  it('covers every World Bank economy with unique slugs', () => {
    expect(COUNTRIES.length).toBeGreaterThan(200)
    expect(new Set(COUNTRIES.map((c) => c.slug)).size).toBe(COUNTRIES.length)
  })
  it('resolves profiles by slug', () => {
    expect(countryBySlug('nigeria')?.iso3).toBe('NGA')
    expect(countryBySlug('germany')?.currencies).toContain('EUR')
  })
  it('finds countries named in headlines', () => {
    expect(countriesIn('Brent jumps as Saudi Arabia and Russia extend cuts')).toEqual(expect.arrayContaining(['SAU', 'RUS']))
    expect(countriesIn('Grid upgrade announced')).toEqual([])
  })
})

import { trimPartialAggregates } from '../src/lib/data/sources'
describe('World Bank aggregates', () => {
  it('drops an aggregate year that too few countries have reported', () => {
    const countries = ['NGA', 'GHA', 'KEN', 'ZAF', 'EGY', 'SEN', 'CIV', 'CMR', 'AGO', 'ETH']
    const series: Record<string, { year: number; value: number }[]> = Object.fromEntries(countries.map((c, i) => [c, [{ year: 2024, value: 30 + i }, ...(i === 0 ? [{ year: 2025, value: 10 }] : [])]]))
    series.WLD = [{ year: 2024, value: 34.5 }, { year: 2025, value: 15.1 }]
    const out = trimPartialAggregates(series)
    expect(out.WLD).toEqual([{ year: 2024, value: 34.5 }])
    expect(out.NGA).toHaveLength(2) // countries keep their own latest figure
  })
})

import { countriesIn as tagCountries } from '../src/lib/countries'
describe('country tagging', () => {
  it('does not read Niger Delta or Niger State as the country Niger', () => {
    expect(tagCountries('Militants attack pipeline in the Niger Delta')).not.toContain('NER')
    expect(tagCountries('Niger State signs solar deal')).not.toContain('NER')
    expect(tagCountries('Niger Republic signs oil export deal')).toContain('NER')
  })
})
