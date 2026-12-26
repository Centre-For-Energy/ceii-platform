/**
 * Watchlist storage: SQLite table `watchlists` in the CMS database (backed up
 * with it). Double opt-in: a new or changed list is pending until the address
 * opens the confirmation link. One-click unsubscribe removes the row.
 */
import { randomBytes } from 'node:crypto'
import { getDb, now } from './cms/db'
import { cleanCountries, cleanFuels } from './watchlist-core'

export interface Watchlist {
  id: number
  email: string
  token: string
  status: 'pending' | 'confirmed'
  countries: string[]
  fuels: string[]
  createdAt: string
  confirmedAt: string | null
  lastSentAt: string | null
}

interface Row {
  id: number
  email: string
  token: string
  status: string
  countries: string
  fuels: string
  created_at: string
  confirmed_at: string | null
  last_sent_at: string | null
}

const parse = (r: Row): Watchlist => ({
  id: r.id,
  email: r.email,
  token: r.token,
  status: r.status === 'confirmed' ? 'confirmed' : 'pending',
  countries: safeList(r.countries),
  fuels: safeList(r.fuels),
  createdAt: r.created_at,
  confirmedAt: r.confirmed_at,
  lastSentAt: r.last_sent_at,
})

function safeList(s: string): string[] {
  try { const v = JSON.parse(s); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
}
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const newToken = () => randomBytes(24).toString('base64url')

/** Stores a list and returns the state: already confirmed as asked, or pending a new confirmation email. */
export function saveWatchlist(email: string, countriesIn: string[], fuelsIn: string[]) {
  const e = email.trim().toLowerCase()
  const countries = cleanCountries(countriesIn)
  const fuels = cleanFuels(fuelsIn)
  if (!countries.length && !fuels.length) return { state: 'empty' as const }
  const db = getDb()
  const row = db.prepare('SELECT * FROM watchlists WHERE email = ?').get(e) as Row | undefined
  if (row) {
    const rec = parse(row)
    if (rec.status === 'confirmed' && sameSet(rec.countries, countries) && sameSet(rec.fuels, fuels)) {
      return { state: 'already' as const, record: rec }
    }
    const token = newToken()
    db.prepare(`UPDATE watchlists SET token = ?, status = 'pending', countries = ?, fuels = ?, confirmed_at = NULL WHERE id = ?`)
      .run(token, JSON.stringify(countries), JSON.stringify(fuels), rec.id)
    return { state: 'pending' as const, record: { ...rec, token, status: 'pending' as const, countries, fuels, confirmedAt: null } }
  }
  const token = newToken()
  const createdAt = now()
  db.prepare(`INSERT INTO watchlists (email, token, status, countries, fuels, created_at) VALUES (?, ?, 'pending', ?, ?, ?)`)
    .run(e, token, JSON.stringify(countries), JSON.stringify(fuels), createdAt)
  const record: Watchlist = { id: 0, email: e, token, status: 'pending', countries, fuels, createdAt, confirmedAt: null, lastSentAt: null }
  return { state: 'pending' as const, record }
}

/** Confirms a pending list. Returns null for an unknown token; `fresh` is true only on the first confirmation. */
export function confirmWatchlist(token: string) {
  if (!token) return null
  const db = getDb()
  const row = db.prepare('SELECT * FROM watchlists WHERE token = ?').get(token) as Row | undefined
  if (!row) return null
  const fresh = row.status !== 'confirmed'
  if (fresh) {
    const ts = now()
    db.prepare(`UPDATE watchlists SET status = 'confirmed', confirmed_at = ? WHERE id = ?`).run(ts, row.id)
    return { record: { ...parse(row), status: 'confirmed' as const, confirmedAt: ts }, fresh: true }
  }
  return { record: parse(row), fresh: false }
}

/** One-click unsubscribe: deletes the list and its address. */
export function unsubscribeWatchlist(token: string): boolean {
  if (!token) return false
  const res = getDb().prepare('DELETE FROM watchlists WHERE token = ?').run(token)
  return Number(res.changes) > 0
}

export function allWatchlists(): Watchlist[] {
  const rows = getDb().prepare('SELECT * FROM watchlists ORDER BY created_at DESC').all() as unknown as Row[]
  return rows.map(parse)
}

export function confirmedWatchlists(): Watchlist[] {
  const rows = getDb().prepare(`SELECT * FROM watchlists WHERE status = 'confirmed' ORDER BY created_at`).all() as unknown as Row[]
  return rows.map(parse)
}

export function removeWatchlist(id: number): boolean {
  const res = getDb().prepare('DELETE FROM watchlists WHERE id = ?').run(id)
  return Number(res.changes) > 0
}

export function markWatchlistSent(id: number, at = now()) {
  getDb().prepare('UPDATE watchlists SET last_sent_at = ? WHERE id = ?').run(at, id)
}

export function watchlistStats() {
  const rows = getDb().prepare(`SELECT status, COUNT(*) AS n FROM watchlists GROUP BY status`).all() as unknown as { status: string; n: number }[]
  const n = (s: string) => rows.find((r) => r.status === s)?.n ?? 0
  return { total: rows.reduce((a, r) => a + r.n, 0), confirmed: n('confirmed'), pending: n('pending') }
}
