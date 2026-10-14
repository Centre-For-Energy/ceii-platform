import type { APIRoute } from 'astro'
import { getPublished } from '@/lib/cms/content'
import { SITE } from '@/lib/seo'
const ics = (d: string) => d.replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
export const GET: APIRoute = ({ params }) => {
  const e = getPublished('event', params.slug ?? '')
  if (!e || !e.starts_at) return new Response('Not found', { status: 404 })
  const end = e.ends_at ?? new Date(Date.parse(e.starts_at) + 2 * 3600_000).toISOString()
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CEII//Events//EN', 'BEGIN:VEVENT', `UID:${e.id}@centreforenergy.org`, `DTSTAMP:${ics(new Date().toISOString())}`,
    `DTSTART:${ics(e.starts_at)}`, `DTEND:${ics(end)}`, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.summary)}`, `LOCATION:${esc(e.location ?? e.online_url ?? '')}`, `URL:${SITE}/events/${e.slug}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${e.slug}.ics"` } })
}
