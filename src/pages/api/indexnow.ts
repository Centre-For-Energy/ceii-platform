import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { SECTIONS, sitemapSection } from '@/lib/sitemap'
import { submitIndexNow } from '@/lib/indexnow'

/**
 * Operator endpoint (daily cron): submit the URLs whose content changed in the
 * last two days to IndexNow, or every indexable URL with ?all=1.
 */
export const POST: APIRoute = async ({ request, url }) => {
  if (!operatorAuthorised(request)) return new Response('Unauthorised', { status: 401 })
  const all = url.searchParams.get('all') === '1'
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10)
  const entries = (await Promise.all(SECTIONS.map((s) => sitemapSection(s)))).flat()
  const paths = entries.filter((e) => all || (e.lastmod && e.lastmod >= since)).map((e) => e.path)
  const r = await submitIndexNow(paths)
  return new Response(JSON.stringify({ ...r, considered: entries.length }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
