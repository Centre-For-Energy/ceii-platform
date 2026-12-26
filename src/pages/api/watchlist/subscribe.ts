import type { APIRoute } from 'astro'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { saveWatchlist } from '@/lib/watchlist'
import { SITE } from '@/lib/seo'
import { watchlistConfirmEmail } from '@/lib/watchlist-mail'
import { clientIp } from '@/lib/geoip'
import { isEmail, limited } from '@/lib/ratelimit'
import { spamScore } from '@/lib/formguard'
import { humanVerified } from '@/lib/turnstile'

/** Someone opening the form address directly lands on the watchlist page. */
export const GET: APIRoute = ({ redirect }) => redirect('/watchlist', 302)

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const json = request.headers.get('accept')?.includes('application/json')
  const reply = (status: string, code = 200) =>
    json ? new Response(JSON.stringify({ status }), { status: code, headers: { 'Content-Type': 'application/json' } }) : redirect(`/watchlist?status=${status}`, 303)

  const form = await request.formData()
  if (String(form.get('company') ?? '')) return reply('pending') // honeypot
  const email = String(form.get('email') ?? '').trim()
  if (!isEmail(email)) return reply('invalid', 400)
  const countries = form.getAll('country').map(String)
  const fuels = form.getAll('fuel').map(String)
  // Bots get the normal reply but nothing is stored and no email is sent.
  if (spamScore({ token: String(form.get('ft') ?? ''), email }).spam) return reply('pending')
  const ip = clientIp(request, clientAddress)
  if (!(await humanVerified(String(form.get('cf-turnstile-response') ?? ''), ip))) return reply('check', 400)
  // Per visitor, and per address so nobody can flood a stranger's inbox with confirmation emails.
  if (limited(`wl:${ip}`, 8, 3_600_000) || limited(`wl-to:${email.toLowerCase()}`, 3, 86_400_000)) return reply('limited', 429)

  try {
    const saved = await saveWatchlist(email, countries, fuels)
    if (saved.state === 'empty') return reply('empty', 400)
    if (saved.state === 'already') return reply('already')
    if (!smtpConfigured()) return reply('queued')
    const link = `${SITE}/api/watchlist/confirm?token=${saved.record.token}`
    const mail = watchlistConfirmEmail(saved.record.email, link, { countries: saved.record.countries, fuels: saved.record.fuels })
    await sendMail({ to: saved.record.email, subject: mail.subject, html: mail.html, text: mail.text })
    return reply('pending')
  } catch (err) {
    console.error('[watchlist] subscribe failed', err)
    return reply('error', 500)
  }
}
