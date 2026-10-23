/**
 * Shared presentation for the events calendar: the Centre's own events (CMS)
 * and the live listings from src/lib/data/events.ts, as one list.
 */
import type { Item } from '@/lib/cms/content'
import type { EnergyEvent } from '@/lib/data/events'
import { countryByIso } from '@/lib/countries'
import { worldZone } from '@/lib/markets'
import { SITE } from '@/lib/seo'
import { ORG } from '@/lib/site'

export interface CalendarEvent extends EnergyEvent { ceii: boolean; summary: string | null }

const lagosDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })

export function fromCms(i: Item): CalendarEvent {
  const place = i.location ?? null
  return {
    id: `ceii-${i.slug}`, title: i.title, start: lagosDay(i.starts_at ?? i.published_at ?? i.created_at),
    end: i.ends_at ? lagosDay(i.ends_at) : null, precision: 'day',
    time: i.starts_at ? `${new Date(i.starts_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })} Abuja time` : null,
    type: i.category || 'Event', place, online: Boolean(i.online_url) && !place,
    countries: place && /abuja|lagos|nigeria/i.test(place) ? ['NGA'] : [], organiser: ORG.name, url: `/events/${i.slug}`, via: 'IEA', ceii: true, summary: i.summary || null,
  }
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parts = (d: string) => ({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1, d: Number(d.slice(8, 10)) })

/** "26 Oct", "26–27 Oct", "30 Oct – 2 Nov", or "November (date to be confirmed)". */
export function when(e: EnergyEvent): string {
  const a = parts(e.start)
  if (e.precision === 'month') return `${MONTH[a.m]} ${a.y}, date to be confirmed`
  if (!e.end || e.end === e.start) return `${a.d} ${MON[a.m]} ${a.y}`
  const b = parts(e.end)
  return a.m === b.m && a.y === b.y ? `${a.d}–${b.d} ${MON[a.m]} ${a.y}` : `${a.d} ${MON[a.m]} – ${b.d} ${MON[b.m]} ${b.y}`
}
export const monthKey = (e: EnergyEvent) => e.start.slice(0, 7)
export const monthLabel = (key: string) => `${MONTH[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`
export const dayNum = (e: EnergyEvent) => (e.precision === 'month' ? '—' : String(parts(e.start).d))
export const monShort = (e: EnergyEvent) => MON[parts(e.start).m]!
export const flagOf = (e: EnergyEvent) => (e.countries[0] ? countryByIso(e.countries[0])?.flag ?? '' : '')
export const zoneOf = (e: EnergyEvent) => (e.countries[0] ? worldZone(e.countries[0]) : null)

/** schema.org Event for listings with a known day (Google needs a full start date and a location). */
export function eventSchema(e: CalendarEvent) {
  if (e.precision !== 'day') return null
  const url = e.url.startsWith('/') ? `${SITE}${e.url}` : e.url
  return {
    '@type': 'Event', name: e.title, startDate: e.start, ...(e.end ? { endDate: e.end } : {}), url,
    description: e.summary ?? `${e.type ?? "Event"} organised by ${e.organiser}${e.online ? ', online' : e.place ? `, in ${e.place}` : ''}.`,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: e.online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    location: e.online || !e.place
      ? { '@type': 'VirtualLocation', url }
      : { '@type': 'Place', name: e.place, address: { '@type': 'PostalAddress', addressLocality: e.place, ...(e.countries[0] ? { addressCountry: countryByIso(e.countries[0])?.iso2 } : {}) } },
    organizer: e.ceii ? { '@id': `${SITE}/#organization` } : { '@type': 'Organization', name: e.organiser },
  }
}
