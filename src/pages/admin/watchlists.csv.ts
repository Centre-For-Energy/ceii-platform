import type { APIRoute } from 'astro'
import { allWatchlists } from '@/lib/watchlist'

/** One CSV field: quoted, and with a leading formula character neutralised so spreadsheets don't execute it. */
const field = (v: string) => { const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return `"${t.replace(/"/g, '""')}"` }

export const GET: APIRoute = async ({ locals }) => {
  if (!locals.user) return new Response('Unauthorised', { status: 401 })
  if (locals.user.role !== 'admin') return new Response('Forbidden', { status: 403 })
  const rows = [['email', 'status', 'countries', 'fuels', 'created', 'confirmed', 'last_sent'], ...allWatchlists().map((w) => [w.email, w.status, w.countries.join(' '), w.fuels.join(' '), w.createdAt, w.confirmedAt ?? '', w.lastSentAt ?? ''])]
  return new Response(rows.map((r) => r.map((v) => field(String(v))).join(',')).join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ceii-watchlists.csv"' } })
}
