import type { APIRoute } from 'astro'
import { getIndicators } from '@/lib/data'
import { COUNTRY_NAMES, bySlug } from '@/lib/data/indicators'

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)

/** Tidy CSV: one row per country-year, with provenance columns. */
export const GET: APIRoute = async ({ params }) => {
  const def = bySlug(params.slug ?? '')
  if (!def) return new Response('Not found', { status: 404 })
  const wb = await getIndicators()
  const ind = wb.data?.[def.code]
  if (!ind) return new Response('This dataset is temporarily unavailable.', { status: 503 })
  const rows = [['country_iso3', 'country', 'year', 'value', 'unit', 'series_code', 'source', 'licence', 'retrieved_at']]
  for (const [iso, obs] of Object.entries(ind.series)) {
    for (const o of obs) {
      rows.push([iso, COUNTRY_NAMES[iso] ?? iso, String(o.year), String(o.value), def.unit, def.code, 'World Bank, World Development Indicators', 'CC BY 4.0', wb.fetchedAt ?? ''])
    }
  }
  return new Response(rows.map((r) => r.map(esc).join(',')).join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="ceii-${def.slug}.csv"`,
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
