import { buildBrief } from './brief'
import { sendMail, smtpConfigured } from './mail'
import { confirmedSubscribers, markSent } from './newsletter'
import { briefIssueSent, markBriefSent, staff } from './staff'
import { SITE } from './seo'

/**
 * Sends the Energy Brief (Wednesdays and Sundays) to confirmed subscribers not
 * mailed in the last two days, and to every staff mailbox that has not had
 * this edition. `only` sends to the listed addresses alone, for a test.
 */
export async function sendBrief(prebuilt?: Awaited<ReturnType<typeof buildBrief>>, only?: string[]) {
  if (!smtpConfigured()) return { sent: 0, failed: 0, due: 0, reason: 'SMTP not configured' }
  const brief = prebuilt ?? (await buildBrief())
  if (brief.count === 0) return { sent: 0, failed: 0, due: 0, reason: 'No stories since the last edition' }
  const pause = () => new Promise((r) => setTimeout(r, 400))
  const sent: string[] = [], failed: string[] = []

  if (only?.length) {
    for (const to of only) {
      try { await sendMail({ sender: 'newsletter', to, subject: brief.subject, html: brief.html(`${SITE}/newsletter`, 'staff', to), text: brief.text(`${SITE}/newsletter`, 'staff') }); sent.push(to) } catch { failed.push(to) }
      await pause()
    }
    return { sent: sent.length, failed: failed.length, due: only.length, to: sent }
  }

  const team = staff().filter((p) => briefIssueSent(p.mailbox) !== brief.issue)
  for (const p of team) {
    try {
      await sendMail({ sender: 'newsletter', to: p.email, subject: brief.subject, html: brief.html(`${SITE}/newsletter`, 'staff', p.email), text: brief.text(`${SITE}/newsletter`, 'staff') })
      markBriefSent(p.mailbox, brief.issue)
      sent.push(p.email)
    } catch { failed.push(p.email) }
    await pause()
  }

  const staffEmails = new Set(staff().map((p) => p.email))
  const cutoff = Date.now() - 2 * 86_400_000
  const due = (await confirmedSubscribers()).filter((s) => !staffEmails.has(s.email) && (!s.lastSentAt || Date.parse(s.lastSentAt) < cutoff))
  const subs: string[] = []
  for (const s of due) {
    const unsub = `${SITE}/api/newsletter/unsubscribe?token=${s.token}`
    try {
      await sendMail({ sender: 'newsletter', to: s.email, subject: brief.subject, html: brief.html(unsub, 'subscriber', s.email), text: brief.text(unsub), headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
      subs.push(s.email)
    } catch { failed.push(s.email) }
    await pause()
  }
  await markSent(subs)
  return { sent: sent.length + subs.length, staff: sent.length, subscribers: subs.length, failed: failed.length, due: team.length + due.length, issue: brief.issue }
}
