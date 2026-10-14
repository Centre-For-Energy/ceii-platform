/**
 * The CEII Energy Brief: published Wednesdays and Sundays. Built entirely from
 * the newsroom, the live data cache and the CMS, so every figure is current
 * and sourced. Email-safe HTML from ./email-kit.
 */
import { getCrude, getEntsoe, getFx, getIndicators, getNews, getSolar } from './data'
import { readHistory } from './data/engine'
import { ZONES } from './data/entsoe'
import { diverse, type NewsItem } from './data/sources'
import { TOPIC_LABEL, newsSlug } from './data/newsroom'
import { listPublished, upcomingEvents } from './cms/content'
import { SITE } from './seo'
import { C, SANS, SERIF, button, esc, hbar, mix, nf, seal, shell, signPct, spark } from './email-kit'

const DAY = 86_400_000
/** Edition No. 1: Wednesday 14 October 2026. Editions fall on Wednesdays and Sundays. */
const FIRST_EDITION = Date.UTC(2026, 9, 14)
const lagosDay = (d: Date) => {
  const [y, m, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).split('-').map(Number)
  return Date.UTC(y!, m! - 1, day!)
}

export function editionNumber(now = new Date()) {
  let n = 0
  for (let t = FIRST_EDITION; t <= lagosDay(now); t += DAY) if ([0, 3].includes(new Date(t).getUTCDay())) n++
  return Math.max(1, n)
}

function back<T extends { date: string; value: number }>(pts: T[], days: number) {
  const last = pts.at(-1)
  if (!last) return null
  const cut = Date.parse(last.date) - days * DAY
  for (let i = pts.length - 1; i >= 0; i--) if (Date.parse(pts[i]!.date) <= cut) return pts[i]!
  return null
}
const pct = (a: number, b: number) => ((a - b) / b) * 100
const fmtShort = (d: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d))
const fmtDay = (d: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' }).format(new Date(d))
const fmtMon = (d: string) => new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Africa/Lagos' }).format(new Date(d))

export type Audience = 'subscriber' | 'staff'

export async function buildBrief(now = new Date()) {
  const [news, fx, wb, crude, solar, ent, fxLog] = await Promise.all([getNews(), getFx(), getIndicators(), getCrude(), getSolar(), getEntsoe(), readHistory('fx').catch(() => [])])

  // Stories since the previous edition (three or four days), widened on a quiet stretch.
  const all = news.data?.items ?? []
  let recent = all.filter((n) => Date.parse(n.publishedAt) > now.getTime() - 4.5 * DAY)
  if (recent.length < 8) recent = all.filter((n) => Date.parse(n.publishedAt) > now.getTime() - 8 * DAY)
  const used = new Set<string>()
  const take = (pool: NewsItem[], n: number) => {
    const out = diverse(pool.filter((s) => !used.has(s.link)), n, 1)
    out.forEach((s) => used.add(s.link))
    return out
  }
  // Lead with Nigeria or Africa when the period has such a story; the Centre's readers start there.
  const home = recent.filter((s) => s.countries?.some((c) => c === 'NGA') || /nigeria|africa/i.test(s.title))
  const opener = take(home, 1)
  const lead = [...opener, ...take(recent, 3 - opener.length)]
  const sections = [
    { title: 'Nigeria and Africa', tone: C.leaf, items: take(recent.filter((s) => s.countries?.some((c) => c === 'NGA') || /nigeria|africa/i.test(s.title)), 3) },
    { title: 'Oil and gas', tone: C.ember, items: take(recent.filter((s) => s.topics.includes('oil') || s.topics.includes('gas')), 3) },
    { title: 'Power and renewables', tone: C.green, items: take(recent.filter((s) => s.topics.includes('power') || s.topics.includes('renewables')), 3) },
    { title: 'Policy, finance and markets', tone: C.muted, items: take(recent.filter((s) => s.topics.includes('policy') || s.topics.includes('markets')), 3) },
  ].filter((s) => s.items.length)

  // Benchmarks: latest, change on the week, last 40 readings for the sparkline.
  const series = (id: string) => crude.data?.series.find((s) => s.id === id)
  const bench = (id: string, name: string) => {
    const s = series(id), last = s?.points.at(-1)
    if (!s || !last) return null
    const prev = back(s.points, 7)
    return { name, unit: s.unit, date: last.date, value: last.value, week: prev ? pct(last.value, prev.value) : null, hist: s.points.slice(-40).map((p) => p.value) }
  }
  const brent = bench('RBRTE', 'Brent crude'), wti = bench('RWTC', 'WTI crude'), hh = bench('RNGWHHD', 'Henry Hub gas')

  // Naira: the platform's own observations, one per day.
  const ngnDaily = new Map<string, number>()
  for (const h of fxLog) { const v = h.v.USDNGN ?? h.v.USD; if (v) ngnDaily.set(h.t.slice(0, 10), v) }
  const ngnHist = [...ngnDaily].map(([date, value]) => ({ date, value }))
  const ngnNow = fx.data?.usd?.NGN ?? ngnHist.at(-1)?.value ?? null
  const ngnPrev = back(ngnHist, 7)
  const naira = ngnNow ? { value: ngnNow, week: ngnPrev && ngnHist.length > 6 ? pct(ngnNow, ngnPrev.value) : null, hist: ngnHist.slice(-40).map((p) => p.value) } : null

  // Chart of the edition: European day-ahead power, today's average per country.
  const power = ZONES.flatMap((z) => {
    const h = (ent.data?.[z.iso3]?.today?.hours ?? []).filter((x): x is number => x != null)
    return h.length ? [{ name: z.name, avg: h.reduce((a, b) => a + b, 0) / h.length, date: ent.data![z.iso3]!.today!.date }] : []
  }).sort((a, b) => a.avg - b.avg)
  const powerRows = power.length > 10 ? [...power.slice(0, 5), null, ...power.slice(-5)] : power
  const powerMax = Math.max(1, ...power.map((p) => p.avg))

  // Nigeria in numbers (World Bank), each with the Sub-Saharan Africa and world figures.
  const ind = (code: string, iso: string) => wb.data?.[code]?.series[iso]?.at(-1) ?? null
  const focus = [
    { label: 'Access to electricity', code: 'EG.ELC.ACCS.ZS', suf: '%', d: 0 },
    { label: 'Renewables in electricity', code: 'EG.ELC.RNEW.ZS', suf: '%', d: 0 },
    { label: 'Clean cooking access', code: 'EG.CFT.ACCS.ZS', suf: '%', d: 0 },
    { label: 'Electricity use per person', code: 'EG.USE.ELEC.KH.PC', suf: ' kWh', d: 0 },
  ].map((f) => ({ ...f, ng: ind(f.code, 'NGA'), af: ind(f.code, 'SSF'), w: ind(f.code, 'WLD') })).filter((f) => f.ng)

  const SUN = ['Abuja', 'Lagos', 'Kano', 'Nairobi', 'Johannesburg']
  const sun = (solar.data ?? []).filter((c) => SUN.includes(c.name)).slice(0, 5)
    .map((c) => ({ city: c.name, avg: c.days.reduce((a, d) => a + d.kwhPerM2, 0) / Math.max(1, c.days.length) }))

  const centre = [...listPublished('post', 2), ...listPublished('publication', 2)].filter((i) => i.published_at && Date.parse(i.published_at) > now.getTime() - 31 * DAY).slice(0, 3)
  const events = upcomingEvents(3)

  const issue = editionNumber(now)
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Africa/Lagos' }).format(now)
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' }).format(now)
  const subject = lead[0] ? `The Energy Brief No. ${issue}: ${lead[0].title}` : `The Energy Brief No. ${issue}`
  const preheader = [brent && `Brent $${nf(brent.value, 2)}${brent.week != null ? ` (${signPct(brent.week)} on the week)` : ''}`, ngnNow && `₦${nf(ngnNow, 2)} per dollar`, power.length > 1 && `${power[0]!.name} has Europe’s cheapest power today`].filter(Boolean).join('. ')

  const storyHref = (s: NewsItem) => `${SITE}/news/${newsSlug(s)}`
  const topic = (s: NewsItem) => (s.topics[0] ? TOPIC_LABEL[s.topics[0]] : 'Energy')
  const chg = (v: number | null, onDark = false) => v == null ? '' :
    `<span style="display:inline-block;padding:3px 9px;border-radius:999px;background:${v >= 0 ? (onDark ? '#0f5a3f' : '#dcefe4') : (onDark ? '#5a2416' : '#f6e1da')};color:${v >= 0 ? (onDark ? '#9ff0c6' : C.up) : (onDark ? '#ffb39c' : C.down)};font-family:${SANS};font-size:12px;font-weight:bold;white-space:nowrap">${v >= 0 ? '▲' : '▼'} ${signPct(v)} week</span>`

  const label = (t: string, color: string = C.orange) => `<div style="font-family:${SANS};font-size:12px;font-weight:bold;color:${color};letter-spacing:.02em">${esc(t)}</div>`
  const heading = (kicker: string, title: string) => `<tr><td class="px" style="padding:44px 40px 14px">${label(kicker, C.ember)}<div class="h1" style="font-family:${SERIF};font-size:30px;line-height:1.15;font-weight:bold;color:${C.field};margin-top:6px">${esc(title)}</div></td></tr>`

  const tile = (t: { name: string; value: string; unit: string; week: number | null; hist: number[] }) => `<td class="gap" width="33%" valign="top" style="padding:0 6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};border-radius:14px"><tr><td style="padding:18px 16px 16px">
${label(t.name, C.muted)}
<div style="font-family:${SANS};font-size:28px;line-height:1.1;font-weight:bold;color:${C.field};letter-spacing:-0.5px;margin:6px 0 2px">${esc(t.value)}</div>
<div style="font-family:${SANS};font-size:11px;color:${C.muted};margin-bottom:10px">${esc(t.unit)}</div>
${spark(t.hist, { width: 150, h: 34, color: '#b9d3c7', last: C.orange, n: 30, gap: 1, fluid: true })}
<div style="margin-top:10px">${chg(t.week)}</div>
</td></tr></table></td>`

  const tiles = [
    wti && { name: wti.name, value: `$${nf(wti.value, 2)}`, unit: `a barrel, ${fmtShort(wti.date)}`, week: wti.week, hist: wti.hist },
    hh && { name: hh.name, value: `$${nf(hh.value, 2)}`, unit: `per MMBtu, ${fmtShort(hh.date)}`, week: hh.week, hist: hh.hist },
    naira && { name: 'Naira', value: `₦${nf(naira.value, 0)}`, unit: 'per US dollar, reference', week: naira.week, hist: naira.hist },
  ].filter((x): x is NonNullable<typeof x> => Boolean(x))

  const story = (s: NewsItem, tone: string) => `<tr><td class="px" style="padding:0 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${C.rule}"><tr>
<td width="6" style="background:${tone};font-size:0;line-height:0">&nbsp;</td>
<td style="padding:16px 0 16px 16px">
<div style="font-family:${SANS};font-size:11px;font-weight:bold;color:${C.muted}">${esc(topic(s))} <span style="color:${C.rule}">/</span> ${esc(s.source)}</div>
<a href="${storyHref(s)}" style="display:block;font-family:${SERIF};font-size:18px;line-height:1.3;font-weight:bold;color:${C.ink};text-decoration:none;margin-top:5px">${esc(s.title)}</a>
</td></tr></table></td></tr>`

  const [first, ...others] = lead

  const body = `
<tr><td style="background:${C.orange};height:5px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="background:${C.field};padding:26px 40px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle" width="52">${seal(44)}</td>
    <td valign="middle" style="padding-left:12px;font-family:${SANS};font-size:12px;line-height:1.4;color:${C.pale}">Centre for Energy<br>Investment and Innovation</td>
    <td valign="middle" align="right" style="font-family:${SANS};font-size:12px;line-height:1.4;color:${C.pale}">No. ${issue}<br>${esc(weekday)} ${esc(date)}</td>
  </tr></table>
</td></tr>
<tr><td class="px" style="background:${C.field};padding:34px 40px 0">
  <div style="font-family:${SERIF};font-size:46px;line-height:1;font-weight:bold;color:#ffffff;letter-spacing:-1px">The Energy Brief</div>
  <div style="font-family:${SANS};font-size:15px;line-height:1.5;color:${C.pale};margin-top:10px">What moved in energy since the last edition, in four minutes.</div>
</td></tr>
${brent ? `<tr><td class="px" style="background:${C.field};padding:36px 40px 0">
  ${label('Brent crude, the benchmark Nigerian oil is priced against')}
  <div class="hero-num" style="font-family:${SANS};font-size:92px;line-height:1;font-weight:bold;color:#ffffff;letter-spacing:-4px;margin-top:8px">$${nf(brent.value, 2)}</div>
  <div style="margin-top:12px;font-family:${SANS};font-size:13px;color:${C.pale}">a barrel, spot, ${fmtShort(brent.date)} &nbsp; ${chg(brent.week, true)}</div>
</td></tr>
<tr><td class="px" style="background:${C.field};padding:26px 40px 0">${spark(brent.hist, { width: 560, h: 90, color: '#1d5a46', last: C.orange, n: 40, gap: 3, fluid: true })}
  <div style="font-family:${SANS};font-size:11px;color:#6f9384;padding:8px 0 0">Last 40 trading days. U.S. Energy Information Administration.</div>
</td></tr>` : ''}
<tr><td style="background:${C.field};height:36px;font-size:0;line-height:0">&nbsp;</td></tr>

${tiles.length ? `<tr><td class="px" style="background:${C.mist};padding:28px 34px">
  <table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${tiles.map(tile).join('')}</tr></table>
</td></tr>` : ''}

${first ? `${heading('The lead', 'The stories that matter')}
<tr><td class="px" style="padding:4px 40px 22px">
  <a href="${storyHref(first)}" style="display:block;font-family:${SERIF};font-size:26px;line-height:1.22;font-weight:bold;color:${C.field};text-decoration:none">${esc(first.title)}</a>
  ${first.excerpt ? `<div style="font-family:${SERIF};font-size:16px;line-height:1.6;color:${C.muted};margin-top:10px">${esc(first.excerpt)}</div>` : ''}
  <div style="font-family:${SANS};font-size:13px;margin-top:12px"><a href="${storyHref(first)}" style="color:${C.ember};font-weight:bold">Read the story</a> <span style="color:${C.muted}">&nbsp;${esc(first.source)}</span></div>
</td></tr>
${others.map((s) => story(s, C.orange)).join('')}` : ''}

${powerRows.length ? `${heading('Chart of the edition', 'Where power is cheapest in Europe today')}
<tr><td class="px" style="padding:0 40px 6px;font-family:${SANS};font-size:14px;line-height:1.55;color:${C.muted}">Average day-ahead wholesale price for ${fmtShort(power[0]!.date)}, euros per megawatt-hour. ${power.length > 10 ? `The five cheapest and five dearest of ${power.length} countries.` : ''} Darker bars cost more.</td></tr>
<tr><td class="px" style="padding:12px 40px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${powerRows.map((p) => p ? `<tr>
<td width="120" style="padding:5px 10px 5px 0;font-family:${SANS};font-size:13px;color:${C.ink};white-space:nowrap">${esc(p.name)}</td>
<td style="padding:5px 0">${hbar((p.avg / powerMax) * 100, mix('#f6c79f', C.ember, p.avg / powerMax), C.mist, 16)}</td>
<td width="64" align="right" style="padding:5px 0 5px 10px;font-family:${SANS};font-size:13px;font-weight:bold;color:${C.field};white-space:nowrap">€${nf(p.avg, 0)}</td></tr>` : `<tr><td colspan="3" style="padding:6px 0;font-family:${SANS};font-size:12px;color:${C.muted};text-align:center">· · ·</td></tr>`).join('')}
</table>
<div style="font-family:${SANS};font-size:11px;color:${C.muted};padding-top:10px">ENTSO-E Transparency Platform. Wholesale prices, before network charges and taxes. <a href="${SITE}/electricity-prices" style="color:${C.ember};font-weight:bold">Every country, hour by hour</a></div>
</td></tr>` : ''}

${sections.map((s) => `${heading('Newsroom', s.title)}${s.items.map((i) => story(i, s.tone)).join('')}`).join('')}

${focus.length ? `${heading('Nigeria in numbers', 'How Nigeria compares')}
<tr><td class="px" style="padding:0 40px 4px;font-family:${SANS};font-size:14px;line-height:1.55;color:${C.muted}">Latest World Bank figures for Nigeria, against Sub-Saharan Africa and the world.</td></tr>
<tr><td class="px" style="padding:10px 34px 0">
<table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0">
${[0, 2].map((r) => `<tr>${focus.slice(r, r + 2).map((f) => {
  const max = Math.max(f.ng!.value, f.af?.value ?? 0, f.w?.value ?? 0, 1)
  const bar = (name: string, v: number | undefined, color: string) => v == null ? '' : `<tr><td width="70" style="padding:3px 8px 3px 0;font-family:${SANS};font-size:11px;color:${C.muted};white-space:nowrap">${name}</td><td style="padding:3px 0">${hbar((v / max) * 100, color, 'transparent', 8)}</td><td width="56" align="right" style="padding:3px 0 3px 8px;font-family:${SANS};font-size:11px;color:${C.ink};white-space:nowrap">${nf(v, f.d)}${f.suf}</td></tr>`
  return `<td class="gap" width="50%" valign="top" style="padding:0 6px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.mist};border-radius:14px"><tr><td style="padding:18px">
${label(`${f.label}, ${f.ng!.year}`, C.muted)}
<div style="font-family:${SANS};font-size:40px;line-height:1.05;font-weight:bold;color:${C.leaf};letter-spacing:-1px;margin:6px 0 12px">${nf(f.ng!.value, f.d)}<span style="font-size:20px">${f.suf}</span></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${bar('Nigeria', f.ng!.value, C.leaf)}${bar('SS Africa', f.af?.value, '#9cc5b2')}${bar('World', f.w?.value, '#c7d6cf')}</table>
</td></tr></table></td>`
}).join('')}</tr>`).join('')}
</table>
<div style="font-family:${SANS};font-size:13px;padding:4px 6px 0"><a href="${SITE}/countries/nigeria" style="color:${C.ember};font-weight:bold">Nigeria’s full energy profile</a></div>
</td></tr>` : ''}

${sun.length ? `${heading('Solar outlook', 'Sunshine for the week ahead')}
<tr><td class="px" style="padding:0 40px 12px;font-family:${SANS};font-size:14px;line-height:1.55;color:${C.muted}">Forecast average daily solar energy on a flat panel, kWh per square metre. Brighter tiles get more sun.</td></tr>
<tr><td class="px" style="padding:0 36px"><table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
${(() => { const hi = Math.max(...sun.map((c) => c.avg)), lo = Math.min(...sun.map((c) => c.avg)); return sun.map((c) => { const t = hi > lo ? (c.avg - lo) / (hi - lo) : 1; const bg = mix('#fde9d6', C.orange, t); return `<td class="gap" valign="top" style="padding:0 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg};border-radius:12px"><tr><td style="padding:16px 12px"><div style="font-family:${SANS};font-size:26px;font-weight:bold;color:${C.field};letter-spacing:-0.5px">${nf(c.avg, 1)}</div><div style="font-family:${SANS};font-size:12px;color:${C.field};margin-top:2px">${esc(c.city)}</div></td></tr></table></td>` }).join('') })()}
</tr></table><div style="font-family:${SANS};font-size:11px;color:${C.muted};padding:10px 4px 0">Open-Meteo forecast.</div></td></tr>` : ''}

${centre.length || events.length ? `${heading('From the Centre', 'CEII this week')}
${centre.map((i) => `<tr><td class="px" style="padding:6px 40px 10px">${label(i.category || (i.type === 'publication' ? 'Publication' : 'Insight'), C.ember)}
<a href="${SITE}/${i.type === 'publication' ? 'publications' : 'insights'}/${i.slug}" style="display:block;font-family:${SERIF};font-size:19px;font-weight:bold;color:${C.ink};text-decoration:none;margin:4px 0">${esc(i.title)}</a>
${i.summary ? `<div style="font-family:${SANS};font-size:14px;color:${C.muted};line-height:1.55">${esc(i.summary)}</div>` : ''}</td></tr>`).join('')}
${events.map((e) => `<tr><td class="px" style="padding:8px 40px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="58" valign="top" style="background:${C.field};border-radius:10px;text-align:center;font-family:${SANS};padding:8px 0"><div style="font-size:22px;font-weight:bold;color:#ffffff">${fmtDay(e.starts_at!)}</div><div style="font-size:11px;color:${C.orange};font-weight:bold">${fmtMon(e.starts_at!)}</div></td>
<td valign="middle" style="padding-left:14px"><a href="${SITE}/events/${e.slug}" style="font-family:${SERIF};font-size:17px;font-weight:bold;color:${C.ink};text-decoration:none">${esc(e.title)}</a>
<div style="font-family:${SANS};font-size:12px;color:${C.muted};margin-top:3px">${esc([e.location, e.online_url && 'Online'].filter(Boolean).join(' and '))}</div></td></tr></table></td></tr>`).join('')}` : ''}

<tr><td style="height:40px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="px" style="background:${C.orange};padding:34px 40px">
  <div style="font-family:${SERIF};font-size:26px;line-height:1.2;font-weight:bold;color:${C.field}">Every price, every country, live.</div>
  <div style="font-family:${SANS};font-size:15px;line-height:1.5;color:${C.field};margin:8px 0 18px">The CEII Energy Terminal updates every minute: benchmarks, currencies, European power and 217 country profiles.</div>
  ${button(`${SITE}/terminal`, 'Open the Energy Terminal', C.field, '#ffffff')}
</td></tr>`

  const footer = (unsubscribeUrl: string, audience: Audience) => `<tr><td class="px" style="background:${C.deep};padding:30px 40px;font-family:${SANS};font-size:12px;line-height:1.7;color:${C.pale}">
<b style="color:#ffffff;font-size:13px">Centre for Energy Investment and Innovation</b><br>
05 Bobo Street, Maitama, Abuja 900271, Nigeria<br>
<a href="${SITE}" style="color:#ffffff">centreforenergy.org</a> &nbsp; <a href="${SITE}/news" style="color:#ffffff">Newsroom</a> &nbsp; <a href="${SITE}/data" style="color:#ffffff">Data</a><br><br>
Sources: U.S. Energy Information Administration, ENTSO-E, the World Bank, Open-Meteo and the platform’s own exchange-rate observations. News is credited to its publisher on every story. <a href="${SITE}/sources" style="color:#ffffff">All sources</a>.<br><br>
${audience === 'staff' ? 'You receive the Energy Brief as a member of CEII staff.' : `You receive this because you subscribed at centreforenergy.org. <a href="${unsubscribeUrl}" style="color:#ffffff">Unsubscribe</a> &nbsp; <a href="${SITE}/legal/privacy" style="color:#ffffff">Privacy</a>`}
</td></tr>`

  const html = (unsubscribeUrl: string, audience: Audience = 'subscriber') => shell({ title: subject, preheader, body: body + footer(unsubscribeUrl, audience) })

  const text = (unsubscribeUrl: string, audience: Audience = 'subscriber') => [
    `THE ENERGY BRIEF, No. ${issue}`, `${weekday} ${date}, Abuja`, '',
    ...(brent ? [`Brent crude: $${nf(brent.value, 2)} a barrel (${fmtShort(brent.date)})${brent.week != null ? `, ${signPct(brent.week)} on the week` : ''}`] : []),
    ...tiles.map((t) => `${t.name}: ${t.value} ${t.unit}${t.week != null ? `, ${signPct(t.week)} on the week` : ''}`), '',
    'THE LEAD', ...lead.map((s) => `- ${s.title} (${s.source})\n  ${storyHref(s)}`), '',
    ...(power.length ? ['EUROPEAN POWER TODAY (EUR/MWh)', ...powerRows.filter((p) => p).map((p) => `${p!.name}: ${nf(p!.avg, 0)}`), ''] : []),
    ...sections.flatMap((s) => [s.title.toUpperCase(), ...s.items.map((i) => `- ${i.title} (${i.source})\n  ${storyHref(i)}`), '']),
    ...(focus.length ? ['NIGERIA IN NUMBERS', ...focus.map((f) => `${f.label}: ${nf(f.ng!.value, f.d)}${f.suf} (${f.ng!.year})`), ''] : []),
    ...(events.length ? ['UPCOMING EVENTS', ...events.map((e) => `- ${e.title}, ${fmtDay(e.starts_at!)} ${fmtMon(e.starts_at!)}: ${SITE}/events/${e.slug}`), ''] : []),
    `Energy Terminal: ${SITE}/terminal`,
    audience === 'staff' ? 'You receive the Energy Brief as a member of CEII staff.' : `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n')

  return { subject, html, text, count: lead.length, issue }
}
