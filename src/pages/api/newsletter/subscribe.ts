import type { APIRoute } from 'astro'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { subscribe } from '@/lib/newsletter'
import { SITE } from '@/lib/seo'
import { clientIp } from '@/lib/geoip'
import { isEmail, limited } from '@/lib/ratelimit'
import { spamScore } from '@/lib/formguard'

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
  // Per visitor, and per address so nobody can flood a stranger's inbox with confirmation emails.
  if (limited(`sub:${clientIp(request, clientAddress)}`, 8, 3_600_000) || limited(`sub-to:${email.toLowerCase()}`, 3, 86_400_000)) return reply('error', 429)

  try {
    const { sub, created } = await subscribe(email, String(form.get('source') ?? 'footer').replace(/[^\w-]/g, '').slice(0, 40) || 'footer')
    if (!created && sub.status === 'confirmed') return reply('already')
    if (!smtpConfigured()) return reply('queued')
    const link = `${SITE}/api/newsletter/confirm?token=${sub.token}`
    await sendMail({
      to: sub.email,
      subject: 'Confirm your subscription to the CEII Energy Brief',
      text: `Confirm your subscription to the CEII Energy Brief:\n${link}\n\nIf you didn’t ask for this, ignore this email.`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;color:#14211d;max-width:520px"><img src="${SITE}/brand/ceii-seal-192.png" width="56" alt="CEII"><h2>Confirm your subscription</h2><p>Click below to start receiving the CEII Energy Brief: the week’s most important energy stories and data, every Monday.</p><p><a href="${link}" style="display:inline-block;background:#f2852f;color:#012a20;font-weight:bold;padding:12px 20px;border-radius:6px;text-decoration:none">Confirm subscription</a></p><p style="color:#4a5b55;font-size:12px">If you didn’t ask for this, ignore this email.</p></div>`,
    })
    return reply('pending')
  } catch (err) {
    console.error('[newsletter] subscribe failed', err)
    return reply('error', 500)
  }
}
