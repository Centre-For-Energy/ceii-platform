/**
 * Rankings and per-country figures from EIA International Energy Statistics.
 * Shared by the terminal, the country API and the country profile pages.
 */
import type { IntlSeries } from './sources'

export interface Ranked { iso3: string; year: number; value: number; rank: number; share: number | null }

/** Countries ranked by their latest reported year, largest first, with share of the world total. */
export function ranking(s: IntlSeries): Ranked[] {
  const world = s.values.WLD?.at(-1)?.value ?? null
  return Object.entries(s.values)
    .filter(([iso]) => iso !== 'WLD')
    .map(([iso3, pts]) => ({ iso3, ...pts.at(-1)! }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((r, i) => ({ ...r, rank: i + 1, share: world ? (r.value / world) * 100 : null }))
}

/** One economy's latest figure, rank and ten-year history for every series it reports. */
export function countryEnergy(all: IntlSeries[] | null | undefined, iso: string) {
  return (all ?? []).flatMap((s) => {
    const pts = s.values[iso]
    const last = pts?.at(-1)
    if (!pts || !last || last.value <= 0) return []
    const r = iso === 'WLD' ? null : ranking(s).find((x) => x.iso3 === iso) ?? null
    return [{ id: s.id, name: s.name, unit: s.unit, decimals: s.decimals, year: last.year, value: last.value, rank: r?.rank ?? null, of: iso === 'WLD' ? null : ranking(s).length, share: r?.share ?? null, history: pts.slice(-10) }]
  })
}
