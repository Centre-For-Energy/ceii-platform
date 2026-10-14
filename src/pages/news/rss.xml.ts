import type { APIRoute } from 'astro'
import { getNews } from '@/lib/data'
import { newsSlug, TOPIC_LABEL } from '@/lib/data/newsroom'
import { SITE } from '@/lib/seo'

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const GET: APIRoute = async () => {
  const news = await getNews()
  const items = (news.data?.items ?? []).slice(0, 60)
  const body = items
    .map((it) => {
      const url = `${SITE}/news/${newsSlug(it)}`
      return `<item><title>${x(it.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(it.publishedAt).toUTCString()}</pubDate><source url="${x(it.link)}">${x(it.source)}</source>${it.topics.map((t) => `<category>${TOPIC_LABEL[t]}</category>`).join('')}<description>${x(`${it.excerpt ?? it.title} — via ${it.source}`)}</description></item>`
    })
    .join('')
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>CEII Newsroom</title><link>${SITE}/news</link><atom:link href="${SITE}/news/rss.xml" rel="self" type="application/rss+xml"/><description>Nigerian energy news with context from the Centre for Energy Investment and Innovation.</description><language>en-ng</language><lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${body}</channel></rss>`
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}
