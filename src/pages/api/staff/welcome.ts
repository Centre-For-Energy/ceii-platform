import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { markWelcomed, staff, welcomedAt } from '@/lib/staff'
import { buildWelcome } from '@/lib/welcome'

/**
 * Staff welcome guide (cron, every 10 minutes). POST with
 * `Authorization: Bearer REFRESH_TOKEN`. Sends the guide once to each staff
 * mailbox that has been signed in to and has not had it yet.
 *   ?dry=1             list every mailbox and its state, send nothing
 *   ?preview=faisal    return that person's guide as HTML
 *   ?to=goni,chairman  send to these mailboxes now (even if already welcomed)
 */
export const POST: APIRoute = async ({ request, url }) => {
  if (!operatorAuthorised(request)) return new Response('Unauthorised', { status: 401 })
  const people = staff()
  const preview = url.searchParams.get('preview')
  if (preview) {
    const p = people.find((x) => x.mailbox === preview)
    return p ? new Response(buildWelcome(p).html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : new Response('No such mailbox', { status: 404 })
  }
  if (url.searchParams.get('dry')) return Response.json(people.map((p) => ({ ...p, welcomedAt: welcomedAt(p.mailbox) })))
  if (!smtpConfigured()) return Response.json({ sent: [], reason: 'SMTP not configured' }, { status: 503 })

  const only = url.searchParams.get('to')?.split(',').map((s) => s.trim()).filter(Boolean)
  const due = only ? people.filter((p) => only.includes(p.mailbox)) : people.filter((p) => p.activated && !welcomedAt(p.mailbox))
  const sent: string[] = [], failed: string[] = []
  for (const p of due) {
    const w = buildWelcome(p)
    try {
      await sendMail({ to: p.email, subject: w.subject, html: w.html, text: w.text })
      markWelcomed(p.mailbox)
      sent.push(p.email)
    } catch { failed.push(p.email) }
  }
  return Response.json({ sent, failed, checked: people.length })
}
