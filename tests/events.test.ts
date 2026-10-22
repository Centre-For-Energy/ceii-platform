import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { isUpcoming, parseEnergypedia, parseIea, placeCountries } from '@/lib/data/events'
import { objective, toProject } from '@/lib/data/finance'

const iea = readFileSync('tests/fixtures/iea-events.html', 'utf8')
const ep = JSON.parse(readFileSync('tests/fixtures/energypedia-ask.json', 'utf8'))

describe('events calendar', () => {
  it('reads the IEA listing: dates, month-only launches, type and city', () => {
    const ev = parseIea(iea)
    expect(ev.length).toBeGreaterThan(5)
    const stats = ev.find((e) => e.title.startsWith('32nd IEA Energy Statistics'))!
    expect(stats).toMatchObject({ start: '2026-10-26', precision: 'day', type: 'Training', place: 'Paris, France', countries: ['FRA'], online: false })
    const weo = ev.find((e) => e.title === 'World Energy Outlook 2026')!
    expect(weo.precision).toBe('month')
    expect(ev.find((e) => e.title.startsWith('Modernising grids'))).toMatchObject({ online: true, time: '14:00–15:00 Paris time' })
  })
  it('reads energypedia and maps countries, including Türkiye and the UK', () => {
    const ev = parseEnergypedia(Object.values(ep.query.results))
    expect(ev.length).toBeGreaterThan(5)
    expect(ev.every((e) => /^20\d\d-\d\d-\d\d$/.test(e.start))).toBe(true)
    expect(placeCountries('Istanbul Expo Center, Turkey')).toEqual(['TUR'])
    expect(placeCountries('1 Basinghall Avenue, London, United Kingdom of Great Britain and Northern Ireland')).toEqual(['GBR'])
    expect(placeCountries('Kigali Convention Centre, Rwanda')).toEqual(['RWA'])
  })
  it('keeps month-only events until their month ends', () => {
    const e = { precision: 'month', start: '2026-11-01', end: null } as Parameters<typeof isUpcoming>[0]
    expect(isUpcoming(e, '2026-11-20')).toBe(true)
    expect(isUpcoming(e, '2026-12-01')).toBe(false)
  })
})

describe('development finance', () => {
  it('maps World Bank rows to countries and dollars', () => {
    const p = toProject({ id: 'P1', project_name: ' Nigeria Electrification Project ', totalcommamt: '350,000,000', countrycode: ['NG'], closingdate: '4/30/2025 12:00:00 AM', pdo: 'to increase access to electricity services for households. The project has two parts.' })
    expect(p).toMatchObject({ iso3: 'NGA', where: 'Nigeria', usd: 350_000_000, closes: '2025-04-30', name: 'Nigeria Electrification Project' })
    expect(p.objective).toBe('To increase access to electricity services for households.')
    expect(toProject({ id: 'P2', project_name: 'x', countrycode: ['3W'], countryshortname: 'Western and Central Africa' })).toMatchObject({ iso3: null, where: 'Western and Central Africa' })
    expect(objective(undefined)).toBeNull()
  })
})
