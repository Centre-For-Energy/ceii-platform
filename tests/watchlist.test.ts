import { describe, expect, it } from 'vitest'
import { alertDue, buildWatchAlert, cleanCountries, cleanFuels, MAX_COUNTRIES, MAX_FUELS, type WatchForAlert } from '../src/lib/watchlist-core'

const now = new Date('2026-12-26T12:00:00Z')
const base: WatchForAlert = { id: 1, email: 'a@b.org', countries: ['NGA'], fuels: ['brent-crude-oil'], createdAt: '2026-12-20T00:00:00Z', lastSentAt: null }
const story = (title: string, iso: string, publishedAt: string) => ({ title, href: '/news/x', source: 'Test', publishedAt, countries: [iso] })
const prices = (brent: [string, number][]) => [{ slug: 'brent-crude-oil', points: brent.map(([date, value]) => ({ date, value })) }]

describe('watchlist choices', () => {
  it('keeps real ISO3 codes only, removes duplicates and caps the list', () => {
    expect(cleanCountries(['nga', 'NGA', 'FRA', 'ZZZ', ''])).toEqual(['NGA', 'FRA'])
    expect(cleanCountries(Array.from({ length: 50 }, () => 'NGA'))).toHaveLength(1)
    const many = ['NGA', 'FRA', 'DEU', 'IND', 'CHN', 'USA', 'GBR', 'BRA', 'ZAF', 'EGY', 'KEN', 'GHA', 'JPN', 'CAN', 'AUS', 'ITA', 'ESP', 'MEX', 'ARG', 'TUR', 'SAU', 'ARE']
    expect(cleanCountries(many)).toHaveLength(MAX_COUNTRIES)
  })
  it('keeps known price slugs only, without duplicates, capped', () => {
    expect(cleanFuels(['brent-crude-oil', 'brent-crude-oil', 'not-a-price', 'diesel'])).toEqual(['brent-crude-oil', 'diesel'])
    expect(cleanFuels(Array.from({ length: 20 }, (_, i) => ['brent-crude-oil', 'wti-crude-oil', 'diesel', 'gasoline', 'jet-fuel', 'heating-oil', 'propane', 'eu-gas', 'asian-lng', 'coal', 'uranium', 'copper', 'nickel', 'zinc', 'aluminium', 'iron-ore', 'henry-hub-natural-gas'][i % 17]!))).toHaveLength(MAX_FUELS)
  })
})

describe('watchlist alert contents', () => {
  it('includes new stories about watched countries and price moves of 2% or more', () => {
    const alert = buildWatchAlert(
      base,
      { news: [story('Nigeria grid news', 'NGA', '2026-12-25T10:00:00Z'), story('France story', 'FRA', '2026-12-25T11:00:00Z')], prices: prices([['2026-12-24', 70], ['2026-12-25', 72]]) },
      now,
    )
    expect(alert?.stories.map((s) => s.title)).toEqual(['Nigeria grid news'])
    expect(alert?.moves).toHaveLength(1)
    expect(alert?.moves[0]!.pct).toBeCloseTo(2.857, 2)
    expect(alert?.moves[0]!.href).toBe('/prices/brent-crude-oil')
  })
  it('ignores small price moves and stories older than the alert window', () => {
    const alert = buildWatchAlert(
      base,
      { news: [story('Old story', 'NGA', '2026-12-10T10:00:00Z')], prices: prices([['2026-12-24', 70], ['2026-12-25', 71]]) },
      now,
    )
    expect(alert).toBeNull()
  })
  it('does not repeat a price reading already sent, or a story before the last alert', () => {
    const w = { ...base, lastSentAt: '2026-12-25T13:00:00Z' }
    const alert = buildWatchAlert(
      w,
      { news: [story('Already sent', 'NGA', '2026-12-25T10:00:00Z'), story('Fresh', 'NGA', '2026-12-26T08:00:00Z')], prices: prices([['2026-12-24', 70], ['2026-12-25', 80]]) },
      now,
    )
    expect(alert?.moves).toEqual([])
    expect(alert?.stories.map((s) => s.title)).toEqual(['Fresh'])
  })
  it('sends a price-only alert when a watched country has no news', () => {
    const w = { ...base, countries: [] }
    const alert = buildWatchAlert(w, { news: [], prices: prices([['2026-12-24', 80], ['2026-12-25', 76]]) }, now)
    expect(alert?.stories).toEqual([])
    expect(alert?.moves[0]!.pct).toBeLessThan(-2)
  })
  it('caps one alert in 20 hours', () => {
    expect(alertDue(base, now)).toBe(true)
    expect(alertDue({ ...base, lastSentAt: '2026-12-26T00:00:00Z' }, now)).toBe(false)
    expect(alertDue({ ...base, lastSentAt: '2026-12-25T10:00:00Z' }, now)).toBe(true)
  })
})
