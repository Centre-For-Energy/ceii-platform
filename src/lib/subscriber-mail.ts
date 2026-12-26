/**
 * Emails for newsletter subscribers (people outside the Centre): the
 * double opt-in confirmation, and the welcome once they have confirmed.
 * Staff never get these; they have the staff guide (./welcome).
 */
import { SITE } from './seo'
import { C, SANS, SERIF, button, darkBg, esc, footer, keep, seal, shell } from './email-kit'

export const masthead = (tag: string) => `<tr><td style="background:${C.orange};height:5px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="${darkBg(C.field)};padding:26px 40px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle" width="52">${seal(44)}</td>
    <td valign="middle" style="padding-left:12px;font-family:${SANS};font-size:12px;line-height:1.4;color:${C.pale}">${keep('Centre for Energy<br>Investment and Innovation')}</td>
    <td valign="middle" align="right" style="font-family:${SERIF};font-size:16px;font-weight:bold;color:#ffffff">${keep(esc(tag))}</td>
  </tr></table>
</td></tr>`

export function confirmEmail(email: string, link: string) {
  const subject = 'Confirm your subscription to the CEII Energy Brief'
  const body = `${masthead('The Energy Brief')}
<tr><td class="px" style="padding:48px 40px 0">
  <div class="h1" style="font-family:${SERIF};font-size:40px;line-height:1.1;font-weight:bold;color:${C.field};letter-spacing:-0.5px">One click and you’re in.</div>
  <div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${C.muted};margin-top:14px">Confirm that you want the CEII Energy Brief: the energy news, prices and data that matter, every Wednesday and Sunday.</div>
</td></tr>
<tr><td class="px" style="padding:28px 40px 12px">${button(link, 'Confirm my subscription')}</td></tr>
<tr><td class="px" style="padding:8px 40px 44px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">If the button doesn’t work, paste this link into your browser:<br><a href="${link}" style="color:${C.ember};word-break:break-all">${esc(link)}</a></td></tr>
${footer({ audience: 'pending', recipient: email })}`
  return {
    subject,
    html: shell({ title: subject, preheader: 'Confirm your subscription and the first edition arrives on Wednesday or Sunday.', body }),
    text: `Confirm your subscription to the CEII Energy Brief:\n${link}\n\nThe Brief arrives every Wednesday and Sunday. If you didn’t ask for this, ignore this email.`,
  }
}

export function subscriberWelcome(email: string, unsubscribeUrl: string) {
  const subject = 'You’re subscribed to the CEII Energy Brief'
  const what = [
    { t: 'Twice a week', d: 'A new edition every Wednesday and Sunday morning, Abuja time.' },
    { t: 'Prices with context', d: 'Brent, WTI, gas and the naira, with their trend, and a chart of the edition.' },
    { t: 'Nigeria and Africa first', d: 'The stories that matter here, then the rest of the world, each credited to its publisher.' },
  ]
  const links = [{ t: 'Energy Terminal', h: '/terminal' }, { t: 'Newsroom', h: '/news' }, { t: 'Country profiles', h: '/countries' }, { t: 'Energy prices', h: '/prices' }]
  const body = `${masthead('The Energy Brief')}
<tr><td class="px" style="${darkBg(C.field)};padding:20px 40px 48px">
  ${keep(`<div class="h1" style="font-family:${SERIF};font-size:46px;line-height:1.05;font-weight:bold;color:#ffffff;letter-spacing:-1px">You’re in.</div>
  <div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${C.pale};margin-top:14px">Thank you for subscribing to the CEII Energy Brief from the Centre for Energy Investment and Innovation in Abuja. Here is what to expect.</div>`)}
</td></tr>
${what.map((w, i) => `<tr><td class="px" style="padding:${i ? 14 : 40}px 40px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="6" style="background:${i === 0 ? C.orange : C.leaf};border-radius:3px;font-size:0;line-height:0">&nbsp;</td>
<td style="padding:2px 0 2px 16px"><div style="font-family:${SERIF};font-size:20px;font-weight:bold;color:${C.field}">${esc(w.t)}</div>
<div style="font-family:${SANS};font-size:14px;line-height:1.6;color:${C.muted};margin-top:3px">${esc(w.d)}</div></td></tr></table></td></tr>`).join('')}
<tr><td class="px" style="padding:40px 40px 0"><div style="font-family:${SANS};font-size:12px;font-weight:bold;color:${C.ember}">Until the next edition</div>
<div style="font-family:${SERIF};font-size:26px;line-height:1.2;font-weight:bold;color:${C.field};margin-top:6px">Explore the Centre’s live data</div></td></tr>
<tr><td class="px" style="padding:18px 40px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${[0, 2].map((r) => `<tr>${links.slice(r, r + 2).map((l, i) => `<td width="50%" style="padding:0 ${i ? 0 : 5}px 10px ${i ? 5 : 0}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.mist};border-radius:12px"><tr><td style="padding:16px"><a href="${SITE}${l.h}" style="font-family:${SANS};font-size:14px;font-weight:bold;color:${C.field};text-decoration:none">${esc(l.t)} <span style="color:${C.orange}">›</span></a></td></tr></table></td>`).join('')}</tr>`).join('')}
</table></td></tr>
<tr><td class="px" style="padding:24px 40px 48px">${button(`${SITE}/terminal`, 'Open the Energy Terminal')}</td></tr>
${footer({ audience: 'subscriber', recipient: email, unsubscribeUrl })}`
  return {
    subject,
    html: shell({ title: subject, preheader: 'The Energy Brief arrives every Wednesday and Sunday. Here is what to expect.', body }),
    text: [`You're subscribed to the CEII Energy Brief.`, '', ...what.map((w) => `${w.t}: ${w.d}`), '', `Energy Terminal: ${SITE}/terminal`, `Unsubscribe: ${unsubscribeUrl}`].join('\n'),
  }
}
