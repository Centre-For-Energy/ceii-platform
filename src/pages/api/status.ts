import type { APIRoute } from 'astro'
import { getAllStatus } from '@/lib/data'

/** Freshness of every data source, as shown in the footer and on /sources. */
export const GET: APIRoute = async () => {
  const all = await getAllStatus()
  const body = all.map((s) => ({ id: s.meta.id, name: s.meta.name, status: s.status, fetchedAt: s.fetchedAt, error: s.error }))
  return new Response(JSON.stringify({ sources: body, time: new Date().toISOString() }, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}
