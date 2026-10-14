/**
 * Email signatures for CEII staff, built as email-safe HTML (tables, inline
 * styles, hosted PNG images, system fonts) so they render the same in Gmail,
 * Outlook and Apple Mail. Two designs:
 *   - standard:  every member of staff
 *   - executive: the Office of the Chairman, with a confidentiality marking
 *                and a fuller legal notice
 * Used by /admin/signatures (preview, copy to Gmail) on server and client.
 */
import { ORG as INFO } from './site'

export type Variant = 'standard' | 'executive'
export interface Person { name: string; title: string; email: string; phone?: string; mobile?: string; variant: Variant }

const SITE = 'https://centreforenergy.org'
const ORG = 'Centre for Energy Investment and Innovation'
const ADDRESS = '05 Bobo Street, Maitama, Abuja 900271, Nigeria'
const OFFICE_PHONE = '+234 803 988 2858'
const GREEN = '#023527', INK = '#14211d', MUTED = '#5d6f68', ORANGE = '#f2852f', ORANGE_INK = '#b4530f'
const FONT = "Arial, 'Helvetica Neue', Helvetica, sans-serif"
const SOCIAL = [
  { href: SITE, icon: 'web', label: 'Website' },
  { href: 'https://www.linkedin.com/company/centreforenergy.org', icon: 'linkedin', label: 'LinkedIn' },
  ...(INFO.xActive ? [{ href: INFO.x, icon: 'x', label: 'X' }] : []),
  { href: 'https://www.instagram.com/centreforenergy/', icon: 'instagram', label: 'Instagram' },
]

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const tel = (s: string) => s.replace(/[^\d+]/g, '')

export const DISCLAIMER = {
  standard:
    'This email and any attachments are confidential and intended solely for the named recipient. If you have received it in error, please tell the sender and delete it; do not copy, forward or rely on it. Unless expressly stated, views expressed are those of the sender and do not commit the Centre for Energy Investment and Innovation (CEII). CEII accepts no liability for changes made to this message after it was sent, or for damage caused by any virus transmitted with it.',
  executive:
    'PRIVATE AND CONFIDENTIAL. This message comes from the Office of the Chairman of the Centre for Energy Investment and Innovation (CEII). It is confidential, may be legally privileged, and is intended only for the person to whom it is addressed. If you are not that person, you must not read, copy, forward, disclose or act on any part of it: please notify the sender at once and delete it, with any attachments, from your systems. It may not be forwarded or disclosed to any third party without the sender’s written consent. Nothing in this message creates a binding commitment on behalf of CEII unless confirmed in a signed letter from the Centre. CEII accepts no liability for changes made after sending or for any virus transmitted with it.',
}

export function signatureHtml(p: Person) {
  const exec = p.variant === 'executive'
  const seal = exec ? 88 : 64
  const contact = [
    p.phone || OFFICE_PHONE ? `<span style="color:${MUTED}">T</span>&nbsp;<a href="tel:${tel(p.phone || OFFICE_PHONE)}" style="color:${INK};text-decoration:none">${esc(p.phone || OFFICE_PHONE)}</a>` : '',
    p.mobile ? `<span style="color:${MUTED}">M</span>&nbsp;<a href="tel:${tel(p.mobile)}" style="color:${INK};text-decoration:none">${esc(p.mobile)}</a>` : '',
    `<span style="color:${MUTED}">E</span>&nbsp;<a href="mailto:${esc(p.email)}" style="color:${INK};text-decoration:none">${esc(p.email)}</a>`,
  ].filter(Boolean).join(`&nbsp;&nbsp;<span style="color:${ORANGE}">|</span>&nbsp;&nbsp;`)
  const icons = SOCIAL.map((s) => `<a href="${s.href}" style="text-decoration:none;display:inline-block;margin-right:8px"><img src="${SITE}/brand/email/${s.icon}.png" width="18" height="18" alt="${s.label}" style="display:block;border:0;width:18px;height:18px" /></a>`).join('')
  const banner = exec
    ? `<tr><td colspan="2" style="background:${GREEN};padding:9px 14px;font-family:${FONT};font-size:11px;letter-spacing:2px;color:#ffffff;font-weight:bold">OFFICE OF THE CHAIRMAN<span style="color:${ORANGE}">&nbsp;&nbsp;·&nbsp;&nbsp;</span><span style="font-weight:normal;letter-spacing:1px;color:#cfe0d8">PRIVATE AND CONFIDENTIAL</span></td></tr><tr><td colspan="2" style="height:14px;line-height:14px;font-size:0">&nbsp;</td></tr>`
    : ''
  return `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-family:${FONT};color:${INK};max-width:600px">
${banner}<tr>
<td valign="top" style="padding:0 16px 0 0;width:${seal}px"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/brand/email/ceii-seal-${exec ? 288 : 192}.png" width="${seal}" height="${seal}" alt="CEII" style="display:block;border:0;width:${seal}px;height:${seal}px" /></a></td>
<td valign="top" style="border-left:3px solid ${ORANGE};padding:0 0 0 16px">
<div style="font-size:${exec ? 19 : 16}px;line-height:1.3;font-weight:bold;color:${INK}">${esc(p.name)}</div>
<div style="font-size:13px;line-height:1.45;color:${ORANGE_INK};font-weight:bold">${esc(p.title)}</div>
<div style="font-size:13px;line-height:1.45;color:${GREEN};font-weight:bold">${ORG}</div>
<div style="height:8px;line-height:8px;font-size:0">&nbsp;</div>
<div style="font-size:12px;line-height:1.6;color:${INK}">${contact}</div>
<div style="font-size:12px;line-height:1.6;color:${MUTED}">${ADDRESS}</div>
<div style="font-size:12px;line-height:1.6"><a href="${SITE}" style="color:${GREEN};font-weight:bold;text-decoration:none">centreforenergy.org</a></div>
<div style="height:8px;line-height:8px;font-size:0">&nbsp;</div>
<div>${icons}</div>
</td></tr>
<tr><td colspan="2" style="padding:16px 0 0 0"><div style="border-top:1px solid #d9e2de;padding-top:10px;font-family:${FONT};font-size:10px;line-height:1.5;color:${exec ? '#6b4a2f' : MUTED};max-width:600px">${esc(DISCLAIMER[p.variant])}</div></td></tr>
</table>`
}

/** For the Gmail phone app, which only accepts a plain-text signature. */
export function signatureText(p: Person) {
  return [
    '--',
    ...(p.variant === 'executive' ? ['Office of the Chairman · Private and confidential'] : []),
    p.name,
    p.title,
    ORG,
    `T ${p.phone || OFFICE_PHONE}${p.mobile ? ` | M ${p.mobile}` : ''} | E ${p.email}`,
    ADDRESS,
    'centreforenergy.org',
    '',
    DISCLAIMER[p.variant],
  ].join('\n')
}
