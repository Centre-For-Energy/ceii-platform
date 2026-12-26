/**
 * Watchlists: pure logic for what people can follow and what an alert says.
 * Kept free of database and network imports so the rules can be tested.
 *
 * A watcher chooses countries (ISO3 codes) and fuels (price slugs). An alert
 * goes out at most once a day, and only when there is something to say:
 * a new story about a watched country, or a watched price that moved 2% or
 * more between its last two readings.
 */
import { ECONOMIES } from './countries'
import { PRICES, priceBySlug } from './markets'

export const MAX_COUNTRIES = 20
export const MAX_FUELS = 12
/** A daily move at or above this percentage is worth an alert. */
export const MOVE_THRESHOLD_PCT = 2

export const FUEL_SLUGS = PRICES.map((p) => p.slug)
const KNOWN_FUEL = new Set(FUEL_SLUGS)

/** Keeps only real ISO3 country codes, without duplicates, in the given order. */
export function cleanCountries(input: string[]): string[] {
  const out: string[] = []
  for (const raw of input) {
    const iso = String(raw ?? '').trim().toUpperCase()
    if (ECONOMIES.has(iso) && !out.includes(iso)) out.push(iso)
    if (out.length >= MAX_COUNTRIES) break
  }
  return out
}

/** Keeps only known price slugs, without duplicates, in the given order. */
export function cleanFuels(input: string[]): string[] {
  const out: string[] = []
  for (const raw of input) {
    const slug = String(raw ?? '').trim()
    if (KNOWN_FUEL.has(slug) && !out.includes(slug)) out.push(slug)
    if (out.length >= MAX_FUELS) break
  }
  return out
}

export interface WatchForAlert {
  id: number
  email: string
  countries: string[]
  fuels: string[]
  createdAt: string
  lastSentAt: string | null
}

export interface AlertStory {
  title: string
  href: string
  source: string
  publishedAt: string
  countries?: string[]
}

export interface AlertPrice {
  slug: string
  points: { date: string; value: number }[]
}

export interface AlertMove {
  slug: string
  name: string
  value: number
  unit: string
  decimals: number
  /** Change between the last two readings, in percent. */
  pct: number
  date: string
  href: string
}

export interface WatchAlert {
  stories: AlertStory[]
  moves: AlertMove[]
}

const DAY = 86_400_000

/**
 * Builds the alert for one watchlist, or null when nothing has changed.
 * Stories are limited to those published after the last alert (or the last
 * seven days for a new list). A price move is included only when its latest
 * reading is newer than the last alert.
 */
export function buildWatchAlert(w: WatchForAlert, feed: { news: AlertStory[]; prices: AlertPrice[] }, now = new Date()): WatchAlert | null {
  const sentAt = w.lastSentAt ? Date.parse(w.lastSentAt) : 0
  const since = Math.max(sentAt, now.getTime() - 7 * DAY)
  const countries = new Set(w.countries)
  const stories = countries.size
    ? feed.news
      .filter((n) => Date.parse(n.publishedAt) > since && (n.countries ?? []).some((c) => countries.has(c)))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 5)
    : []

  const moves: AlertMove[] = []
  for (const slug of w.fuels) {
    const snapshot = feed.prices.find((p) => p.slug === slug)
    const def = priceBySlug(slug)
    if (!snapshot || !def || snapshot.points.length < 2) continue
    const last = snapshot.points.at(-1)!
    const prev = snapshot.points.at(-2)!
    // The same market reading is never announced twice.
    if (sentAt && Date.parse(last.date) <= sentAt) continue
    if (!prev.value) continue
    const pct = ((last.value - prev.value) / prev.value) * 100
    if (Math.abs(pct) < MOVE_THRESHOLD_PCT) continue
    moves.push({ slug, name: def.name, value: last.value, unit: def.unit, decimals: def.decimals, pct, date: last.date, href: `/prices/${slug}` })
  }
  const alert: WatchAlert = { stories, moves: moves.slice(0, 6) }
  return alert.stories.length || alert.moves.length ? alert : null
}

/** Rate-limit guard: a watchlist receives at most one alert in 20 hours. */
export function alertDue(w: WatchForAlert, now = new Date()): boolean {
  return !w.lastSentAt || now.getTime() - Date.parse(w.lastSentAt) >= 20 * 3_600_000
}
