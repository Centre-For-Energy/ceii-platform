import type { APIRoute } from 'astro'
import { env } from '@/lib/env'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { saveMessage } from '@/lib/cms/content'
import { clientIp } from '@/lib/geoip'
import { isEmail, limited } from '@/lib/ratelimit'
import { spamScore } from '@/lib/formguard'
import { humanVerified } from '@/lib/turnstile'

/**
 * Contact form handler. Works with or without JavaScript: a plain form POST
 * gets a redirect back to /contact with a status; fetch() gets JSON.
 * Spam controls: honeypot field, minimum fill time, per-IP rate limit.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const wantsJson = request.headers.get('accept')?.includes('application/json')
  const reply = (status: 'sent' | 'invalid' | 'error' | 'limited' | 'unavailable' | 'check', code = 200) =>
    wantsJson
      ? new Response(JSON.stringify({ status }), { status: code, headers: { 'Content-Type': 'application/json' } })
      : redirect(`/contact?status=${status}#form`, 303)

  const form = await request.formData()
  const field = (k: string, max: number) => String(form.get(k) ?? '').trim().slice(0, max)
  const name = field('name', 120)
  const email = field('email', 200)
  const org = field('organisation', 200)
  const topic = field('topic', 120)
  const message = field('message', 5000)
  const started = Number(form.get('t') ?? 0)

  // Bots fill the hidden field or submit faster than a person can type.
  if (field('website', 200) || (started && Date.now() - started < 3000)) return reply('sent')
  if (!name || !isEmail(email) || message.length < 10) return reply('invalid', 400)
  const ip = clientIp(request, clientAddress)
  if (limited(`contact:${ip}`, 5, 3_600_000)) return reply('limited', 429)
  if (!(await humanVerified(field('cf-turnstile-response', 2048), ip))) return reply('check', 400)

  const verdict = spamScore({ token: field('ft', 200), name, email, organisation: org, body: message })
  if (verdict.spam) {
    // Kept (marked as spam) so a real person caught by mistake is never lost; never emailed.
    try { saveMessage({ name, email, organisation: org, topic, body: `${message}\n\n[Flagged as spam: ${verdict.reasons.join('; ')}]`, spam: true }) } catch { /* ignore */ }
    return reply('sent')
  }
  try {
    // Every message lands in the admin inbox; email is a notification on top.
    saveMessage({ name, email, organisation: org, topic, body: message })
  } catch (err) {
    console.error('[contact] store failed', err)
    return reply('error', 500)
  }
  if (!smtpConfigured()) return reply('sent')
  try {
    await sendMail({
      to: env('CONTACT_TO') ?? 'info@centreforenergy.org',
      replyTo: `"${name.replace(/"/g, '')}" <${email}>`,
      subject: `[Website] ${topic || 'General enquiry'} — ${name}`,
      text: `Name: ${name}\nEmail: ${email}\nOrganisation: ${org || '—'}\nTopic: ${topic || '—'}\n\n${message}\n`,
      html: `<p><b>Name:</b> ${esc(name)}<br><b>Email:</b> ${esc(email)}<br><b>Organisation:</b> ${esc(org || '—')}<br><b>Topic:</b> ${esc(topic || '—')}</p><p>${esc(message).replace(/\n/g, '<br>')}</p>`,
    })
    return reply('sent')
  } catch (err) {
    console.error('[contact] notification email failed (message is stored)', err)
    return reply('sent')
  }
}
