/**
 * Building blocks for CEII's designed emails (the Energy Brief, the staff
 * welcome guide). Email clients ignore most modern CSS, so everything is
 * tables with inline styles; charts are table cells sized in pixels, which
 * Gmail, Apple Mail and Outlook all draw. One <style> block adds the phone
 * layout for clients that support media queries; without it the email still
 * reads correctly at 640px.
 */
import { SITE } from './seo'
import { ORG } from './site'

export const C = {
  field: '#012a20', deep: '#011b14', green: '#024b38', leaf: '#0f7a55', orange: '#f2852f', ember: '#c85f12',
  ink: '#14211d', muted: '#4f625b', rule: '#dbe4df', mist: '#eef3f0', paper: '#ffffff', pale: '#a9c2b7', up: '#0b6b3a', down: '#a3321b',
}
export const SERIF = "Georgia,'Times New Roman',serif"
export const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif"

export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
export const nf = (v: number, d: number) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
export const signPct = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${nf(Math.abs(v), d)}%`

/** The outer document: background, 640px column, preheader and phone rules. */
export function shell(o: { title: string; preheader: string; body: string; bg?: string }) {
  const bg = o.bg ?? '#e4ebe7'
  return `<!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title>
<style>
  a { text-decoration: none; }
  /* Gmail's iOS and Android apps invert text colours in dark mode, even on
     dark backgrounds, turning white headings dark. These two blend layers
     (Gmail only: it puts a <u> before .body) turn them back. */
  u + .body .gb-s { background: #000; mix-blend-mode: screen; }
  u + .body .gb-d { background: #000; mix-blend-mode: difference; }
  @media (max-width: 620px) {
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .stack, .stack > tbody, .stack > tbody > tr, .stack > tbody > tr > td { display: block !important; width: 100% !important; box-sizing: border-box; }
    .gap { padding-left: 0 !important; padding-right: 0 !important; padding-bottom: 12px !important; }
    .hero-num { font-size: 64px !important; letter-spacing: -2px !important; }
    .h1 { font-size: 30px !important; }
    .hide-sm { display: none !important; }
    .tight { border-top: 0 !important; padding-top: 0 !important; text-align: left !important; }
    .lab { padding-bottom: 4px !important; }
    .addr { font-size: 20px !important; }
  }
</style></head>
<body class="body" style="margin:0;padding:0;background:${bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg}"><tr><td align="center" style="padding:24px 8px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:640px;background:${C.paper}">
${o.body}
</table></td></tr></table></body></html>`
}

/**
 * A bar sparkline: the last `n` values as bottom-aligned bars `h` px tall at
 * most. The final bar is drawn in `last` so the latest reading stands out.
 */
export function spark(values: number[], o: { width: number; h: number; color: string; last: string; n?: number; gap?: number; fluid?: boolean }) {
  const v = values.filter((x) => Number.isFinite(x)).slice(-(o.n ?? 40))
  if (v.length < 8) return ''
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1
  const gap = o.gap ?? 2
  const bw = Math.max(2, Math.floor(o.width / v.length) - gap)
  // Fluid charts share the width in percentages, so they shrink on a phone.
  const cw = o.fluid ? `${(100 / v.length).toFixed(3)}%` : `${bw}px`
  const cells = v.map((x, i) => {
    const px = Math.max(3, Math.round(4 + ((x - lo) / span) * (o.h - 4)))
    return `<td valign="bottom" width="${o.fluid ? cw : bw}" style="padding:0 ${gap}px 0 0;width:${cw}"><div style="width:${o.fluid ? '100%' : `${bw}px`};height:${px}px;background:${i === v.length - 1 ? o.last : o.color};font-size:0;line-height:0;border-radius:2px 2px 0 0">&nbsp;</div></td>`
  }).join('')
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${o.fluid ? ' width="100%"' : ''} style="height:${o.h}px;${o.fluid ? 'width:100%;table-layout:fixed' : ''}"><tr>${cells}</tr></table>`
}

/** A horizontal bar `pct` (0–100) of the available width. */
export function hbar(pct: number, color: string, track = 'transparent', h = 12) {
  const p = Math.max(1.5, Math.min(100, pct))
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="${nf(p, 1)}%" style="background:${color};height:${h}px;font-size:0;line-height:0;border-radius:0 3px 3px 0">&nbsp;</td><td style="background:${track};font-size:0;line-height:0">&nbsp;</td></tr></table>`
}

/** A solid button that survives Outlook (padding on the cell, not the link). */
export function button(href: string, label: string, bg: string = C.orange, fg: string = C.field) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${bg};border-radius:999px"><a href="${href}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:15px;font-weight:bold;color:${fg};text-decoration:none">${esc(label)}</a></td></tr></table>`
}

/** Mixes two hex colours: t=0 gives a, t=1 gives b. For single-hue sequential scales. */
export function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`
}

/**
 * A dark background Gmail's dark mode leaves alone: it recolours
 * background-color but never background-image. Pair with keep() for the text.
 */
export const darkBg = (c: string) => `background-color:${c};background-image:linear-gradient(${c},${c})`

/** Wraps light text that sits on a dark background so Gmail's dark mode keeps it light. */
export const keep = (html: string) => `<div class="gb-s"><div class="gb-d">${html}</div></div>`

const SOCIAL = [
  { href: SITE, icon: 'web', label: 'Website' },
  { href: ORG.linkedin, icon: 'linkedin', label: 'LinkedIn' },
  ...(ORG.xActive ? [{ href: ORG.x, icon: 'x', label: 'X' }] : []),
  { href: ORG.instagram, icon: 'instagram', label: 'Instagram' },
]

/**
 * The corporate footer shared by every CEII email: identity, offices,
 * contacts, channels, then the notice that fits the audience.
 */
export function footer(o: { audience: 'subscriber' | 'staff' | 'pending' | 'watchlist'; recipient?: string; unsubscribeUrl?: string; note?: string }) {
  const year = new Date().getFullYear()
  const t = `font-family:${SANS};font-size:12px;line-height:1.65;color:${C.muted}`
  const h = `font-family:${SANS};font-size:11px;font-weight:bold;color:${C.field};padding-bottom:6px`
  const rule = `<tr><td style="padding:22px 0 0"><div style="border-top:1px solid ${C.rule};font-size:0;line-height:0">&nbsp;</div></td></tr>`
  const hq = ORG.offices[0]!, lagos = ORG.offices[1]!
  const why = o.audience === 'staff'
    ? `Sent to ${esc(o.recipient ?? 'you')} as a member of CEII staff. For internal use: do not forward outside the Centre.`
    : o.audience === 'pending'
      ? `Sent to ${esc(o.recipient ?? 'you')} because this address was entered at ${ORG.domain}. If that wasn’t you, ignore this email and nothing more will be sent.`
      : o.audience === 'watchlist'
        ? `Sent to ${esc(o.recipient ?? 'you')} because you asked for alerts about countries and fuels at ${ORG.domain}.`
        : `Sent to ${esc(o.recipient ?? 'you')} because you subscribed to the CEII Energy Brief at ${ORG.domain}.`
  const links = [
    ...((o.audience === 'subscriber' || o.audience === 'watchlist') && o.unsubscribeUrl ? [`<a href="${o.unsubscribeUrl}" style="color:${C.field};font-weight:bold;text-decoration:underline">Unsubscribe</a>`] : []),
    `<a href="${SITE}/legal/privacy" style="color:${C.field};text-decoration:underline">Privacy notice</a>`,
    `<a href="${SITE}/legal/terms" style="color:${C.field};text-decoration:underline">Terms</a>`,
    `<a href="${SITE}/contact" style="color:${C.field};text-decoration:underline">Contact</a>`,
  ].join('&nbsp;&nbsp;&nbsp;')
  return `<tr><td style="background:${C.orange};height:3px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="background:#f4f7f5;padding:34px 40px 30px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td valign="middle" width="48">${seal(40)}</td>
  <td valign="middle" style="padding-left:12px"><div style="font-family:${SERIF};font-size:17px;font-weight:bold;color:${C.field};line-height:1.2">${esc(ORG.name)}</div>
  <div style="font-family:${SANS};font-size:12px;color:${C.muted};margin-top:3px">${esc(ORG.mission)}</div></td>
</tr></table></td></tr>
${rule}
<tr><td style="padding-top:20px"><table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td class="gap" width="34%" valign="top" style="padding-right:12px"><div style="${h}">Headquarters</div><div style="${t}">${hq.lines.map(esc).join('<br>')}</div></td>
  <td class="gap" width="30%" valign="top" style="padding-right:12px"><div style="${h}">Lagos office</div><div style="${t}">${lagos.lines.map(esc).join('<br>')}</div></td>
  <td class="gap" width="36%" valign="top"><div style="${h}">Contact</div><div style="${t}"><a href="tel:${ORG.phone}" style="color:${C.muted}">${esc(ORG.phoneDisplay)}</a><br><a href="mailto:${ORG.email}" style="color:${C.muted}">${ORG.email}</a><br><a href="${SITE}" style="color:${C.muted}">${ORG.domain}</a></div></td>
</tr></table></td></tr>
${rule}
<tr><td style="padding-top:18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td valign="middle"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${SOCIAL.map((x) => `<td style="padding-right:8px"><a href="${x.href}" style="display:block;width:34px;height:34px;border-radius:17px;background-color:#ffffff;background-image:linear-gradient(#ffffff,#ffffff);border:1px solid ${C.rule}"><img src="${SITE}/brand/email/${x.icon}.png" width="18" height="18" alt="${x.label}" style="display:block;border:0;width:18px;height:18px;margin:8px"></a></td>`).join('')}</tr></table></td>
  <td valign="middle" align="right" class="hide-sm" style="font-family:${SANS};font-size:12px;font-weight:bold"><a href="${SITE}/news" style="color:${C.field}">Newsroom</a>&nbsp;&nbsp;&nbsp;<a href="${SITE}/data" style="color:${C.field}">Data</a>&nbsp;&nbsp;&nbsp;<a href="${SITE}/terminal" style="color:${C.field}">Terminal</a></td>
</tr></table></td></tr>
${rule}
<tr><td style="padding-top:18px;font-family:${SANS};font-size:11px;line-height:1.7;color:${C.muted}">
${o.note ? `${o.note}<br><br>` : ''}${why}<br>
<span style="display:inline-block;margin-top:8px">${links}</span>
</td></tr>
</table></td></tr>
<tr><td class="px" style="${darkBg(C.field)};padding:16px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td style="font-family:${SANS};font-size:11px;line-height:1.5;color:${C.pale}">${keep(`© ${year} ${esc(ORG.name)}. All rights reserved.`)}</td>
  <td align="right" class="hide-sm" style="font-family:${SANS};font-size:11px;font-weight:bold;color:${C.pale};white-space:nowrap">${keep('Abuja &nbsp;|&nbsp; Lagos')}</td>
</tr></table></td></tr>`
}

export const seal = (size = 48) => `<img src="${SITE}/brand/ceii-seal-192.png" width="${size}" height="${size}" alt="CEII" style="display:block;border:0;width:${size}px;height:${size}px">`
