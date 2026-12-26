import type { APIRoute } from 'astro'
import { searchAll } from '@/lib/search'
import { memo } from '@/lib/respcache'

/** Fast type-ahead results for the header search box (top six matches). */
export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
  if (q.length < 2) return new Response(JSON.stringify({ q, hits: [] }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  const body = await memo(`suggest:${q.toLowerCase()}`, 300_000, async () => {
    const r = await searchAll(q, 6)
    return JSON.stringify({ q, hits: r.hits.map((h) => ({ kind: h.kind, title: h.title, href: h.href, meta: h.meta })) })
  })
  return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })
}
