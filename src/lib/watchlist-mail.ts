/**
 * Emails for watchlists: the double opt-in confirmation and the alert itself.
 * Kept in the same table-based style as the Energy Brief (see email-kit).
 */
import { SITE } from './seo'
import { C, SANS, SERIF, button, esc, footer, nf, shell } from './email-kit'
import { masthead } from './subscriber-mail'
import type { WatchAlert } from './watchlist-core'

const LABEL = (t: string, color: string = C.ember) =>
  `<div style="font-family:${SANS};font-size:12px;font-weight:bold;color:${color};letter-spacing:.02em">${esc(t)}</div>`

export function watchlistConfirmEmail(email: string, link: string, watched: { countries: string[]; fuels: string[] }) {
  const subject = 'Confirm your CEII watchlist'
  const list = [...watched.countries.map((c) => `${c} country profile`), ...watched.fuels.map((f) => f)]
  const items = [...watched.countries, ...watched.fuels].map((x) => `<li style="margin:0 0 4px">${esc(x)}</li>`).join('')
  const body = `${masthead('Watchlist')}
<tr><td class="px" style="padding:48px 40px 0">
  <div class="h1" style="font-family:${SERIF};font-size:40px;line-height:1.1;font-weight:bold;color:${C.field};letter-spacing:-0.5px">One click and we’ll keep watch.</div>
  <div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${C.muted};margin-top:14px">Confirm that you want email alerts for the countries and fuels below. We write only when there is a new story about a country you follow, or a watched price moves 2% or more in a day. At most one email a day.</div>
</td></tr>
<tr><td class="px" style="padding:28px 40px 12px">${button(link, 'Confirm my watchlist')}</td></tr>
<tr><td class="px" style="padding:8px 40px 44px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">If the button doesn’t work, paste this link into your browser:<br><a href="${link}" style="color:${C.ember};word-break:break-all">${esc(link)}</a></td></tr>
${footer({ audience: 'pending', recipient: email })}`
  return {
    subject,
    html: shell({ title: subject, preheader: 'Confirm your watchlist and we will email you when your countries or fuels change.', body }),
    text: `Confirm your CEII watchlist:\n${link}\n\nYou chose: ${items || 'your countries and fuels'}. If you didn’t ask for this, ignore this email and nothing more will be sent.`,
  }
}

export function watchlistAlertEmail(email: string, unsubscribeUrl: string, alert: WatchAlert, names: { countries: string[]; fuels: string[] }) {
  const n = alert.moves.length + alert.stories.length
  const subject = alert.moves.length
    ? `${alert.moves[0]!.name} ${alert.moves[0]!.pct >= 0 ? 'up' : 'down'} ${nf(Math.abs(alert.moves[0]!.pct), 1)}%${alert.stories.length ? ` and ${alert.stories.length} new stor${alert.stories.length === 1 ? 'y' : 'ies'}` : ''}`
    : `${alert.stories.length} new stor${alert.stories.length === 1 ? 'y' : 'ies'} for your watchlist`
  const moveRows = alert.moves.map((m) => `<tr>
  <td class="px" style="padding:8px 0;border-top:1px solid ${C.rule}"><a href="${SITE}${m.href}" style="font-family:${SANS};font-size:15px;font-weight:bold;color:${C.field};text-decoration:none">${esc(m.name)}</a>
  <div style="font-family:${SANS};font-size:12px;color:${C.muted}">${esc(m.unit)}, ${esc(m.date)}</div></td>
  <td align="right" style="padding:8px 0;border-top:1px solid ${C.rule};font-family:${SANS};font-size:17px;font-weight:bold;color:${C.field};white-space:nowrap">${nf(m.value, m.decimals)}</td>
  <td align="right" style="padding:8px 0 8px 14px;border-top:1px solid ${C.rule};font-family:${SANS};font-size:13px;font-weight:bold;white-space:nowrap;color:${m.pct >= 0 ? C.up : C.down}">${m.pct >= 0 ? '▲' : '▼'} ${nf(Math.abs(m.pct), 1)}%</td></tr>`).join('')
  const storyRows = alert.stories.map((s) => `<tr><td class="px" style="padding:12px 0;border-top:1px solid ${C.rule}">
  <div style="font-family:${SANS};font-size:11px;font-weight:bold;color:${C.muted}">${esc(s.source)}</div>
  <a href="${SITE}${s.href}" style="display:block;font-family:${SERIF};font-size:18px;line-height:1.3;font-weight:bold;color:${C.ink};text-decoration:none;margin-top:4px">${esc(s.title)}</a>
</td></tr>`).join('')
  const body = `${masthead('Watchlist')}
<tr><td class="px" style="padding:40px 40px 0">
  ${LABEL('Your watchlist')}
  <div class="h1" style="font-family:${SERIF};font-size:36px;line-height:1.12;font-weight:bold;color:${C.field};letter-spacing:-0.5px;margin-top:8px">What moved for you.</div>
  <div style="font-family:${SANS};font-size:14px;line-height:1.6;color:${C.muted};margin-top:10px">Following: ${esc([...names.countries, ...names.fuels].join(', ') || 'your chosen countries and fuels')}.</div>
</td></tr>
${alert.moves.length ? `<tr><td class="px" style="padding:32px 40px 0">${LABEL('Price moves of 2% or more')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px">${moveRows}</table>
  <div style="font-family:${SANS};font-size:11px;color:${C.muted};padding-top:8px">Change between the last two published readings. Sources are named on each price page.</div>
</td></tr>` : ''}
${alert.stories.length ? `<tr><td class="px" style="padding:32px 40px 0">${LABEL('New stories about your countries')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px">${storyRows}</table>
</td></tr>` : ''}
<tr><td class="px" style="padding:32px 40px 44px">
  <div style="font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">You receive this because you chose these countries and fuels at ${esc(SITE.replace(/^https?:\/\//, ''))}. Change or leave your list at any time; the unsubscribe link removes your address.</div>
</td></tr>
${footer({ audience: 'watchlist', recipient: email, unsubscribeUrl })}`
  const text = [
    'CEII WATCHLIST',
    ...(alert.moves.length ? ['PRICE MOVES OF 2% OR MORE', ...alert.moves.map((m) => `${m.name}: ${nf(m.value, m.decimals)} ${m.unit} (${m.pct >= 0 ? '+' : '-'}${nf(Math.abs(m.pct), 1)}% between the last two readings)\n${SITE}${m.href}`), ''] : []),
    ...(alert.stories.length ? ['NEW STORIES', ...alert.stories.map((s) => `- ${s.title} (${s.source})\n  ${SITE}${s.href}`), ''] : []),
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n')
  return {
    subject,
    html: shell({ title: subject, preheader: `${n} update${n === 1 ? '' : 's'} for the countries and fuels you follow.`, body }),
    text,
  }
}
