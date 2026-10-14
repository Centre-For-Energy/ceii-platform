/**
 * The CEII Weekly Energy Brief: the Monday bulletin. Built entirely from the
 * newsroom, the live data cache and the CMS, so every figure is current and
 * every figure is sourced. Table-based, inline-styled HTML for email clients.
 */
import { getCrude, getFx, getFxHistory, getIndicators, getNews, getSolar } from './data'
import { readHistory } from './data/engine'
import { diverse, type NewsItem } from './data/sources'
import { TOPIC_LABEL, newsSlug } from './data/newsroom'
import { listPublished, upcomingEvents } from './cms/content'
import { SITE } from './seo'

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const nf = (v: number, d: number) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
const DAY = 86_400_000
/** First issue: Monday 12 October 2026. Issue numbers count weeks from here. */
const FIRST_ISSUE = Date.UTC(2026, 9, 12)

const C = { field: '#012a20', green: '#024b38', orange: '#f2852f', ink: '#14211d', muted: '#4a5b55', rule: '#d9e2dd', mist: '#f3f6f4', up: '#0b6b3a', down: '#a3321b', pale: '#9fb8ad' }
const SERIF = "Georgia,'Times New Roman',serif"
const SANS = 'Helvetica,Arial,sans-serif'

type Row = { name: string; note: string; latest: string; change: number | null; range: string }

/** Value on or before `days` before the last point, for week-on-week change. */
function back<T extends { date: string; value: number }>(pts: T[], days: number) {
  const last = pts.at(-1)
  if (!last) return null
  const cut = Date.parse(last.date) - days * DAY
  for (let i = pts.length - 1; i >= 0; i--) if (Date.parse(pts[i]!.date) <= cut) return pts[i]!
  return null
}
const pct = (a: number, b: number) => ((a - b) / b) * 100

export async function buildBrief(now = new Date()) {
  const [news, fx, fxh, wb, crude, solar, fxLog] = await Promise.all([getNews(), getFx(), getFxHistory(), getIndicators(), getCrude(), getSolar(), readHistory('fx').catch(() => [])])
  const weekAgo = now.getTime() - 8 * DAY
  const recent = (news.data?.items ?? []).filter((n) => Date.parse(n.publishedAt) > weekAgo)
  const used = new Set<string>()
  const take = (pool: NewsItem[], n: number) => {
    const out = diverse(pool.filter((s) => !used.has(s.link)), n, 1)
    out.forEach((s) => used.add(s.link))
    return out
  }
  const lead = take(recent, 3)
  const sections = [
    { title: 'Nigeria and Africa', items: take(recent.filter((s) => s.countries?.some((c) => c === 'NGA') || /nigeria|africa/i.test(s.title)), 3) },
    { title: 'Oil and gas', items: take(recent.filter((s) => s.topics.includes('oil') || s.topics.includes('gas')), 3) },
    { title: 'Power and renewables', items: take(recent.filter((s) => s.topics.includes('power') || s.topics.includes('renewables')), 3) },
    { title: 'Policy, finance and markets', items: take(recent.filter((s) => s.topics.includes('policy') || s.topics.includes('markets')), 3) },
  ].filter((s) => s.items.length)

  // Markets
  const rows: Row[] = []
  const BRIEF_BENCH: Record<string, string> = { RBRTE: 'Brent crude', RWTC: 'WTI crude', RNGWHHD: 'Henry Hub gas', EER_EPD2DXL0_PF4_RGC_DPG: 'Diesel (ULSD)', EER_EPJK_PF4_RGC_DPG: 'Jet fuel' }
  for (const s of (crude.data?.series ?? []).filter((x) => BRIEF_BENCH[x.id])) {
    const last = s.points.at(-1)
    if (!last) continue
    const prev = back(s.points, 7)
    const yr = s.points.filter((p) => Date.parse(p.date) > Date.parse(last.date) - 365 * DAY).map((p) => p.value)
    const name = BRIEF_BENCH[s.id]!
    rows.push({ name, note: `${s.unit}, spot, ${fmtShort(last.date)}`, latest: `$${nf(last.value, 2)}`, change: prev ? pct(last.value, prev.value) : null, range: yr.length ? `${nf(Math.min(...yr), 2)} – ${nf(Math.max(...yr), 2)}` : '' })
  }
  const fxRows: Row[] = []
  const ngn = fx.data?.usd?.NGN
  if (ngn) {
    const old = fxLog.filter((h) => Date.parse(h.t) <= now.getTime() - 7 * DAY).at(-1)?.v.USD ?? fxLog.find((h) => h.v.USD)?.v.USD
    fxRows.push({ name: 'US dollar / naira', note: 'Reference rate', latest: `₦${nf(ngn, 2)}`, change: old && Date.parse(fxLog[0]!.t) < now.getTime() - 6 * DAY ? pct(ngn, old) : null, range: '' })
  }
  for (const [code, label, invert] of [['EUR', 'Euro / US dollar', true], ['GBP', 'Pound / US dollar', true], ['ZAR', 'US dollar / rand', false], ['CNY', 'US dollar / yuan', false], ['INR', 'US dollar / rupee', false]] as const) {
    const pts = fxh.data?.series[code]
    const last = pts?.at(-1)
    if (!pts || !last) continue
    const prev = back(pts, 7)
    const v = (x: number) => (invert ? 1 / x : x)
    fxRows.push({ name: label, note: 'ECB reference', latest: nf(v(last.value), 4), change: prev ? pct(v(last.value), v(prev.value)) : null, range: '' })
  }

  // Nigeria in numbers
  const ind = (code: string, iso: string) => wb.data?.[code]?.series[iso]?.at(-1) ?? null
  const focus = [
    { label: 'Access to electricity', code: 'EG.ELC.ACCS.ZS', suf: '%', d: 1 },
    { label: 'Renewable share of electricity', code: 'EG.ELC.RNEW.ZS', suf: '%', d: 1 },
    { label: 'Access to clean cooking', code: 'EG.CFT.ACCS.ZS', suf: '%', d: 0 },
    { label: 'Electricity use per person', code: 'EG.USE.ELEC.KH.PC', suf: ' kWh', d: 0 },
  ].map((f) => ({ ...f, ng: ind(f.code, 'NGA'), af: ind(f.code, 'SSF'), w: ind(f.code, 'WLD') })).filter((f) => f.ng)

  const SUN = ['Abuja', 'Lagos', 'Kano', 'Nairobi', 'Johannesburg']
  const sun = (solar.data ?? []).filter((c) => SUN.includes(c.name)).slice(0, 5)
    .map((c) => ({ city: c.name, avg: c.days.reduce((a, d) => a + d.kwhPerM2, 0) / Math.max(1, c.days.length) }))

  const centre = [...listPublished('post', 2), ...listPublished('publication', 2)].filter((i) => i.published_at && Date.parse(i.published_at) > now.getTime() - 31 * DAY).slice(0, 3)
  const events = upcomingEvents(3)

  const issue = Math.max(1, Math.floor((now.getTime() - FIRST_ISSUE) / (7 * DAY)) + 1)
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }).format(now)
  const brent = rows.find((r) => r.name === 'Brent crude')
  const subject = lead[0] ? `CEII Weekly Energy Brief No. ${issue}: ${lead[0].title}` : `CEII Weekly Energy Brief No. ${issue}`
  const preheader = [brent && `Brent ${brent.latest}${brent.change != null ? ` (${sign(brent.change)} on the week)` : ''}`, ngn && `₦${nf(ngn, 2)} per dollar`, `${recent.length} stories reviewed`].filter(Boolean).join('. ')

  const storyHref = (s: NewsItem) => `${SITE}/news/${newsSlug(s)}`
  const kicker = (s: NewsItem) => `${s.topics[0] ? TOPIC_LABEL[s.topics[0]] : 'Energy'}, ${s.source}`

  const h2 = (t: string) => `<tr><td style="padding:30px 36px 6px"><div style="border-top:2px solid ${C.green};padding-top:12px;font-family:${SERIF};font-size:20px;font-weight:bold;color:${C.field}">${esc(t)}</div></td></tr>`
  const marketTable = (title: string, list: Row[], withRange: boolean) => list.length ? `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:${SANS};font-size:13px;border-collapse:collapse;margin-top:6px">
<tr style="color:${C.muted};font-size:11px"><td style="padding:6px 0;border-bottom:1px solid ${C.rule}">${esc(title)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">Latest</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">Week</td>${withRange ? `<td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">12-month range</td>` : ''}</tr>
${list.map((r) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.rule}"><b style="color:${C.ink}">${esc(r.name)}</b><br><span style="color:${C.muted};font-size:11px">${esc(r.note)}</span></td>
<td align="right" style="padding:9px 0;border-bottom:1px solid ${C.rule};font-weight:bold;color:${C.ink}">${esc(r.latest)}</td>
<td align="right" style="padding:9px 0 9px 10px;border-bottom:1px solid ${C.rule};font-weight:bold;color:${r.change == null ? C.muted : r.change >= 0 ? C.up : C.down};white-space:nowrap">${r.change == null ? 'n/a' : `${r.change >= 0 ? '▲' : '▼'} ${sign(r.change)}`}</td>
${withRange ? `<td align="right" style="padding:9px 0 9px 10px;border-bottom:1px solid ${C.rule};color:${C.muted};white-space:nowrap">${esc(r.range)}</td>` : ''}</tr>`).join('')}
</table>` : ''

  const story = (s: NewsItem) => `<tr><td style="padding:12px 36px 10px">
<div style="font-family:${SANS};font-size:11px;color:#9a4a0a;font-weight:bold">${esc(kicker(s))}</div>
<a href="${storyHref(s)}" style="display:block;font-family:${SERIF};font-size:17px;line-height:1.3;font-weight:bold;color:${C.ink};text-decoration:none;margin:4px 0 4px">${esc(s.title)}</a>
${s.excerpt ? `<div style="font-family:${SANS};font-size:13px;color:${C.muted};line-height:1.55">${esc(s.excerpt)}</div>` : ''}
</td></tr>`

  const html = (unsubscribeUrl: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#e9eeeb">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9eeeb;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff">

<tr><td style="height:6px;background:${C.orange};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:${C.field};padding:28px 36px 24px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td width="64" valign="middle"><img src="${SITE}/brand/ceii-seal-192.png" width="56" height="56" alt="CEII seal" style="display:block;border:0"></td>
  <td valign="middle" style="padding-left:14px"><div style="font-family:${SANS};font-size:11px;color:${C.pale};letter-spacing:.06em">CENTRE FOR ENERGY INVESTMENT AND INNOVATION</div>
  <div style="font-family:${SERIF};font-size:26px;line-height:1.15;color:#ffffff;font-weight:bold;margin-top:4px">Weekly Energy Brief</div></td>
  </tr></table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;border-top:1px solid #1f4a3d"><tr>
  <td style="padding-top:10px;font-family:${SANS};font-size:12px;color:${C.pale}">No. ${issue}</td>
  <td align="right" style="padding-top:10px;font-family:${SANS};font-size:12px;color:${C.pale}">${esc(date)}, Abuja</td></tr></table>
</td></tr>

<tr><td style="padding:28px 36px 0;font-family:${SERIF};font-size:15px;line-height:1.6;color:${C.ink}">
  <div style="font-family:${SERIF};font-size:20px;font-weight:bold;color:${C.field};margin-bottom:8px">The week in brief</div>
  ${lead.length ? `<ul style="margin:0;padding-left:20px">${lead.map((s) => `<li style="margin:0 0 8px"><a href="${storyHref(s)}" style="color:${C.ink};text-decoration:none"><b>${esc(s.title)}</b></a> <span style="font-family:${SANS};font-size:12px;color:${C.muted}">${esc(s.source)}</span></li>`).join('')}</ul>` : '<p style="margin:0">A quiet week in the energy press.</p>'}
</td></tr>

${rows.length || fxRows.length ? `${h2('Markets')}
<tr><td style="padding:0 36px">${marketTable('Energy benchmarks (US EIA)', rows, true)}${marketTable('Currencies', fxRows, false)}
<div style="font-family:${SANS};font-size:11px;color:${C.muted};padding-top:8px">Week change compares the latest close with the close seven days earlier. ▲ rise, ▼ fall.</div></td></tr>` : ''}

${sections.map((s) => `${h2(s.title)}${s.items.map(story).join('')}`).join('')}

${focus.length ? `${h2('Nigeria in numbers')}
<tr><td style="padding:0 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:${SANS};font-size:13px;border-collapse:collapse;margin-top:6px">
<tr style="color:${C.muted};font-size:11px"><td style="padding:6px 0;border-bottom:1px solid ${C.rule}">World Bank indicator</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">Nigeria</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">Sub-Saharan Africa</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">World</td></tr>
${focus.map((f) => `<tr><td style="padding:9px 8px 9px 0;border-bottom:1px solid ${C.rule};color:${C.ink}">${esc(f.label)} <span style="color:${C.muted};font-size:11px">(${f.ng!.year})</span></td>
<td align="right" style="padding:9px 0;border-bottom:1px solid ${C.rule};font-weight:bold;color:${C.green}">${nf(f.ng!.value, f.d)}${f.suf}</td>
<td align="right" style="padding:9px 0;border-bottom:1px solid ${C.rule};color:${C.ink}">${f.af ? nf(f.af.value, f.d) + f.suf : 'n/a'}</td>
<td align="right" style="padding:9px 0;border-bottom:1px solid ${C.rule};color:${C.ink}">${f.w ? nf(f.w.value, f.d) + f.suf : 'n/a'}</td></tr>`).join('')}
</table><div style="padding-top:10px;font-family:${SANS};font-size:13px"><a href="${SITE}/countries/nigeria" style="color:${C.green};font-weight:bold">Nigeria's full energy profile</a></div></td></tr>` : ''}

${sun.length ? `${h2('Solar outlook')}
<tr><td style="padding:4px 36px 0;font-family:${SANS};font-size:13px;color:${C.muted};line-height:1.5">Forecast average daily solar energy on a flat panel over the coming week, in kWh per square metre.</td></tr>
<tr><td style="padding:8px 36px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${sun.map((c) => `<td style="padding:8px 4px 0 0;vertical-align:top;font-family:${SANS}"><div style="font-size:22px;font-weight:bold;color:${C.green}">${nf(c.avg, 1)}</div><div style="font-size:12px;color:${C.ink}">${esc(c.city)}</div></td>`).join('')}
</tr></table></td></tr>` : ''}

${centre.length || events.length ? `${h2('From the Centre')}
${centre.map((i) => `<tr><td style="padding:10px 36px"><div style="font-family:${SANS};font-size:11px;color:#9a4a0a;font-weight:bold">${esc(i.category || (i.type === 'publication' ? 'Publication' : 'Insight'))}</div>
<a href="${SITE}/${i.type === 'publication' ? 'publications' : 'insights'}/${i.slug}" style="display:block;font-family:${SERIF};font-size:17px;font-weight:bold;color:${C.ink};text-decoration:none;margin:4px 0">${esc(i.title)}</a>
${i.summary ? `<div style="font-family:${SANS};font-size:13px;color:${C.muted};line-height:1.55">${esc(i.summary)}</div>` : ''}</td></tr>`).join('')}
${events.map((e) => `<tr><td style="padding:10px 36px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="52" valign="top" style="background:${C.mist};text-align:center;font-family:${SANS};padding:6px 0;border-top:3px solid ${C.orange}"><div style="font-size:20px;font-weight:bold;color:${C.field}">${fmtDay(e.starts_at!)}</div><div style="font-size:11px;color:${C.muted}">${fmtMon(e.starts_at!)}</div></td>
<td valign="top" style="padding-left:14px"><a href="${SITE}/events/${e.slug}" style="font-family:${SERIF};font-size:16px;font-weight:bold;color:${C.ink};text-decoration:none">${esc(e.title)}</a>
<div style="font-family:${SANS};font-size:12px;color:${C.muted};margin-top:3px">${esc([e.location, e.online_url && 'Online'].filter(Boolean).join(' and '))}</div></td></tr></table></td></tr>`).join('')}` : ''}

<tr><td style="padding:30px 36px 32px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="background:${C.orange};border-radius:4px"><a href="${SITE}/terminal" style="display:inline-block;padding:13px 22px;font-family:${SANS};font-size:14px;font-weight:bold;color:${C.field};text-decoration:none">Open the Energy Terminal</a></td>
<td style="padding-left:18px;font-family:${SANS};font-size:14px"><a href="${SITE}/news" style="color:${C.green};font-weight:bold">Read the newsroom</a></td></tr></table>
</td></tr>

<tr><td style="background:${C.field};padding:24px 36px;font-family:${SANS};font-size:11px;line-height:1.7;color:${C.pale}">
<b style="color:#ffffff">Centre for Energy Investment and Innovation</b><br>
05 Bobo Street, Maitama, Abuja 900271 and 05 Aso Street, Ikoyi, Lagos, Nigeria<br><br>
Sources: market prices from the US Energy Information Administration; exchange rates from the European Central Bank and open.er-api.com; indicators from the World Bank; solar forecasts from Open-Meteo. News items are summarised from their publishers and credited on each story. Full list at <a href="${SITE}/sources" style="color:#e7efe9">${SITE.replace('https://', '')}/sources</a>.<br><br>
You receive this because you subscribed at ${SITE.replace('https://', '')}. <a href="${unsubscribeUrl}" style="color:#e7efe9">Unsubscribe</a> &nbsp; <a href="${SITE}/legal/privacy" style="color:#e7efe9">Privacy</a>
</td></tr>
</table></td></tr></table></body></html>`

  const text = (unsubscribeUrl: string) => [
    `CEII WEEKLY ENERGY BRIEF, No. ${issue}`, `${date}, Abuja`, '',
    'THE WEEK IN BRIEF', ...lead.map((s) => `- ${s.title} (${s.source})\n  ${storyHref(s)}`), '',
    ...(rows.length || fxRows.length ? ['MARKETS', ...[...rows, ...fxRows].map((r) => `${r.name}: ${r.latest}${r.change != null ? ` (${sign(r.change)} week)` : ''}`), ''] : []),
    ...sections.flatMap((s) => [s.title.toUpperCase(), ...s.items.map((i) => `- ${i.title} (${i.source})\n  ${storyHref(i)}`), '']),
    ...(focus.length ? ['NIGERIA IN NUMBERS', ...focus.map((f) => `${f.label}: ${nf(f.ng!.value, f.d)}${f.suf} (${f.ng!.year})`), ''] : []),
    ...(events.length ? ['UPCOMING EVENTS', ...events.map((e) => `- ${e.title}, ${fmtDay(e.starts_at!)} ${fmtMon(e.starts_at!)}: ${SITE}/events/${e.slug}`), ''] : []),
    `Energy Terminal: ${SITE}/terminal`, `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n')

  return { subject, html, text, count: lead.length, issue }
}

function sign(v: number) { return `${v >= 0 ? '+' : '−'}${nf(Math.abs(v), 1)}%` }
function fmtShort(d: string) { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d)) }
function fmtDay(d: string) { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' }).format(new Date(d)) }
function fmtMon(d: string) { return new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Africa/Lagos' }).format(new Date(d)) }
