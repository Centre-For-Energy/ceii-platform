import type { APIRoute } from 'astro'
import { upcomingEvents } from '@/lib/cms/content'
import { getEvents } from '@/lib/data'
import { fromCms, type CalendarEvent } from '@/lib/events'
import { SITE } from '@/lib/seo'

/**
 * The whole events calendar as one subscribable iCalendar feed: the Centre's
 * events plus the IEA and energypedia listings. All-day entries, because most
 * listings give dates without times.
 */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n')
const day = (d: string) => d.replace(/-/g, '')
const next = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
/** RFC 5545: lines longer than 75 octets are folded. */
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ` ${s.slice(74)}` } out.push(s); return out.join('\r\n') }

export const GET: APIRoute = async () => {
  const snap = await getEvents()
  const events: CalendarEvent[] = [...upcomingEvents(50).map(fromCms), ...(snap.data?.events ?? []).filter((e) => e.precision === 'day').map((e) => ({ ...e, ceii: false, summary: null }))]
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CEII//Energy events calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Energy events (CEII)', 'X-WR-CALDESC:Energy conferences, trainings and webinars, compiled by the Centre for Energy Investment and Innovation', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H']
  for (const e of events) {
    const url = e.url.startsWith('/') ? `${SITE}${e.url}` : e.url
    lines.push('BEGIN:VEVENT', `UID:${e.id}@centreforenergy.org`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(e.start)}`, `DTEND;VALUE=DATE:${day(next(e.end ?? e.start))}`,
      `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc([e.type, e.time, `Organiser: ${e.organiser}`, url].filter(Boolean).join('\n'))}`,
      `LOCATION:${esc(e.online ? 'Online' : e.place ?? '')}`, `URL:${url}`, 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return new Response(lines.map(fold).join('\r\n'), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
