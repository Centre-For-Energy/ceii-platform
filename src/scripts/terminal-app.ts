/**
 * CEII Energy Terminal — client application.
 * All text from data is inserted with textContent; SVG markup is built only
 * from numbers. Polls /api/v1/terminal-pro.json every 60 s.
 */
import type { TerminalPro } from '@/lib/terminal-pro'

type Country = {
  iso3: string; name: string; flag: string; href: string; region: string | null; income: string | null; capital: string | null
  indicators: { slug: string; label: string; suffix: string; decimals: number; better: string; value: { year: number; value: number }; world: { value: number } | null }[]
  mix: { label: string; color: string; ink: string; value: number; year: number | null }[]
  access: { year: number; value: number }[]; co2: { year: number; value: number }[]
  currency: { code: string; perUsd: number | null; history: { date: string; value: number }[] | null } | null
  plants: { count: number; mw: number; byFuel: Record<string, number> } | null
  solar: { name: string; days: { date: string; kwhPerM2: number }[] } | null
  power: { mix: { year: number; total: number; share: Record<string, number>; clean: number; renewable: number } | null; intensity: { year: number; value: number } | null; monthly: { date: string; clean: number; intensity: number | null }[] | null } | null
  energy: { id: string; name: string; unit: string; decimals: number; year: number; value: number; rank: number | null; of: number | null; share: number | null; history: { year: number; value: number }[] }[]
}

const rootEl = document.querySelector<HTMLElement>('[data-tp]')
const raw = document.getElementById('tp-data')
if (rootEl && raw) {
  const root: HTMLElement = rootEl
  let D = JSON.parse(raw.textContent!) as TerminalPro
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!
  const el = (tag: string, cls?: string, text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
  /** A country label with its flag in its own (greyscale) element. */
  const named = (cls: string, flag: string | undefined, name: string) => { const e = el('span', cls); if (flag) { const f = el('span', 'flag', flag); f.setAttribute('aria-hidden', 'true'); e.append(f, ' ') } e.append(name); return e }
  const nf = (v: number, d = 2) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
  const pct = (a: number, b: number) => ((a - b) / b) * 100
  const compact = (v: number, d: number) => (v >= 10_000 ? new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(v) : nf(v, v >= 100 ? 0 : d))
  const sign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')
  const COUNTRY = new Map(D.countries.map(([iso, name, flag, region]) => [iso, { iso, name, flag, region }]))

  /* ── Line chart (numbers only in markup) ── */
  function lineChart(host: HTMLElement, values: number[], labels: string[], opts: { color?: string; fmt?: (v: number) => string; axes?: boolean } = {}) {
    const color = opts.color ?? '#f2852f'
    const W = 1000, H = 300, P = opts.axes ? 46 : 0
    if (values.length < 2) { host.replaceChildren(el('p', 'dim', 'No data')); return }
    const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo) * 0.08 || 1
    const y0 = lo - pad, y1 = hi + pad
    const x = (i: number) => (i / (values.length - 1)) * (W - P)
    const y = (v: number) => H - ((v - y0) / (y1 - y0)) * H
    const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
    const id = `g${Math.random().toString(36).slice(2, 7)}`
    const grid = opts.axes ? [0, 0.25, 0.5, 0.75, 1].map((t) => { const v = y0 + (y1 - y0) * t; return `<line x1="0" x2="${W - P}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,.06)"/><text x="${W - P + 8}" y="${y(v) + 4}" fill="#7f9e93" font-size="13" font-family="ui-monospace,monospace">${(opts.fmt ?? ((n: number) => nf(n)))(v)}</text>` }).join('') : ''
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${d}L${x(values.length - 1)},${H}L0,${H}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" class="ln"/><line class="xh" y1="0" y2="${H}" stroke="rgba(255,255,255,.4)" vector-effect="non-scaling-stroke" visibility="hidden"/><circle class="dot" r="5" fill="${color}" visibility="hidden"/></svg>`
    if (!opts.axes) return
    const svg = host.querySelector('svg')!
    const tip = el('div', 'ctip'); tip.hidden = true; host.append(tip)
    const xh = svg.querySelector<SVGLineElement>('.xh')!, dot = svg.querySelector<SVGCircleElement>('.dot')!
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect()
      const t = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width * ((W - P) / W))))
      const i = Math.round(t * (values.length - 1))
      xh.setAttribute('x1', String(x(i))); xh.setAttribute('x2', String(x(i))); xh.setAttribute('visibility', 'visible')
      dot.setAttribute('cx', String(x(i))); dot.setAttribute('cy', String(y(values[i]!))); dot.setAttribute('visibility', 'visible')
      tip.hidden = false; tip.textContent = `${labels[i]}  ${(opts.fmt ?? ((n: number) => nf(n)))(values[i]!)}`
      tip.style.left = `${(x(i) / W) * r.width}px`
    })
    svg.addEventListener('pointerleave', () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden') })
  }
  const spark = (values: number[], color: string) => {
    if (values.length < 2) return ''
    const lo = Math.min(...values), hi = Math.max(...values)
    const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(2)},${(28 - ((v - lo) / (hi - lo || 1)) * 26).toFixed(2)}`).join('')
    return `<svg class="sp" viewBox="0 0 100 30" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`
  }

  /* ── Benchmarks ── */
  let bench = 0, range = 260
  function renderBench() {
    const tabs = $('[data-bench-tabs]')
    tabs.replaceChildren(...D.benchmarks.map((b, i) => { const t = el('button', '', b.name); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(i === bench)); t.onclick = () => { bench = i; renderBench() }; return t }))
    const b = D.benchmarks[bench]
    if (!b) { $('[data-bench-last]').textContent = 'Feed not connected'; return }
    const pts = b.points.slice(-range)
    const last = pts.at(-1)!, prev = pts.at(-2)!, first = pts[0]!
    const chg = $('[data-bench-chg]'); const dd = last.value - prev.value
    chg.textContent = `${sign(dd)}${nf(Math.abs(dd))} (${sign(dd)}${nf(Math.abs(pct(last.value, prev.value)))}%)  ·  ${sign(last.value - first.value)}${nf(Math.abs(pct(last.value, first.value)))}% over range`
    chg.className = dd >= 0 ? 'up mono' : 'down mono'
    $('[data-bench-meta]').textContent = `${b.unit} · ${last.date} · U.S. EIA`
    const dp = last.value < 10 ? 3 : 2
    $('[data-bench-last]').textContent = `$${nf(last.value, dp)}`
    const link = $<HTMLAnchorElement>('[data-bench-link]')
    const slug = (JSON.parse(link.dataset.links ?? '{}') as Record<string, string>)[b.id]
    link.href = slug ? `/prices/${slug}` : '/prices'
    link.textContent = slug ? `${b.name}: history and analysis` : 'All prices'
    lineChart($('[data-bench-chart]'), pts.map((p) => p.value), pts.map((p) => p.date), { axes: true, fmt: (v) => `$${nf(v, dp)}` })
  }
  root.querySelectorAll<HTMLButtonElement>('[data-range]').forEach((btn) => btn.addEventListener('click', () => {
    range = Number(btn.dataset.range); root.querySelectorAll('[data-range]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn))); renderBench()
  }))

  /* ── Watchlist ── */
  function renderWatch(hl?: string) {
    $('[data-watch]').replaceChildren(...D.watch.map((w) => {
      const tr = el('tr'); if (w.code === hl) tr.classList.add('hl')
      tr.dataset.code = w.code
      const th = el('th'); th.setAttribute('scope', 'row'); th.append(el('b', '', `USD/${w.code}`))
      const h = w.hist
      const d1 = h.length > 1 ? pct(h.at(-1)!, h.at(-2)!) : null
      const m1 = h.length > 22 ? pct(h.at(-1)!, h.at(-22)!) : null
      // A rising USD/XXX means the currency weakened: show from the currency's point of view.
      const cell = (v: number | null) => { const td = el('td', `r mono ${v == null ? 'dim' : v > 0 ? 'down' : v < 0 ? 'up' : 'dim'}`, v == null ? '—' : `${sign(v)}${nf(Math.abs(v))}%`); return td }
      const sp = el('td'); sp.innerHTML = spark(h, '#f2852f')
      tr.append(th, el('td', 'r mono', nf(w.now!, w.now! < 10 ? 4 : 2)), cell(d1), cell(m1), sp)
      return tr
    }))
  }

  /* ── World map ── */
  const RAMP = ['#0e3a2d', '#1d5c45', '#2f7d5e', '#4fa07a', '#8fd0a8']
  let metric = 0
  function renderMap() {
    const m = D.metrics[metric]!
    const tabs = $('[data-metric-tabs]')
    tabs.replaceChildren(...D.metrics.map((x, i) => { const t = el('button', '', x.label); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(i === metric)); t.onclick = () => { metric = i; renderMap() }; return t }))
    const vals = (Object.values(m.values) as [number, number][]).map((v) => v[0]).sort((a, b) => a - b)
    const cuts = m.suffix.trim() === '%' ? [20, 40, 60, 80] : [0.2, 0.4, 0.6, 0.8].map((q) => vals[Math.floor(q * (vals.length - 1))]!)
    root.querySelectorAll<SVGPathElement>('.wmap path').forEach((p) => {
      const v = m.values[p.dataset.iso!] as [number, number] | undefined
      p.style.fill = v ? RAMP[cuts.filter((c) => v[0] > c).length]! : '#08241b'
    })
    const fmt = (v: number) => (Math.abs(v) >= 1000 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(v) : nf(v, m.decimals))
    // Highest and lowest economies for the selected metric.
    const ranked = (Object.entries(m.values) as [string, [number, number]][]).filter(([iso]) => COUNTRY.has(iso)).sort((a, b) => b[1][0] - a[1][0])
    const list = (title: string, rows: typeof ranked) => {
      const box = el('div'); box.append(el('h3', '', title))
      const ol = el('ol', 'ext')
      // When many economies share the extreme value (e.g. 100% access), say so rather than list them alphabetically.
      const edge = rows[0]?.[1][0]
      const tied = edge == null ? 0 : ranked.filter(([, [v]]) => v === edge).length
      if (tied > rows.length) { const li = el('li', 'tie'); li.append(el('span', '', `${tied} economies`), el('b', '', `${fmt(edge!)}${m.suffix}`)); ol.append(li); box.append(ol); return box }
      for (const [iso, [v, y]] of rows) { const c = COUNTRY.get(iso)!; const li = el('li'); li.title = `${c.name}: ${nf(v, m.decimals)}${m.suffix} in ${y}`; li.append(named('', c.flag, c.name), el('b', '', `${fmt(v)}${m.suffix}`)); li.addEventListener('click', () => loadCountry(iso)); ol.append(li) }
      box.append(ol); return box
    }
    $('[data-extremes]').replaceChildren(list("Highest", ranked.slice(0, 5)), list("Lowest", ranked.slice(-5).reverse()))
    $('[data-legend]').replaceChildren(...RAMP.map((c, i) => { const s = el('span'); const sw = el('i'); sw.style.background = c; s.append(sw, document.createTextNode(i === 0 ? `≤ ${fmt(cuts[0]!)}` : i === 4 ? `> ${fmt(cuts[3]!)}` : `${fmt(cuts[i - 1]!)}–${fmt(cuts[i]!)}`)); return s }))
  }
  const tip = $('.map-tip')
  root.querySelectorAll<SVGPathElement>('.wmap path').forEach((p) => {
    p.addEventListener('pointermove', (e) => {
      const m = D.metrics[metric]!, v = m.values[p.dataset.iso!] as [number, number] | undefined
      const c = COUNTRY.get(p.dataset.iso!)
      tip.textContent = `${c?.name ?? p.dataset.name}  ${v ? `${nf(v[0], m.decimals)}${m.suffix} (${v[1]})` : 'no data'}`
      const r = $('.map-wrap').getBoundingClientRect()
      tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`; tip.hidden = false
    })
    p.addEventListener('pointerleave', () => (tip.hidden = true))
    p.addEventListener('click', () => { if (COUNTRY.has(p.dataset.iso!)) loadCountry(p.dataset.iso!) })
  })

  /* ── Country pane ── */
  async function loadCountry(iso: string) {
    root.querySelectorAll('.wmap path.sel').forEach((x) => x.classList.remove('sel'))
    root.querySelector(`.wmap path[data-iso="${iso}"]`)?.classList.add('sel')
    const host = $('[data-country]')
    host.style.opacity = '0.5'
    try {
      const c = (await (await fetch(`/api/v1/country/${iso}.json`)).json()) as Country
      host.replaceChildren(renderCountry(c))
      // Remembered only with the visitor's consent to preference storage.
      try { if (/(?:^|;\s*)ceii_consent=v1\.[01]\.1\./.test(document.cookie)) localStorage.setItem('ceii-term-country', iso) } catch { /* ignore */ }
    } catch { host.replaceChildren(el('p', 'dim', 'Could not load this economy.')) }
    host.style.opacity = '1'
  }
  function renderCountry(c: Country) {
    const f = document.createDocumentFragment()
    const head = el('div', 'c-head'); head.append(el('span', 'c-flag flag', c.flag))
    const nm = el('div'); nm.append(el('div', 'c-name', c.name), el('div', 'dim', [c.region, c.income, c.capital && `Capital ${c.capital}`].filter(Boolean).join(' · ')))
    head.append(nm); f.append(head)
    const pick = ['electricity-access', 'renewable-electricity-share', 'co2-per-capita', 'power-consumption-per-capita', 'clean-cooking', 'gdp-per-capita']
    const kpis = el('div', 'c-kpis')
    for (const s of pick) {
      const k = c.indicators.find((x) => x.slug === s); if (!k) continue
      const box = el('div')
      const v = k.value.value
      box.append(el('span', '', k.label), el('b', '', `${Math.abs(v) >= 1e4 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(v) : nf(v, k.decimals)}${k.suffix}`), el('span', '', `${k.value.year}${k.world ? ` · world ${Math.abs(k.world.value) >= 1e4 ? new Intl.NumberFormat('en', { notation: 'compact' }).format(k.world.value) : nf(k.world.value, k.decimals)}${k.suffix}` : ''}`))
      kpis.append(box)
    }
    f.append(kpis)
    if (c.energy?.length) {
      const t = el('table', 'c-energy')
      const cap = el('caption', 'dim', 'Energy production and use, US EIA'); t.append(cap)
      for (const e of c.energy) {
        const tr = el('tr')
        const th = el('th', '', e.name); th.setAttribute('scope', 'row')
        const v = el('td', 'mono', `${compact(e.value, e.decimals)} ${e.unit}`)
        const meta = el('td', 'mono dim', `${e.year}${e.rank ? `  #${e.rank}/${e.of}` : ''}`)
        const sp = el('td'); sp.innerHTML = spark(e.history.map((h) => h.value), '#4fa07a')
        tr.append(th, v, meta, sp); t.append(tr)
      }
      f.append(t)
    }
    const pw = c.power
    if (pw?.mix) {
      // Text colour per segment chosen for at least 4.5:1 contrast.
      const COL: Record<string, [string, string]> = { Coal: ['#5b5b5b', '#fff'], Gas: ['#e8692c', '#04121b'], 'Other fossil': ['#8a6d5a', '#fff'], Nuclear: ['#9b7fd1', '#04121b'], Hydro: ['#2f74c0', '#fff'], Wind: ['#5fb3d9', '#04121b'], Solar: ['#f5c445', '#2a2000'], Bioenergy: ['#5f9e4c', '#04121b'], 'Other renewables': ['#7fc7a0', '#04121b'] }
      f.append(el('div', 'dim', `Power generation ${pw.mix.year}: ${nf(pw.mix.total, 1)} TWh · ${nf(pw.mix.clean, 0)}% clean${pw.intensity ? ` · ${nf(pw.intensity.value, 0)} gCO₂/kWh` : ''} (Ember)`))
      const bar = el('div', 'mixbar')
      const parts = Object.entries(pw.mix.share).filter(([, v]) => v > 0.2).sort((a, b) => b[1] - a[1])
      for (const [k, v] of parts) { const sp = el('span', '', v >= 9 ? `${Math.round(v)}%` : ''); sp.style.flex = String(v); sp.style.background = COL[k]?.[0] ?? '#777'; sp.style.color = COL[k]?.[1] ?? '#fff'; sp.title = `${k}: ${nf(v, 1)}%`; bar.append(sp) }
      f.append(bar, el('div', 'dim', parts.map(([k, v]) => `${k} ${v < 0.5 ? '<1' : nf(v, 0)}%`).join('  ·  ')))
      if (pw.monthly && pw.monthly.length > 3) {
        const m = el('div', 'c-mini'); const lastM = pw.monthly.at(-1)!
        m.append(el('span', 'dim', `Clean share by month, to ${lastM.date}: ${nf(lastM.clean, 1)}%`))
        const h = el('div'); h.innerHTML = spark(pw.monthly.map((x) => x.clean), '#3ecf8e'); m.append(h); f.append(m)
      }
    } else if (c.mix.length) {
      f.append(el('div', 'dim', `Electricity mix ${c.mix[0]?.year ?? ''}`))
      const bar = el('div', 'mixbar')
      for (const m of c.mix) { const s = el('span', '', m.value >= 9 ? `${Math.round(m.value)}%` : ''); s.style.flex = String(m.value); s.style.background = m.color; s.style.color = m.ink; s.title = `${m.label}: ${nf(m.value, 1)}%`; bar.append(s) }
      f.append(bar)
      f.append(el('div', 'dim', c.mix.map((m) => `${m.label} ${m.value < 0.5 ? '<1' : nf(m.value, 0)}%`).join('  ·  ')))
    }
    const row = el('div', 'c-row')
    const mini = (title: string, pts: { value: number }[], color: string, suffix: string) => {
      const m = el('div', 'c-mini'); const last = pts.at(-1)
      m.append(el('span', 'dim', `${title}${last ? `  ${nf(last.value, suffix === '%' ? 1 : 2)}${suffix}` : ''}`))
      const holder = el('div'); holder.innerHTML = spark(pts.map((p) => p.value), color); m.append(holder); return m
    }
    if (c.access.length > 1) row.append(mini('Electricity access', c.access, '#3ecf8e', '%'))
    if (c.co2.length > 1) row.append(mini('CO₂ per person', c.co2, '#ff7a59', ' t'))
    if (c.currency?.history?.length) row.append(mini(`USD/${c.currency.code}`, c.currency.history.slice(-260), '#f2852f', ''))
    else if (c.currency?.perUsd) { const m = el('div', 'c-mini'); m.append(el('span', 'dim', `USD/${c.currency.code}`), el('b', 'mono', nf(c.currency.perUsd, c.currency.perUsd < 10 ? 4 : 2))); row.append(m) }
    if (c.solar) { const m = el('div', 'c-mini'); m.append(el('span', 'dim', `Sun in ${c.solar.name} today`), el('b', 'mono', `${nf(c.solar.days[0]!.kwhPerM2, 1)} kWh/m²`)); row.append(m) }
    f.append(row)
    if (c.plants) f.append(el('div', 'dim', `${nf(c.plants.count, 0)} power plants, ${nf(c.plants.mw / 1000, 1)} GW recorded (WRI GPPD 2021): ${Object.entries(c.plants.byFuel).slice(0, 4).map(([k, v]) => `${k} ${v >= 1000 ? `${nf(v / 1000, 1)} GW` : `${nf(v, 0)} MW`}`).join(', ')}`))
    const a = el('a', 'c-link', `Open the full ${c.name} profile →`) as HTMLAnchorElement; a.href = c.href; f.append(a)
    return f
  }

  /* ── Wire ── */
  const TOPICS = ['all', 'power', 'oil', 'gas', 'renewables', 'policy', 'markets']
  let topic = 'all'
  let seen = new Set(D.wire.map((w) => w.href))
  const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'now' : m < 60 ? `${m}m` : m < 2880 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d` }
  function renderWire(fresh = new Set<string>()) {
    $('[data-wire-tabs]').replaceChildren(...TOPICS.map((t) => { const b = el('button', '', t[0]!.toUpperCase() + t.slice(1)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t === topic)); b.onclick = () => { topic = t; renderWire() }; return b }))
    $('[data-wire]').replaceChildren(...D.wire.filter((w) => topic === 'all' || w.topic === topic).map((w) => {
      const li = el('li'); if (fresh.has(w.href)) li.classList.add('fresh')
      const a = el('a', '', w.t) as HTMLAnchorElement; a.href = w.href
      if (w.desk) a.prepend(el('span', 'dk', 'CEII'))
      const c = w.c ? COUNTRY.get(w.c) : null
      li.append(el('span', 'dim mono', ago(w.at)), a, named('src', c?.flag, w.s))
      return li
    }))
  }

  /* ── World producers ── */
  let prod = 0
  function renderProd() {
    const P = D.producers
    if (!P.length) { $('[data-prod]').replaceChildren(el('li', 'dim', 'Statistics not connected')); return }
    prod = Math.min(prod, P.length - 1)
    $('[data-prod-tabs]').replaceChildren(...P.map((p, i) => { const t = el('button', '', ({ oil: 'Oil', gas: 'Gas', coal: 'Coal', power: 'Power', renew: 'Renewables' } as Record<string, string>)[p.id] ?? p.name); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(i === prod)); t.onclick = () => { prod = i; renderProd() }; return t }))
    const p = P[prod]!
    const max = p.top[0]?.value ?? 1
    const row = (r: (typeof p.top)[number], gap = false) => {
      const c = COUNTRY.get(r.iso3)
      const li = el('li'); if (r.iso3 === 'NGA') li.classList.add('ng'); if (gap) li.classList.add('gap')
      li.title = `${c?.name ?? r.iso3}: ${nf(r.value, p.decimals)} ${p.unit} in ${r.year}`
      const bar = el('span', 'bar'); const i = el('i'); i.style.width = `${Math.max(1, (r.value / max) * 100)}%`; bar.append(i)
      li.append(el('span', 'rk', String(r.rank)), named('nm', c?.flag, c?.name ?? r.iso3), bar, el('b', '', compact(r.value, p.decimals)), el('span', 'sh', r.share != null ? `${nf(r.share, 1)}%` : ''))
      li.addEventListener('click', () => loadCountry(r.iso3))
      return li
    }
    $('[data-prod]').replaceChildren(...p.top.map((r) => row(r)), ...(p.nga ? [row(p.nga, true)] : []))
    const years = [...new Set(p.top.map((r) => r.year))].sort()
    $('[data-prod-note]').textContent = `${p.name}, ${p.unit}; share of world total. Latest reported year (${years.length > 1 ? `${years[0]}–${years.at(-1)}` : years[0]}). ${p.count} countries report. Source: US EIA.`
  }

  /* ── US fundamentals ── */
  function renderFund() {
    $('[data-fund]').replaceChildren(...D.weekly.map((w) => {
      const tr = el('tr')
      const th = el('th'); th.setAttribute('scope', 'row'); th.append(document.createTextNode(w.name), el('small', '', `${w.unit} · ${w.date}`))
      const ch = w.change
      const td = el('td', `r mono ${ch == null || ch === 0 ? 'dim' : ch > 0 ? 'up' : 'down'}`, ch == null ? '—' : `${ch > 0 ? '▲' : ch < 0 ? '▼' : ''} ${nf(Math.abs(ch), w.decimals)}`)
      const sp = el('td'); sp.innerHTML = spark(w.spark, '#4fa07a')
      tr.append(th, el('td', 'r mono', nf(w.value, w.decimals)), td, sp)
      return tr
    }))
  }

  /* ── Release calendar ── */
  function renderCal() {
    const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Africa/Lagos' }).format(new Date(iso))
    $('[data-cal]').replaceChildren(...D.calendar.map((c) => {
      const li = el('li', c.kind === 'ceii' ? 'ceii' : '')
      if (Date.parse(c.at) - Date.now() < 86_400_000) li.classList.add('soon')
      const t = el('time'); t.setAttribute('datetime', c.at); t.append(el('b', '', fmt(c.at, { weekday: 'short', day: 'numeric' })), document.createTextNode(fmt(c.at, { hour: '2-digit', minute: '2-digit' })))
      const a = el('a', '', c.title) as HTMLAnchorElement; a.href = c.href; if (/^https?:/.test(c.href)) { a.target = '_blank'; a.rel = 'noopener' }
      const d = el('div'); d.append(a, el('span', 'who', c.who))
      li.append(t, d)
      return li
    }))
  }

  /* ── Signals ── */
  function renderSig() {
    $('[data-sig]').replaceChildren(...D.signals.map((g) => {
      const li = el('li')
      const a = Math.abs(g.z)
      const d = el('div'); d.append(document.createTextNode(g.label), el('small', '', `${g.group} · ${g.period} to ${g.asOf}`))
      const ch = el('span', `mono ${g.change > 0 ? 'up' : g.change < 0 ? 'down' : 'dim'}`, `${sign(g.change)}${nf(Math.abs(g.change), 2)}${g.unit === '%' ? '%' : ''}`)
      li.append(d, ch, el('span', `z ${a >= 2 ? 'hi' : a >= 1 ? 'mid' : 'lo'}`, `${nf(a, 1)}σ`))
      return li
    }))
  }

  /* ── Commodities ── */
  function renderComm() {
    const pc = (v: number | null) => el('td', `r mono ${v == null ? 'dim' : v > 0 ? 'up' : v < 0 ? 'down' : 'dim'}`, v == null ? '—' : `${sign(v)}${nf(Math.abs(v), 1)}%`)
    $('[data-comm]').replaceChildren(...D.commodities.map((c) => {
      const tr = el('tr'); tr.dataset.id = c.id
      const th = el('th'); th.setAttribute('scope', 'row'); th.append(document.createTextNode(c.name), el('small', '', `${c.unit} · ${c.date.slice(0, 7)}`))
      const sp = el('td'); sp.innerHTML = spark(c.spark, '#f2852f')
      tr.append(th, el('td', 'r mono', compact(c.value, c.decimals)), pc(c.mom), pc(c.yoy), sp)
      return tr
    }))
  }

  /* ── Equities ── */
  function renderEq() {
    $('[data-eq-at]').textContent = D.equitiesAt ? `Daily close · ${new Date(D.equitiesAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''
    $('[data-eq]').replaceChildren(...D.equities.map((q) => {
      const tr = el('tr')
      const td = el('td'); td.append(document.createTextNode(q.name), el('small', '', `${q.symbol.split(':')[0]} · ${q.group}`))
      tr.append(td, el('td', 'r mono', `${q.currency === 'USD' ? '$' : ''}${nf(q.price)}${q.currency && q.currency !== 'USD' ? ` ${q.currency}` : ''}`), el('td', `r mono ${q.changePct > 0 ? 'up' : q.changePct < 0 ? 'down' : 'dim'}`, `${sign(q.changePct)}${nf(Math.abs(q.changePct))}%`))
      return tr
    }))
  }

  /* ── Pump prices ── */
  function renderPump() {
    const P = D.pump, host = $('[data-pump]')
    if (!P) { host.replaceChildren(el('p', 'dim', 'Not connected')); return }
    $('[data-pump-at]').textContent = 'Petrol · weekly'
    const row = (name: string, v: string) => { const p = el('p'); p.append(el('span', '', name), el('b', '', v)); return p }
    const hi = el('div'); hi.append(el('h3', '', 'Europe, highest (€/litre)'), ...P.europe.slice(0, 4).map((e) => row(e.country, nf(e.gasoline!, 2))))
    const lo = el('div'); lo.append(el('h3', '', 'Europe, lowest (€/litre)'), ...P.europe.slice(-4).reverse().map((e) => row(e.country, nf(e.gasoline!, 2))))
    const us = el('div', 'us'); if (P.usAvg) us.append(row('United States, average of states (US$/gallon)', `${nf(P.usAvg, 2)}${P.usDieselAvg ? ` · diesel ${nf(P.usDieselAvg, 2)}` : ''}`))
    host.replaceChildren(hi, lo, us)
  }

  /* ── World + sun ── */
  function renderSide() {
    $('[data-world]').replaceChildren(...D.world.map((w) => { const li = el('li'); li.append(el('span', '', `${w.label} (${w.v!.year})`), el('b', '', `${nf(w.v!.value, w.decimals)}${w.suffix}`)); return li }))
    const sun = [...D.solar].map((s) => ({ ...s, today: s.week[0] ?? 0 })).sort((a, b) => b.today - a.today).slice(0, 12)
    $('[data-sun]').replaceChildren(...sun.map((s) => { const li = el('li'); const bar = el('span', 'bar'); const i = el('i'); i.style.width = `${Math.min(100, (s.today / 8) * 100)}%`; bar.append(i); li.append(el('span', '', s.city), bar, el('b', '', nf(s.today, 1))); return li }))
    $('[data-status]').replaceChildren(...Object.entries(D.status).map(([k, v]) => { const p = el('span', 'pill'); p.dataset.s = v; p.append(document.createTextNode(`${k.toUpperCase()} `), el('b', '', v === 'live' ? 'LIVE' : v === 'stale' ? 'LAST' : 'OFF')); return p }))
  }

  /* ── Command bar with autocomplete ── */
  const input = $<HTMLInputElement>('#tp-cmd-in'), list = $('#tp-suggest')
  const ALIAS: Record<string, string> = { RBRTE: 'brent', RWTC: 'wti', RNGWHHD: 'henry hub', EER_EPMRU_PF4_Y35NY_DPG: 'gasoline', EER_EPD2DXL0_PF4_RGC_DPG: 'diesel', EER_EPJK_PF4_RGC_DPG: 'jet fuel', EER_EPD2F_PF4_Y35NY_DPG: 'heating oil', EER_EPLLPA_PF4_Y44MB_DPG: 'propane' }
  const BENCH: Record<string, number> = Object.fromEntries(D.benchmarks.map((b, i) => [ALIAS[b.id] ?? b.name.toLowerCase(), i]))
  if (BENCH['henry hub'] != null) BENCH.gas = BENCH['henry hub']
  const PROD: Record<string, string> = { oil: 'oil', 'oil producers': 'oil', 'gas producers': 'gas', coal: 'coal', power: 'power', electricity: 'power', renewables: 'renew' }
  const PAGES: Record<string, string> = { news: '/news', map: '/intelligence/power', data: '/data', countries: '/countries', transition: '/transition', about: '/about', prices: '/prices', rankings: '/rankings', rates: '/exchange-rates', 'fuel prices': '/fuel-prices' }
  let opts: { label: string; run: () => void }[] = [], sel = 0
  const suggest = () => {
    const q = input.value.trim().toLowerCase()
    opts = []
    if (q) {
      for (const [k, i] of Object.entries(BENCH)) if (k.startsWith(q)) opts.push({ label: `Chart ${D.benchmarks[i]?.name ?? k}`, run: () => { bench = i; renderBench() } })
      for (const w of D.watch) if (w.code.toLowerCase().startsWith(q) || w.name.toLowerCase().includes(q)) opts.push({ label: `USD/${w.code} — ${w.name}`, run: () => { renderWatch(w.code); root.querySelector(`tr[data-code="${w.code}"]`)?.scrollIntoView({ block: 'nearest' }) } })
      for (const [k, id] of Object.entries(PROD)) if (k.startsWith(q) && q.length > 1) { const i = D.producers.findIndex((p) => p.id === id); if (i >= 0) opts.push({ label: `League table: ${D.producers[i]!.name}`, run: () => { prod = i; renderProd(); $('.p-prod').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } }) }
      for (const c of D.commodities) if (q.length > 1 && c.name.toLowerCase().includes(q)) opts.push({ label: `Commodity: ${c.name}`, run: () => { const r = root.querySelector<HTMLElement>(`[data-comm] tr[data-id="${c.id}"]`); r?.scrollIntoView({ block: 'center', behavior: 'smooth' }); r?.classList.add('hl'); setTimeout(() => r?.classList.remove('hl'), 2000) } })
      if (q.length > 2 && ('power prices'.startsWith(q) || 'electricity prices'.startsWith(q) || q === 'heatmap')) opts.push({ label: 'European power, hour by hour', run: () => { const p = $('.p-power'); p.scrollIntoView({ block: 'center', behavior: 'smooth' }); p.classList.add('tick-up') } })
      const m = /^(.+?)\s+(power|electricity)$/.exec(q)
      if (m) for (const z of D.power) if (z.name.toLowerCase().startsWith(m[1]!)) opts.push({ label: `Electricity prices: ${z.name}`, run: () => (location.href = `/electricity-prices/${z.slug}`) })
      if ('signals'.startsWith(q) && q.length > 2) opts.push({ label: 'Show signals', run: () => $('.p-sig').scrollIntoView({ block: 'center', behavior: 'smooth' }) })
      if ('world'.startsWith(q)) opts.push({ label: 'World totals', run: () => loadCountry('WLD') })
      for (const c of COUNTRY.values()) if (c.name.toLowerCase().includes(q) || c.iso.toLowerCase() === q) opts.push({ label: c.name, run: () => loadCountry(c.iso) })
      for (const [k, href] of Object.entries(PAGES)) if (k.startsWith(q)) opts.push({ label: `Open ${k}`, run: () => (location.href = href) })
      if ('help'.startsWith(q)) opts.push({ label: 'Show commands', run: () => help.showModal() })
    }
    opts = opts.slice(0, 8); sel = 0
    list.replaceChildren(...opts.map((o, i) => { const li = el('li', '', o.label); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === sel)); li.onmousedown = (e) => { e.preventDefault(); choose(i) }; return li }))
    list.hidden = !opts.length
  }
  const choose = (i: number) => { opts[i]?.run(); input.value = ''; list.hidden = true; input.blur() }
  input.addEventListener('input', suggest)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % Math.max(1, opts.length); list.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === sel))) }
    if (e.key === 'Escape') { list.hidden = true; input.blur() }
  })
  $('[data-cmd]').addEventListener('submit', (e) => { e.preventDefault(); if (opts.length) choose(sel) })
  input.addEventListener('blur', () => setTimeout(() => (list.hidden = true), 150))

  /* ── Keyboard, help, full screen, clocks ── */
  const help = $<HTMLDialogElement>('[data-help-dlg]')
  $('[data-help]').addEventListener('click', () => help.showModal())
  const fs = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.())
  $('[data-fs]').addEventListener('click', fs)
  document.addEventListener('keydown', (e) => {
    const typing = (e.target as HTMLElement).matches?.('input, textarea, select')
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.focus(); return }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === '/') { e.preventDefault(); input.focus() }
    else if (/^[1-8]$/.test(e.key) && Number(e.key) <= D.benchmarks.length) { bench = Number(e.key) - 1; renderBench() }
    else if (e.key.toLowerCase() === 'm') { metric = (metric + 1) % D.metrics.length; renderMap() }
    else if (e.key.toLowerCase() === 'f') fs()
    else if (e.key === '?') help.showModal()
  })
  const clocks = root.querySelectorAll<HTMLTimeElement>('time[data-tz]')
  const tick = () => clocks.forEach((t) => (t.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: t.dataset.tz }).format(new Date())))
  tick(); setInterval(tick, 1000)

  /* ── Live refresh ── */
  let left = 60
  const cd = $('[data-countdown]')
  setInterval(async () => {
    left -= 1
    if (left > 0) { cd.textContent = String(left); return }
    left = 60; cd.textContent = '…'
    if (document.hidden) return
    try {
      const next = (await (await fetch('/api/v1/terminal-pro.json')).json()) as TerminalPro
      const fresh = new Set(next.wire.map((w) => w.href).filter((h) => !seen.has(h)))
      seen = new Set(next.wire.map((w) => w.href))
      D = next
      const before = snapshot()
      renderBench(); renderWatch(); renderMap(); renderWire(fresh); renderSide(); renderProd(); renderFund(); renderCal(); renderSig(); renderComm(); renderEq(); renderPump(); renderBrief(); renderPower()
      // A background refresh redraws bars in place rather than growing them again
      // (marked before anything forces a style pass, so the animation never starts).
      root.querySelectorAll('.bar i, .mixbar, .heat .cell').forEach((b) => b.classList.add('still'))
      flashChanges(before)
    } catch { /* keep the last good view */ }
    cd.textContent = String(left)
  }, 1000)

  /* ── The day in brief: sentences the server computed from the data on screen ── */
  function renderBrief() {
    $('[data-brief]').replaceChildren(...D.brief.map((b) => { const li = el('li'); const a = el('a', '', b.text) as HTMLAnchorElement; a.href = b.href; li.append(a); return li }))
  }

  /* ── European power heatmap: rows are countries (cheapest first), columns are hours (CET) ── */
  function renderPower() {
    const host = $('[data-heat]'), P = D.power
    if (!P.length) { host.replaceChildren(el('p', 'dim', 'European power prices are not available right now.')); $('[data-heat-legend]').replaceChildren(); return }
    const all = P.flatMap((z) => z.hours.filter((v): v is number => v != null))
    const sorted = [...all].sort((a, b) => a - b)
    // Stretch the scale over the day's real spread (3rd to 97th percentile) so one spike
    // or a floor of similar prices doesn't wash everything into one shade.
    const q = (p: number) => sorted[Math.floor(p * (sorted.length - 1))] ?? 0
    const top = q(0.97), bottom = Math.max(0, Math.min(q(0.03), top - 1))
    const minNeg = Math.min(0, sorted[0] ?? 0)
    const fill = (v: number) => v < 0
      ? `rgb(59 130 196 / ${(0.35 + 0.65 * Math.min(1, v / (minNeg || -1))).toFixed(2)})`
      : `rgb(242 133 47 / ${(0.06 + 0.94 * Math.min(1, Math.max(0, (v - bottom) / (top - bottom)))).toFixed(2)})`
    $('[data-power-meta]').textContent = `${P[0]!.date} · ${P.length} countries · €/MWh`
    const hdr = el('div', 'row hdr'); hdr.setAttribute('aria-hidden', 'true')
    hdr.append(el('span', '', ''), ...Array.from({ length: 24 }, (_, h) => el('span', '', h % 6 === 0 ? String(h).padStart(2, '0') : '')), el('span', '', 'Avg'), el('span', 'tmrh', 'Tmrw'))
    const rows = P.map((z, r) => {
      const row = el('a', 'row') as HTMLAnchorElement
      row.href = `/electricity-prices/${z.slug}`
      row.setAttribute('aria-label', `${z.name}: average €${nf(z.today.avg, 0)} per MWh today, lowest €${nf(z.today.lo.v, 0)} at ${String(z.today.lo.h).padStart(2, '0')}:00, highest €${nf(z.today.hi.v, 0)} at ${String(z.today.hi.h).padStart(2, '0')}:00${z.tomorrow != null ? `; tomorrow €${nf(z.tomorrow, 0)}` : ''}`)
      row.append(el('span', 'nm', z.name))
      // The label carries the figures for assistive technology; the coloured cells are decorative.
      z.hours.forEach((v, c) => {
        const cell = el('span', 'cell')
        cell.style.setProperty('--r', String(r)); cell.style.setProperty('--c', String(c))
        cell.style.background = v == null ? 'transparent' : fill(v)
        if (v != null) cell.title = `${z.name}, ${String(c).padStart(2, '0')}:00 CET: €${nf(v, 2)}/MWh`
        row.append(cell)
      })
      row.append(el('span', 'avg', nf(z.today.avg, 0)), el('span', 'tmr', z.tomorrow != null ? nf(z.tomorrow, 0) : '–'))
      return row
    })
    host.replaceChildren(hdr, ...rows)
    const legend = $('[data-heat-legend]')
    const ramp = el('span', 'ramp')
    ramp.style.background = `linear-gradient(90deg, ${fill(bottom)}, ${fill(top)})`
    legend.replaceChildren(el('span', '', `€${nf(bottom, 0)} or less`), ramp, el('span', '', `€${nf(top, 0)}+`), ...(minNeg < 0 ? [el('span', 'neg'), el('span', '', 'below zero')] : []))
  }

  /* ── Change flashes: a value that moves on refresh briefly lights green or red ── */
  const ROWS = '[data-watch] tr, [data-fund] tr, [data-comm] tr, [data-eq] tr'
  const keyOf = (tr: Element) => `${tr.parentElement!.getAttributeNames().join()}|${tr.children[0]?.textContent}`
  const num = (t: string | null | undefined) => Number.parseFloat((t ?? '').replace(/[^0-9.-]/g, ''))
  function snapshot() {
    const m = new Map<string, number>()
    root.querySelectorAll(ROWS).forEach((tr) => m.set(keyOf(tr), num(tr.children[1]?.textContent)))
    m.set(`bench|${bench}`, num($('[data-bench-last]').textContent))
    return m
  }
  function flashChanges(before: Map<string, number>) {
    const mark = (cell: Element | undefined | null, was: number | undefined) => {
      if (!cell || was == null || Number.isNaN(was)) return
      const now = num(cell.textContent)
      if (Number.isNaN(now) || now === was) return
      cell.classList.remove('tick-up', 'tick-down'); void (cell as HTMLElement).offsetWidth
      cell.classList.add(now > was ? 'tick-up' : 'tick-down')
    }
    root.querySelectorAll(ROWS).forEach((tr) => mark(tr.children[1], before.get(keyOf(tr))))
    mark($('[data-bench-last]'), before.get(`bench|${bench}`))
  }

  /* ── Boot ── */
  const cmdIn = $<HTMLInputElement>('#tp-cmd-in')
  if (matchMedia('(max-width: 40rem)').matches && cmdIn.dataset.short) cmdIn.placeholder = cmdIn.dataset.short
  root.querySelectorAll<HTMLElement>('.tp-grid > .pane').forEach((p, i) => p.style.setProperty('--n', String(i)))
  renderBench(); renderWatch(); renderMap(); renderWire(); renderSide(); renderProd(); renderFund(); renderCal(); renderSig(); renderComm(); renderEq(); renderPump(); renderBrief(); renderPower()
  const saved = (() => { try { return localStorage.getItem('ceii-term-country') } catch { return null } })()
  if (saved) loadCountry(saved)
  else {
    // Share the consent banner's location lookup rather than asking twice.
    const w = window as unknown as { ceiiGeo?: Promise<{ iso3?: string | null }> }
    ;(w.ceiiGeo ?? fetch('/api/geo').then((r) => r.json())).then((g) => loadCountry(g.iso3 ?? 'NGA')).catch(() => loadCountry('NGA'))
  }
}
