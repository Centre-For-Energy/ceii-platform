/**
 * The energy events calendar: conferences, trainings, webinars and report
 * launches published by others, read live from two open listings —
 *
 *  - the IEA's upcoming-events page (dates, titles, type and city as listed);
 *  - energypedia's events portal, a community calendar on Semantic MediaWiki
 *    queried through its public `ask` API (CC BY-SA 4.0).
 *
 * Only listing facts are kept (title, date, place, organiser, link); every
 * event links to its organiser's page. Nothing is described beyond what
 * the listing says.
 */
import { countriesIn } from '@/lib/countries'
import { getJSON, getText, type SourceDefinition } from './engine'

const HOUR = 3_600_000

export interface EnergyEvent {
  id: string
  title: string
  /** YYYY-MM-DD; with precision 'month' only the year and month are known. */
  start: string
  end: string | null
  precision: 'day' | 'month'
  /** Local time range as listed, e.g. "14:00–15:00 Paris time". */
  time: string | null
  type: string | null
  place: string | null
  online: boolean
  /** ISO3 codes of the host country, if the listing names one. */
  countries: string[]
  organiser: string
  url: string
  via: 'IEA' | 'energypedia'
}

export interface EventsData { events: EnergyEvent[] }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')
const decode = (s: string) => s.replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

/** Names the country registry spells differently from these listings. */
const ALIASES: [RegExp, string][] = [
  [/\bTurkey\b/i, 'Türkiye'], [/\bUnited Kingdom of Great Britain\b|\bUK\b|\bLondon\b/, 'United Kingdom'], [/\bUSA\b|\bUnited States of America\b/, 'United States'],
  [/\bCôte d['’]Ivoire\b|\bCote d['’]Ivoire\b/i, 'Ivory Coast'], [/\bRepublic of Korea\b|\bKorea, Republic\b/i, 'South Korea'], [/\bViet ?Nam\b/i, 'Vietnam'],
  [/\bUnited Republic of Tanzania\b/i, 'Tanzania'], [/\bRussian Federation\b/i, 'Russia'], [/\bCzech Republic\b/i, 'Czechia'],
]
export function placeCountries(place: string): string[] {
  let t = place.replace(/\bof Great Britain and Northern Ireland\b/i, '')
  for (const [re, name] of ALIASES) if (re.test(t)) t += ` ${name}`
  return countriesIn(t).slice(0, 2)
}
const ONLINE = /\b(online|virtual|webinar|zoom|hybrid)\b/i

/** IEA listing: "26 Oct 2026", "26 Oct 2026 14:00—15:00" or "Nov 2026". */
export function parseIea(html: string): EnergyEvent[] {
  const out: EnergyEvent[] = []
  for (const a of html.match(/<article class="m-event-listing[\s\S]*?<\/article>/g) ?? []) {
    const href = /href="(\/events\/[a-z0-9-]+)"/.exec(a)?.[1]
    const title = text(/m-event-listing__hover">([\s\S]*?)<\/span>/.exec(a)?.[1] ?? '')
    const when = text(/m-event-listing__date__text">([\s\S]*?)<\/div>/.exec(a)?.[1] ?? '')
    const meta = text(/m-event-listing__meta">([\s\S]*?)<\/div>\s*<\/div>/.exec(a)?.[1] ?? '')
    if (!href || !title || !when) continue
    const d = /^(?:(\d{1,2}) )?([A-Za-z]{3}) (\d{4})(?: (\d{2}:\d{2})\s*[—–-]\s*(\d{2}:\d{2}))?/.exec(when)
    if (!d) continue
    const m = MONTHS.indexOf(d[2]!.toLowerCase())
    if (m < 0) continue
    const [type, place] = meta.split(/\s*—\s*/)
    const start = `${d[3]}-${pad(m + 1)}-${d[1] ? pad(Number(d[1])) : '01'}`
    out.push({
      id: `iea-${href.split('/').pop()}`, title, start, end: null, precision: d[1] ? 'day' : 'month',
      time: d[4] ? `${d[4]}–${d[5]} Paris time` : null,
      type: type || null, place: place || null, online: !place || ONLINE.test(type ?? ''),
      countries: place ? placeCountries(place) : [], organiser: 'International Energy Agency', url: `https://www.iea.org${href}`, via: 'IEA',
    })
  }
  return out
}

interface AskRow {
  printouts: Record<string, (string | { raw?: string; timestamp?: string; fulltext?: string })[]>
  fulltext: string
  fullurl: string
}
const ymd = (ts?: string) => (ts ? new Date(Number(ts) * 1000).toISOString().slice(0, 10) : null)
const first = (r: AskRow, k: string) => { const v = r.printouts[k]?.[0]; return typeof v === 'string' ? v : v?.fulltext ?? null }

export function parseEnergypedia(rows: AskRow[]): EnergyEvent[] {
  const out: EnergyEvent[] = []
  for (const r of rows) {
    const b = r.printouts.Beginning?.[0], e = r.printouts.End?.[0]
    const start = typeof b === 'object' ? ymd(b.timestamp) : null
    if (!start || !/^20\d\d-/.test(start)) continue // a few entries carry malformed years
    const title = (first(r, 'Event title') ?? r.fulltext.replace(/^Event - /, '')).replace(/\s+\d$/, '').trim()
    const place = first(r, 'Location')
    const country = first(r, 'Country')
    const online = ONLINE.test(`${place ?? ''}`)
    const where = [place, country && country !== 'Worldwide' ? country : null].filter(Boolean).join(', ')
    const link = first(r, 'Event url')
    out.push({
      id: `ep-${r.fullurl.split('/wiki/').pop()!.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 90)}`,
      title, start, end: typeof e === 'object' ? ymd(e.timestamp) : null, precision: 'day', time: null,
      type: null, place: place, online, countries: online ? [] : placeCountries(where),
      organiser: first(r, 'Organizer') ?? 'Listed on energypedia', url: link && /^https?:\/\//.test(link) ? link : r.fullurl, via: 'energypedia',
    })
  }
  return out
}

/** Not over yet; an event known only by month stays listed until that month ends. */
export const isUpcoming = (e: EnergyEvent, today: string) =>
  e.precision === 'month' ? e.start.slice(0, 7) >= today.slice(0, 7) : (e.end ?? e.start) >= today

/** Same event listed twice (energypedia has duplicates such as "… 2"): keep the first. */
function dedupe(events: EnergyEvent[]) {
  const key = (e: EnergyEvent) => `${e.start}|${e.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40)}`
  const seen = new Set<string>()
  return events.filter((e) => (seen.has(key(e)) ? false : (seen.add(key(e)), true)))
}

export const events: SourceDefinition<EventsData> = {
  id: 'events',
  name: 'Energy events calendar',
  publisher: 'International Energy Agency; energypedia',
  url: 'https://www.iea.org/events',
  licence: 'Listing facts with links to each organiser; energypedia listings CC BY-SA 4.0',
  kind: 'open-data',
  cadence: 'Checked every 6 hours',
  caveat: 'Events organised by others, as their organisers list them. Dates and venues can change: confirm on the organiser’s page before travelling.',
  ttlMs: 6 * HOUR,
  timeoutMs: 45_000,
  async load(signal) {
    const today = new Date().toISOString().slice(0, 10)
    const query = `[[Category:Events]][[Beginning::>${today}]]|?Beginning|?End|?Location|?Country|?Event title|?Event url|?Organizer|sort=Beginning|order=asc|limit=200`
    const [iea, ep] = await Promise.allSettled([
      getText('https://www.iea.org/events/upcoming', signal).then(parseIea),
      getJSON<{ query?: { results?: Record<string, AskRow> } }>(`https://energypedia.info/api.php?${new URLSearchParams({ action: 'ask', format: 'json', query })}`, signal)
        .then((d) => parseEnergypedia(Object.values(d.query?.results ?? {}))),
    ])
    const all = [...(iea.status === 'fulfilled' ? iea.value : []), ...(ep.status === 'fulfilled' ? ep.value : [])]
    if (!all.length) throw new Error('No event listing could be read')
    return { events: dedupe(all.filter((e) => isUpcoming(e, today))).sort((a, b) => a.start.localeCompare(b.start)) }
  },
}
