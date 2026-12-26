import type { APIRoute } from 'astro'
import { env } from '@/lib/env'
import { sendMail, smtpConfigured } from '@/lib/mail'
import { saveMessage } from '@/lib/cms/content'
import { clientIp } from '@/lib/geoip'
import { isEmail, limited } from '@/lib/ratelimit'
import { spamScore } from '@/lib/formguard'
import { humanVerified } from '@/lib/turnstile'

/** Data protection requests (access, correction, deletion…). Logged to the admin inbox and emailed to the Centre. */
const KINDS: Record<string, string> = { access: 'Access', correction: 'Correction', deletion: 'Deletion', objection: 'Objection or restriction', withdraw: 'Withdraw consent', other: 'Other' }

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const f = await request.formData()
  const field = (k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max)
  if (field('website', 200)) return redirect('/legal/privacy?request=sent#request', 303)
  const name = field('name', 120), email = field('email', 200), kind = KINDS[field('kind', 20)] ?? 'Other'
  const country = field('country', 80), details = field('details', 3000)
  if (!name || !isEmail(email)) return redirect('/legal/privacy?request=invalid#request', 303)
  const ip = clientIp(request, clientAddress)
  if (limited(`privacy:${ip}`, 5, 3_600_000)) return redirect('/legal/privacy?request=limited#request', 303)
  if (!(await humanVerified(field('cf-turnstile-response', 2048), ip))) return redirect('/legal/privacy?request=check#request', 303)

  const body = `Privacy request: ${kind}\nCountry: ${country || 'not given'}\nReceived: ${new Date().toISOString()}\nReply due within one month.\n\n${details || '(no details)'}`
  const verdict = spamScore({ token: field('ft', 200), name, email, body: details })
  saveMessage({ name, email, topic: `Privacy request: ${kind}`, body: verdict.spam ? `${body}\n\n[Flagged as spam: ${verdict.reasons.join('; ')}]` : body, spam: verdict.spam })
  if (smtpConfigured() && !verdict.spam) {
    await sendMail({ to: env('CONTACT_TO') ?? 'info@centreforenergy.org', replyTo: email, subject: `[Privacy request] ${kind} from ${name}`, text: `${body}\n\nFrom: ${name} <${email}>`, html: `<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${(body + `\n\nFrom: ${name} <${email}>`).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>` }).catch(() => {})
  }
  return redirect('/legal/privacy?request=sent#request', 303)
}
