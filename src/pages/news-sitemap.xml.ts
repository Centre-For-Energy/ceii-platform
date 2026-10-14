import type { APIRoute } from 'astro'
import { listDesk } from '@/lib/desk'
import { newsSlug } from '@/lib/data/newsroom'

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Google News sitemap: the Centre's own CEII Desk articles from the last two
 * days. Pages that only summarise another outlet's story are not listed (and
 * carry noindex), because Google News accepts original reporting only.
 */
export const GET: APIRoute = async ({ site }) => {
  const cutoff = Date.now() - 48 * 3600_000
  let items: ReturnType<typeof listDesk> = []
  try { items = listDesk(200).filter((d) => d.status === 'published' && Date.parse(d.published_at) > cutoff) } catch { /* database not ready */ }
  const urls = items.map((d) => {
    const first = d.sources[0]
    const loc = new URL(`/news/${newsSlug({ title: first?.title ?? d.title, link: first?.url ?? '' })}`, site).href
    return `<url><loc>${loc}</loc><news:news><news:publication><news:name>Centre for Energy Investment and Innovation</news:name><news:language>en</news:language></news:publication><news:publication_date>${d.published_at}</news:publication_date><news:title>${x(d.title)}</news:title></news:news></url>`
  }).join('')
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
  })
}
