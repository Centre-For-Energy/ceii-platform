import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { buildBrief } from '@/lib/brief'
import { smtpConfigured } from '@/lib/mail'
import { stats } from '@/lib/newsletter'
import { sendBrief } from '@/lib/brief-send'
import { SITE } from '@/lib/seo'

/**
 * Sends the weekly Energy Brief to confirmed subscribers (cron, Mondays).
 * POST with `Authorization: Bearer REFRESH_TOKEN`. `?dry=1` returns the
 * rendered email without sending. Skips anyone sent to in the last 5 days.
 */
const authorised = operatorAuthorised

export const POST: APIRoute = async ({ request, url }) => {
  if (!authorised(request)) return new Response('Unauthorised', { status: 401 })
  const brief = await buildBrief()
  if (url.searchParams.get('dry')) return new Response(brief.html(`${SITE}/newsletter`), { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  if (!smtpConfigured()) return Response.json({ sent: 0, reason: 'SMTP not configured', ...(await stats()) }, { status: 503 })
  return Response.json(await sendBrief(brief))
}
