const TZ = 'Africa/Lagos'

export const fmtNumber = (n: number, decimals = 0) =>
  new Intl.NumberFormat('en-NG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)

export const fmtCompact = (n: number) =>
  new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(new Date(iso))

export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ, timeZoneName: 'short',
  }).format(new Date(iso))

export const fmtDay = (isoDate: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${isoDate}T12:00:00Z`))

/** "12 min ago", "3 h ago", "2 days ago" — server-rendered, refreshed client-side. */
export function fmtAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 90) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 36) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

/** A calendar date ("6 Oct 2026") from an ISO date or timestamp, without time-zone drift. */
export const fmtShortDate = (isoDate: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${isoDate.slice(0, 10)}T12:00:00Z`))
