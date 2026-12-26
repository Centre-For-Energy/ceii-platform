import type { APIRoute } from 'astro'
import { allSubscribers } from '@/lib/newsletter'
/** One CSV field: quoted, and with a leading formula character neutralised so spreadsheets don't execute it. */
const field = (v: string) => { const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return `"${t.replace(/"/g, '""')}"` }
export const GET: APIRoute = async ({ locals }) => {
  if (!locals.user) return new Response('Unauthorised', { status: 401 })
  if (locals.user.role !== 'admin') return new Response('Forbidden', { status: 403 })
  const rows = [['email', 'status', 'subscribed', 'confirmed', 'last_sent', 'source'], ...(await allSubscribers()).map((s) => [s.email, s.status, s.createdAt, s.confirmedAt ?? '', s.lastSentAt ?? '', s.source])]
  return new Response(rows.map((r) => r.map((v) => field(String(v))).join(',')).join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ceii-subscribers.csv"' } })
}
