import type { APIRoute } from 'astro'
import { getEmber, getFx, getFxHistory, getIndicators, getIntl } from '@/lib/data'
import { countryEnergy } from '@/lib/data/intl'
import { read } from '@/lib/data/engine'
import { solarAt } from '@/lib/data/sources'
import { INDICATORS, MIX, REGIONS } from '@/lib/data/indicators'
import { countryByIso, countryHref } from '@/lib/countries'
import { memo } from '@/lib/respcache'

/** Everything the terminal's country pane needs for one economy (or a region / the world). */
export const GET: APIRoute = async ({ params }) => {
  const iso = (params.iso ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
  const c = countryByIso(iso)
  const region = REGIONS.find((r) => r.iso3 === iso)
  if (!c && !region) return new Response(JSON.stringify({ error: 'Unknown economy' }), { status: 404, headers: { 'Content-Type': 'application/json' } })
  const body = await memo(`country:${iso}`, 300_000, async () => JSON.stringify(await build(iso, c, region)))
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
}

async function build(iso: string, c: ReturnType<typeof countryByIso>, region: (typeof REGIONS)[number] | undefined) {

  const [wb, fx, fxh, intl, emb] = await Promise.all([getIndicators(), getFx(), getFxHistory(), getIntl(), getEmber()])
  const series = (code: string, k = iso) => wb.data?.[code]?.series[k] ?? []
  const last = (code: string, k = iso) => series(code, k).at(-1) ?? null
  const indicators = INDICATORS.map((d) => ({
    slug: d.slug, label: d.short, suffix: d.suffix, decimals: d.decimals, better: d.better, theme: d.theme,
    value: last(d.code), world: last(d.code, 'WLD'), region: c ? last(d.code, c.regionId) : null,
  })).filter((x) => x.value)
  const mix = MIX.map((m) => ({ label: m.label, color: m.color, ink: m.ink, value: last(m.code)?.value ?? 0, year: last(m.code)?.year ?? null })).filter((m) => m.value > 0)
  const cur = c?.currencies[0] ?? null
  const solar = c && c.capital && c.lat != null && c.lon != null ? (await read(solarAt(c.iso3, c.capital, c.lat, c.lon))).data : null

  const body = {
    iso3: iso,
    name: c?.common ?? region!.name,
    flag: c?.flag ?? '🌍',
    href: c ? countryHref(c) : '/countries',
    region: c?.region ?? null,
    income: c?.income ?? null,
    capital: c?.capital ?? null,
    indicators,
    mix,
    access: series('EG.ELC.ACCS.ZS').filter((o) => o.year >= 2000),
    co2: series('EN.GHG.CO2.PC.CE.AR5').filter((o) => o.year >= 2000),
    currency: cur ? { code: cur, perUsd: fx.data?.usd?.[cur] ?? null, history: fxh.data?.series[cur] ?? null } : null,
    plants: c?.plants ? { count: c.plants.count, mw: c.plants.mw, byFuel: c.plants.byFuel, top: c.plants.top.slice(0, 6) } : null,
    solar,
    energy: countryEnergy(intl.data, iso),
    power: emb.data ? { mix: emb.data.mix[iso] ?? null, intensity: emb.data.intensity[iso] ?? null, monthly: emb.data.monthly[iso] ?? null } : null,
  }
  return body
}
