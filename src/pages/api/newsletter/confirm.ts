import type { APIRoute } from 'astro'
import { confirm } from '@/lib/newsletter'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { subscriberWelcome } from '@/lib/subscriber-mail'
import { SITE } from '@/lib/seo'

/** Confirms a subscription and, the first time only, sends the subscriber welcome. */
export const GET: APIRoute = async ({ url, redirect }) => {
  const r = await confirm(url.searchParams.get('token') ?? '')
  if (r?.fresh && smtpConfigured()) {
    const unsub = `${SITE}/api/newsletter/unsubscribe?token=${r.sub.token}`
    const w = subscriberWelcome(r.sub.email, unsub)
    await sendMail({ sender: 'newsletter', to: r.sub.email, subject: w.subject, html: w.html, text: w.text, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
      .catch((err) => console.error('[newsletter] welcome failed', err))
  }
  return redirect(`/newsletter?status=${r ? 'confirmed' : 'invalid-link'}`, 303)
}
