import type { APIRoute } from 'astro'
import { getCrude, getFred } from '@/lib/data'
import { priceBySlug } from '@/lib/markets'

/** One benchmark's full retrieved history as CSV, with provenance columns. */
export const GET: APIRoute = async ({ params }) => {
  const def = priceBySlug(params.slug ?? '')
  if (!def) return new Response('Not found', { status: 404 })
  const snap = def.source === 'eia' ? await getCrude() : await getFred()
  const pts = def.source === 'eia'
    ? (snap.data as Awaited<ReturnType<typeof getCrude>>['data'])?.series.find((s) => s.id === def.id)?.points
    : (snap.data as Awaited<ReturnType<typeof getFred>>['data'])?.find((c) => c.id === def.id)?.points
  if (!pts?.length) return new Response('This series is temporarily unavailable.', { status: 503 })
  const source = def.source === 'eia' ? 'U.S. Energy Information Administration' : 'International Monetary Fund, via FRED'
  const lines = ['date,value,unit,series_id,source,retrieved_at', ...pts.map((p) => `${p.date},${p.value},"${def.unit}",${def.id},"${source}",${snap.fetchedAt ?? ''}`)]
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ceii-${def.slug}.csv"`, 'Cache-Control': 'public, max-age=3600' },
  })
}
