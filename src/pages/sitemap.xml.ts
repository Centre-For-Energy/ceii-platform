import type { APIRoute } from 'astro'
import { SECTIONS, sitemapSection } from '@/lib/sitemap'

/** Sitemap index: one child sitemap per section of the site. */
export const GET: APIRoute = async ({ site }) => {
  const parts = await Promise.all(SECTIONS.map(async (s) => {
    const e = await sitemapSection(s)
    const last = e.map((x) => x.lastmod).filter(Boolean).sort().at(-1)
    return `<sitemap><loc>${new URL(`/sitemaps/${s}.xml`, site).href}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}</sitemap>`
  }))
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${parts.join('')}</sitemapindex>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' },
  })
}
