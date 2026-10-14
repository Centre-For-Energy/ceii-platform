import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { buildBrief } from '@/lib/brief'
import { smtpConfigured } from '@/lib/mail'
import { stats } from '@/lib/newsletter'
import { sendBrief } from '@/lib/brief-send'
import { SITE } from '@/lib/seo'

/**
 * Sends the Energy Brief to staff and confirmed subscribers (cron, Wednesdays
 * and Sundays). POST with `Authorization: Bearer REFRESH_TOKEN`. `?dry=1`
 * returns the rendered email without sending; `?to=a@x,b@y` sends a test copy
 * to those addresses only.
 */
const authorised = operatorAuthorised

export const POST: APIRoute = async ({ request, url }) => {
  if (!authorised(request)) return new Response('Unauthorised', { status: 401 })
  const brief = await buildBrief()
  if (url.searchParams.get('dry')) return new Response(brief.html(`${SITE}/newsletter`, url.searchParams.get('dry') === 'staff' ? 'staff' : 'subscriber'), { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  if (!smtpConfigured()) return Response.json({ sent: 0, reason: 'SMTP not configured', ...(await stats()) }, { status: 503 })
  const to = url.searchParams.get('to')?.split(',').map((s) => s.trim()).filter((s) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s))
  return Response.json(await sendBrief(brief, to?.length ? to : undefined))
}
