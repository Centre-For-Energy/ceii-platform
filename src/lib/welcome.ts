/**
 * The staff welcome guide: sent once from no-reply@ when a new mailbox is
 * first signed in to (see ./staff). Everything in it is practical: the
 * mailbox settings, the signature, the security rules and who to ask.
 */
import { ORG } from './site'
import { SITE } from './seo'
import { C, SANS, SERIF, button, esc, seal, shell } from './email-kit'
import type { StaffMember } from './staff'

const MAIL_HOST = 'server313.web-hosting.com'
const SUPPORT = `goni@${ORG.domain}`

export function buildWelcome(p: Pick<StaffMember, 'email' | 'first'> & { founder?: boolean }) {
  const headline = p.founder ? `Your CEII mailbox is ready, ${p.first}.` : `Welcome to the Centre, ${p.first}.`
  const subject = p.founder ? `Your CEII mailbox is ready, ${p.first}` : `Welcome to the Centre, ${p.first}: your CEII mailbox is ready`
  const preheader = 'Your guide to your CEII mailbox: phone set-up, your signature, security and the Centre at a glance.'
  const label = (t: string, color: string = C.ember) => `<div style="font-family:${SANS};font-size:12px;font-weight:bold;color:${color}">${esc(t)}</div>`
  const h2 = (kicker: string, title: string, dark = false) => `${label(kicker, dark ? C.orange : C.ember)}<div style="font-family:${SERIF};font-size:28px;line-height:1.15;font-weight:bold;color:${dark ? '#ffffff' : C.field};margin:6px 0 0">${esc(title)}</div>`

  const steps = [
    { t: 'Put your mail on your phone', d: 'Add the account in your phone’s Mail app, Gmail or Outlook using the settings below. Choose IMAP, so your phone and computer stay in step.' },
    { t: 'Get your CEII signature', d: `Email <a href="mailto:${SUPPORT}?subject=Email%20signature" style="color:${C.ember};font-weight:bold">${SUPPORT}</a> with your full name and job title. You will receive your designed CEII signature, ready to paste.` },
    { t: 'Change your starting password', d: `Sign in at <a href="https://webmail.${ORG.domain}" style="color:${C.ember};font-weight:bold">webmail.${ORG.domain}</a>, open <b>Password &amp; Security</b> and choose a long password that you use nowhere else.` },
    { t: 'Get to know the Centre', d: `Read <a href="${SITE}/about" style="color:${C.ember};font-weight:bold">About the Centre</a> and <a href="${SITE}/about/governance" style="color:${C.ember};font-weight:bold">how it is governed</a>, then open the Energy Terminal.` },
  ]
  const settings = [
    ['Incoming (IMAP)', `${MAIL_HOST}`, 'Port 993, SSL/TLS'],
    ['Outgoing (SMTP)', `${MAIL_HOST}`, 'Port 465, SSL/TLS'],
    ['Username', p.email, 'Your full address'],
    ['Password', 'Your mailbox password', 'Never share it'],
    ['Webmail', `webmail.${ORG.domain}`, 'Any browser'],
  ]
  const rules = [
    { t: 'Real CEII mail ends in @centreforenergy.org', d: 'Check the address, not just the name, before acting on a request for payment, documents or logins.' },
    { t: 'Nobody will ask for your password', d: 'Not the Centre, not IT, not the hosting company. Any message that does is a scam.' },
    { t: 'Unsure? Don’t click. Ask.', d: `Forward anything suspicious to ${SUPPORT} and delete it.` },
  ]
  const links = [
    { t: 'About and leadership', h: '/about' }, { t: 'Governance', h: '/about/governance' },
    { t: 'Energy Terminal', h: '/terminal' }, { t: 'Newsroom', h: '/news' },
  ]
  const contacts = [
    { t: 'Email, website and IT', a: SUPPORT },
    { t: 'Office of the Chairman', a: `chairman@${ORG.domain}` },
    { t: 'General enquiries', a: ORG.email },
  ]

  const body = `
<tr><td style="background:${C.orange};height:5px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="background:${C.field};padding:30px 44px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle" width="56">${seal(48)}</td>
    <td valign="middle" style="padding-left:12px;font-family:${SANS};font-size:12px;line-height:1.4;color:${C.pale}">Centre for Energy<br>Investment and Innovation</td>
    <td valign="middle" align="right" class="hide-sm" style="font-family:${SANS};font-size:12px;color:${C.pale}">Staff guide</td>
  </tr></table>
</td></tr>
<tr><td class="px" style="background:${C.field};padding:52px 44px 0">
  <div class="h1" style="font-family:${SERIF};font-size:50px;line-height:1.05;font-weight:bold;color:#ffffff;letter-spacing:-1px">${esc(headline)}</div>
  <div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${C.pale};margin-top:16px;max-width:470px">You have signed in to your CEII mailbox for the first time. This guide covers what you need in your first hour: your mail on every device, your signature, keeping the account safe, and the Centre at a glance.</div>
</td></tr>
<tr><td class="px" style="background:${C.field};padding:36px 44px 48px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.deep};border-radius:16px;border:1px solid #0f3a2d"><tr><td style="padding:22px 24px">
    ${label('Your address is live', C.orange)}
    <div class="addr" style="font-family:${SANS};font-size:24px;line-height:1.25;font-weight:bold;color:#ffffff;margin-top:6px">${esc(p.email).replace('@', '<wbr>@')}</div>
  </td></tr></table>
</td></tr>

<tr><td class="px" style="padding:48px 44px 8px">${h2('Your first hour', 'Four things to do today')}</td></tr>
${steps.map((s, i) => `<tr><td class="px" style="padding:14px 44px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="56" valign="top"><div style="width:44px;height:44px;border-radius:22px;background:${i === 0 ? C.orange : C.mist};text-align:center;font-family:${SANS};font-size:18px;line-height:44px;font-weight:bold;color:${C.field}">${i + 1}</div></td>
<td valign="top" style="padding:2px 0 14px;border-bottom:1px solid ${C.rule}">
<div style="font-family:${SERIF};font-size:19px;font-weight:bold;color:${C.ink}">${esc(s.t)}</div>
<div style="font-family:${SANS};font-size:14px;line-height:1.6;color:${C.muted};margin-top:4px">${s.d}</div></td></tr></table></td></tr>`).join('')}

<tr><td class="px" style="padding:40px 44px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.mist};border-radius:16px"><tr><td style="padding:26px 26px 18px">
    ${h2('Mail settings', 'For your phone or computer')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px">
    ${settings.map(([k, v, n]) => `<tr><td class="stack lab" width="38%" valign="top" style="padding:11px 12px 11px 0;border-top:1px solid ${C.rule};font-family:${SANS};font-size:13px;color:${C.muted}">${esc(k!)}</td>
    <td class="stack tight" valign="top" style="padding:11px 0;border-top:1px solid ${C.rule};font-family:${SANS};font-size:14px;color:${C.ink}"><b>${esc(v!)}</b><br><span style="font-size:12px;color:${C.muted}">${esc(n!)}</span></td></tr>`).join('')}
    </table>
  </td></tr></table>
</td></tr>

<tr><td style="height:44px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="background:${C.field};padding:44px 44px 36px">
  ${h2('Security', 'Three rules that stop most attacks', true)}
  ${rules.map((r, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:${i ? 14 : 22}px"><tr>
  <td width="6" style="background:${C.orange};border-radius:3px;font-size:0;line-height:0">&nbsp;</td>
  <td style="padding:2px 0 2px 16px"><div style="font-family:${SANS};font-size:16px;font-weight:bold;color:#ffffff">${esc(r.t)}</div>
  <div style="font-family:${SANS};font-size:14px;line-height:1.6;color:${C.pale};margin-top:3px">${esc(r.d)}</div></td></tr></table>`).join('')}
</td></tr>

<tr><td class="px" style="padding:48px 44px 0">${h2('The Centre at a glance', 'What we work towards')}</td></tr>
<tr><td class="px" style="padding:18px 44px 0">
  <table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td class="gap" width="50%" valign="top" style="padding:0 8px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid ${C.orange}"><tr><td style="padding:14px 0 0">${label('Mission', C.muted)}<div style="font-family:${SERIF};font-size:18px;line-height:1.4;color:${C.ink};margin-top:6px">${esc(ORG.mission)}.</div></td></tr></table></td>
  <td class="gap" width="50%" valign="top" style="padding:0 0 0 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid ${C.leaf}"><tr><td style="padding:14px 0 0">${label('Vision', C.muted)}<div style="font-family:${SERIF};font-size:18px;line-height:1.4;color:${C.ink};margin-top:6px">${esc(ORG.vision)}.</div></td></tr></table></td>
  </tr></table>
</td></tr>
<tr><td class="px" style="padding:24px 44px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  ${[0, 2].map((r) => `<tr>${links.slice(r, r + 2).map((l, i) => `<td width="50%" style="padding:0 ${i ? 0 : 5}px 10px ${i ? 5 : 0}px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.mist};border-radius:12px"><tr><td style="padding:16px 16px"><a href="${SITE}${l.h}" style="font-family:${SANS};font-size:14px;font-weight:bold;color:${C.field};text-decoration:none">${esc(l.t)} <span style="color:${C.orange}">›</span></a></td></tr></table></td>`).join('')}</tr>`).join('')}
  </table>
</td></tr>

<tr><td class="px" style="padding:44px 44px 0">${h2('Your inbox', 'What the Centre will send you')}
  <div style="font-family:${SANS};font-size:15px;line-height:1.6;color:${C.muted};margin-top:10px"><b style="color:${C.ink}">The Energy Brief</b>, every Wednesday and Sunday: the energy news, prices and data that matter, in four minutes.</div>
</td></tr>

<tr><td class="px" style="padding:40px 44px 0">${h2('Who to ask', 'Help is one email away')}</td></tr>
<tr><td class="px" style="padding:12px 44px 0">
${contacts.map((c) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="stack lab" style="padding:12px 0;border-top:1px solid ${C.rule};font-family:${SANS};font-size:14px;color:${C.muted}">${esc(c.t)}</td>
<td class="stack tight" align="right" style="padding:12px 0;border-top:1px solid ${C.rule};font-family:${SANS};font-size:14px"><a href="mailto:${c.a}" style="color:${C.field};font-weight:bold">${esc(c.a)}</a></td></tr></table>`).join('')}
</td></tr>

<tr><td class="px" style="padding:40px 44px 48px">${button(`${SITE}/terminal`, 'Open the Energy Terminal')}</td></tr>

<tr><td class="px" style="background:${C.deep};padding:28px 44px;font-family:${SANS};font-size:12px;line-height:1.7;color:${C.pale}">
<b style="color:#ffffff;font-size:13px">${esc(ORG.name)}</b><br>
05 Bobo Street, Maitama, Abuja 900271, Nigeria<br><br>
Sent automatically to ${esc(p.email)} after your first sign-in. Replies to this address are not read; write to ${SUPPORT} instead. For CEII staff only.
</td></tr>`

  const text = [
    headline.toUpperCase(), '',
    `Your CEII mailbox ${p.email} is live. Here is what to do in your first hour.`, '',
    ...steps.map((s, i) => `${i + 1}. ${s.t}\n   ${s.d.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')}`), '',
    'MAIL SETTINGS', ...settings.map(([k, v, n]) => `${k}: ${v} (${n})`), '',
    'SECURITY', ...rules.map((r) => `- ${r.t}. ${r.d}`), '',
    'WHO TO ASK', ...contacts.map((c) => `${c.t}: ${c.a}`), '',
    `The Energy Brief arrives every Wednesday and Sunday.`, `${SITE}`,
  ].join('\n')

  return { subject, html: shell({ title: subject, preheader, body }), text }
}
