import { describe, expect, it } from 'vitest'
import { mayMeasure, parseConsent, regimeFor } from '../src/lib/privacy'
import { screen } from '../src/lib/data/signals'

const req = (headers: Record<string, string> = {}) => new Request('https://centreforenergy.org/about', { headers })

describe('consent rules by jurisdiction', () => {
  it('requires opt-in under GDPR, UK GDPR and the NDPA, and when location is unknown', () => {
    for (const c of ['DE', 'FR', 'GB', 'NG', 'BR', null]) expect(regimeFor(c).model).toBe('opt-in')
  })
  it('uses opt-out with notice in the United States and Canada', () => {
    expect(regimeFor('US').model).toBe('opt-out')
    expect(regimeFor('CA').model).toBe('opt-out')
  })
  it('never counts an opt-in visitor who has not chosen', () => {
    expect(mayMeasure(req(), 'DE')).toBe(false)
    expect(mayMeasure(req(), 'NG')).toBe(false)
  })
  it('honours Global Privacy Control and Do Not Track where no choice exists', () => {
    expect(mayMeasure(req(), 'US')).toBe(true)
    expect(mayMeasure(req({ 'sec-gpc': '1' }), 'US')).toBe(false)
    expect(mayMeasure(req({ dnt: '1' }), 'US')).toBe(false)
  })
  it('follows an explicit choice everywhere', () => {
    expect(mayMeasure(req({ cookie: 'x=1; ceii_consent=v1.1.0.2026-10-13' }), 'DE')).toBe(true)
    expect(mayMeasure(req({ cookie: 'ceii_consent=v1.0.1.2026-10-13' }), 'US')).toBe(false)
    expect(parseConsent('ceii_consent=v1.0.1.2026-10-13')).toEqual({ analytics: false, preferences: true, at: '2026-10-13' })
    expect(parseConsent('ceii_consent=garbage')).toBeNull()
  })
})

describe('signals screen', () => {
  const series = (last: number) => ({ id: 's', label: 'S', group: 'g', period: 'day', href: '/', points: [...Array.from({ length: 60 }, (_, i) => ({ date: `d${i}`, value: 100 + (i % 2 ? 0.5 : -0.5) })), { date: 'last', value: last }] })
  it('ranks an unusual move far above a routine one', () => {
    const [top] = screen([series(100.5), { ...series(110), id: 'big' }])
    expect(top!.id).toBe('big')
    expect(Math.abs(top!.z)).toBeGreaterThan(5)
  })
  it('skips series without enough history', () => {
    expect(screen([{ ...series(1), points: series(1).points.slice(-5) }])).toHaveLength(0)
  })
})
