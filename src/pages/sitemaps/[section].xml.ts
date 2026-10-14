import type { APIRoute } from 'astro'
import { SECTIONS, sitemapSection, type Section } from '@/lib/sitemap'

export const GET: APIRoute = async ({ params, site }) => {
  const name = params.section as Section
  if (!SECTIONS.includes(name)) return new Response('Not found', { status: 404 })
  const urls = (await sitemapSection(name)).map((e) => `<url><loc>${new URL(e.path, site).href}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`).join('')
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' },
  })
}
