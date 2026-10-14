import { describe, expect, it } from 'vitest'
import { parseDayAhead, summarise } from '../src/lib/data/entsoe'

const period = (start: string, end: string, res: number, pts: [number, number][]) =>
  `<Period><timeInterval><start>${start}</start><end>${end}</end></timeInterval><resolution>PT${res}M</resolution>${pts.map(([p, v]) => `<Point><position>${p}</position><price.amount>${v}</price.amount></Point>`).join('')}</Period>`
const series = (body: string, seq?: number) => `<TimeSeries>${seq ? `<classificationSequence_AttributeInstanceComponent.position>${seq}</classificationSequence_AttributeInstanceComponent.position>` : ''}${body}</TimeSeries>`

describe('ENTSO-E day-ahead parsing', () => {
  it('uses the untagged day-ahead series and ignores intraday auctions', () => {
    const xml = series(period('2026-10-12T22:00Z', '2026-10-12T23:00Z', 60, [[1, 100]])) + series(period('2026-10-12T22:00Z', '2026-10-12T23:00Z', 60, [[1, 999]]), 2)
    expect(parseDayAhead(xml).map((p) => p.v)).toEqual([100])
  })
  it('falls back to sequence 1 when only tagged series exist', () => {
    const xml = series(period('2026-10-12T22:00Z', '2026-10-12T23:00Z', 60, [[1, 50]]), 1) + series(period('2026-10-12T22:00Z', '2026-10-12T23:00Z', 60, [[1, 70]]), 2)
    expect(parseDayAhead(xml).map((p) => p.v)).toEqual([50])
  })
  it('repeats the previous price where a position is omitted (curve type A03)', () => {
    const xml = series(period('2026-10-12T22:00Z', '2026-10-12T23:00Z', 15, [[1, 10], [3, 30]]))
    expect(parseDayAhead(xml).map((p) => p.v)).toEqual([10, 10, 30, 30])
  })
  it('summarises a market day in Central European Time', () => {
    const pts = Array.from({ length: 24 }, (_, h) => ({ t: Date.parse('2026-10-12T22:00:00Z') + h * 3_600_000, v: h }))
    const s = summarise(pts, Date.parse('2026-10-13T10:00:00Z'))
    expect(s.days).toEqual([{ date: '2026-10-13', avg: 11.5, min: 0, max: 23 }])
    expect(s.today?.hours[0]).toBe(0)
    expect(s.today?.hours[23]).toBe(23)
    expect(s.tomorrow).toBeNull()
  })
})
