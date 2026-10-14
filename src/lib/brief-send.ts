import { buildBrief } from './brief'
import { sendMail, smtpConfigured } from './mail'
import { confirmedSubscribers, markSent } from './newsletter'
import { SITE } from './seo'

/** Sends the Energy Brief to confirmed subscribers not mailed in the last 5 days. */
export async function sendBrief(prebuilt?: Awaited<ReturnType<typeof buildBrief>>) {
  if (!smtpConfigured()) return { sent: 0, failed: 0, due: 0, reason: 'SMTP not configured' }
  const brief = prebuilt ?? (await buildBrief())
  if (brief.count === 0) return { sent: 0, failed: 0, due: 0, reason: 'No stories this week' }
  const cutoff = Date.now() - 5 * 86_400_000
  const due = (await confirmedSubscribers()).filter((s) => !s.lastSentAt || Date.parse(s.lastSentAt) < cutoff)
  const sent: string[] = [], failed: string[] = []
  for (const s of due) {
    const unsub = `${SITE}/api/newsletter/unsubscribe?token=${s.token}`
    try {
      await sendMail({ sender: 'newsletter', to: s.email, subject: brief.subject, html: brief.html(unsub), text: brief.text(unsub), headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
      sent.push(s.email)
    } catch { failed.push(s.email) }
    await new Promise((r) => setTimeout(r, 400))
  }
  await markSent(sent)
  return { sent: sent.length, failed: failed.length, due: due.length }
}
