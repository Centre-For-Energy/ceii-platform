/**
 * Sends watchlist alerts to confirmed watchers. Run by the daily cron job
 * (POST /api/watchlist/send with the REFRESH_TOKEN). At most one email per
 * watchlist per 20 hours, and only when there is a new story or a price move.
 */
import { getCrude, getFred, getNews } from './data'
import { newsSlug } from './data/newsroom'
import { PRICES } from './markets'
import { countryByIso } from './countries'
import { sendMail, smtpConfigured } from './mail'
import { SITE } from './seo'
import { alertDue, buildWatchAlert, type AlertPrice, type AlertStory } from './watchlist-core'
import { confirmedWatchlists, markWatchlistSent } from './watchlist'
import { watchlistAlertEmail } from './watchlist-mail'

const pause = () => new Promise((r) => setTimeout(r, 400))

export async function sendWatchAlerts(now = new Date(), only?: string[]) {
  if (!smtpConfigured()) return { sent: 0, failed: 0, due: 0, reason: 'SMTP not configured' }
  const [news, crude, fred] = await Promise.all([getNews(), getCrude(), getFred()])
  const stories: AlertStory[] = (news.data?.items ?? []).map((i) => ({
    title: i.title, href: `/news/${newsSlug(i)}`, source: i.source, publishedAt: i.publishedAt, countries: i.countries,
  }))
  const prices: AlertPrice[] = PRICES.map((p) => ({
    slug: p.slug,
    points: (p.source === 'eia' ? crude.data?.series.find((s) => s.id === p.id)?.points : fred.data?.find((c) => c.id === p.id)?.points) ?? [],
  }))
  const feed = { news: stories, prices }
  const all = await confirmedWatchlists()
  const list = only?.length ? all.filter((w) => only.includes(w.email)) : all

  const sent: string[] = [], failed: string[] = []
  let due = 0
  for (const w of list) {
    if (!alertDue(w, now)) continue
    const alert = buildWatchAlert(w, feed, now)
    if (!alert) continue
    due++
    const unsub = `${SITE}/api/watchlist/unsubscribe?token=${w.token}`
    const names = {
      countries: w.countries.map((c) => countryByIso(c)?.common ?? c),
      fuels: alert.moves.map((m) => m.name),
    }
    const mail = watchlistAlertEmail(w.email, unsub, alert, names)
    try {
      await sendMail({
        sender: 'newsletter', to: w.email, subject: mail.subject, html: mail.html, text: mail.text,
        headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      })
      markWatchlistSent(w.id, now.toISOString())
      sent.push(w.email)
    } catch (err) {
      console.error('[watchlist] alert failed', err)
      failed.push(w.email)
    }
    await pause()
  }
  return { sent: sent.length, failed: failed.length, due, checked: list.length }
}
