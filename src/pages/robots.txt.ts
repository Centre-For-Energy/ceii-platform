import type { APIRoute } from 'astro'

// Built as a file, so the web server can serve it even while the app restarts.
export const prerender = true

/** Crawl rules: everything public is open; operator endpoints and the admin area are not. */
export const GET: APIRoute = ({ site }) => {
  const s = (p: string) => new URL(p, site).href
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/refresh',
    'Disallow: /api/desk/',
    'Disallow: /api/indexnow',
    'Disallow: /api/contact',
    'Disallow: /api/suggest',
    'Disallow: /api/newsletter/',
    'Disallow: /api/privacy-request',
    '',
    `Sitemap: ${s('/sitemap.xml')}`,
    `Sitemap: ${s('/news-sitemap.xml')}`,
    '',
  ].join('\n')
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
