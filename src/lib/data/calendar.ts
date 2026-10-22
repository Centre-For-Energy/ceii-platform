/**
 * Release calendar for the terminal: the recurring market-moving energy data
 * releases on their published schedules, plus CEII's own upcoming events.
 * Schedules are the agencies' standard ones; public holidays can move a
 * release by a day, which the terminal states.
 */
export interface Release { at: string; title: string; who: string; href: string; kind: 'data' | 'ceii' }

/** UTC instant of a wall-clock time in a time zone, for the given calendar date. */
function zoned(y: number, m: number, d: number, hh: number, mm: number, tz: string) {
  const guess = Date.UTC(y, m, d, hh, mm)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess))
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asTz = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'))
  return new Date(guess - (asTz - guess))
}

const WEEKLY = [
  { dow: 3, hh: 10, mm: 30, tz: 'America/New_York', title: 'US Weekly Petroleum Status Report', who: 'US EIA', href: 'https://www.eia.gov/petroleum/supply/weekly/' },
  { dow: 4, hh: 10, mm: 30, tz: 'America/New_York', title: 'US Natural Gas Storage Report', who: 'US EIA', href: 'https://ir.eia.gov/ngs/ngs.html' },
  { dow: 5, hh: 13, mm: 0, tz: 'America/New_York', title: 'North America rig count', who: 'Baker Hughes', href: 'https://rigcount.bakerhughes.com/' },
  { dow: 1, hh: 17, mm: 0, tz: 'America/New_York', title: 'US retail gasoline and diesel prices', who: 'US EIA', href: 'https://www.eia.gov/petroleum/gasdiesel/' },
  { dow: 3, hh: 7, mm: 0, tz: 'Africa/Lagos', title: 'The CEII Energy Brief', who: 'CEII', href: '/newsletter' },
  { dow: 0, hh: 7, mm: 0, tz: 'Africa/Lagos', title: 'The CEII Energy Brief', who: 'CEII', href: '/newsletter' },
]

export function upcomingReleases(days = 10, now = new Date()): Release[] {
  const out: Release[] = []
  for (let i = 0; i <= days; i++) {
    const d = new Date(now.getTime() + i * 86_400_000)
    for (const w of WEEKLY) {
      if (d.getUTCDay() !== w.dow) continue
      const at = zoned(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), w.hh, w.mm, w.tz)
      if (at.getTime() > now.getTime() - 3_600_000) out.push({ at: at.toISOString(), title: w.title, who: w.who, href: w.href, kind: w.who === 'CEII' ? 'ceii' : 'data' })
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at))
}
