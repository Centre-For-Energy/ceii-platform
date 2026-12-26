import type { APIRoute } from 'astro'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { subscribe } from '@/lib/newsletter'
import { SITE } from '@/lib/seo'
import { confirmEmail } from '@/lib/subscriber-mail'
import { clientIp } from '@/lib/geoip'
import { isEmail, limited } from '@/lib/ratelimit'
import { spamScore } from '@/lib/formguard'
import { humanVerified } from '@/lib/turnstile'

/** Someone opening the form address directly lands on the newsletter page. */
export const GET: APIRoute = ({ redirect }) => redirect('/newsletter', 302)

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const json = request.headers.get('accept')?.includes('application/json')
  const reply = (status: string, code = 200) =>
    json ? new Response(JSON.stringify({ status }), { status: code, headers: { 'Content-Type': 'application/json' } }) : redirect(`/newsletter?status=${status}`, 303)

  const form = await request.formData()
  if (String(form.get('company') ?? '')) return reply('pending') // honeypot
  const email = String(form.get('email') ?? '').trim()
  if (!isEmail(email)) return reply('invalid', 400)
  // Bots get the normal reply but nothing is stored and no confirmation email is sent.
  if (spamScore({ token: String(form.get('ft') ?? ''), email }).spam) return reply('pending')
  const ip = clientIp(request, clientAddress)
  if (!(await humanVerified(String(form.get('cf-turnstile-response') ?? ''), ip))) return reply('check', 400)
  // Per visitor, and per address so nobody can flood a stranger's inbox with confirmation emails.
  if (limited(`sub:${clientIp(request, clientAddress)}`, 8, 3_600_000) || limited(`sub-to:${email.toLowerCase()}`, 3, 86_400_000)) return reply('error', 429)

  try {
    const { sub, created } = await subscribe(email, String(form.get('source') ?? 'footer').replace(/[^\w-]/g, '').slice(0, 40) || 'footer')
    if (!created && sub.status === 'confirmed') return reply('already')
    if (!smtpConfigured()) return reply('queued')
    const link = `${SITE}/api/newsletter/confirm?token=${sub.token}`
    const mail = confirmEmail(sub.email, link)
    await sendMail({ to: sub.email, subject: mail.subject, html: mail.html, text: mail.text })
    return reply('pending')
  } catch (err) {
    console.error('[newsletter] subscribe failed', err)
    return reply('error', 500)
  }
}
