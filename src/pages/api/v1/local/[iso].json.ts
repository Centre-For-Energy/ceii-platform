import type { APIRoute } from 'astro'
import { getEntsoe, getFx, getIndicators, getNews, getRetailFuel } from '@/lib/data'
import { ZONES } from '@/lib/data/entsoe'
import { newsSlug, readArchive } from '@/lib/data/newsroom'
import { COUNTRIES, countryByIso, countryHref } from '@/lib/countries'
import { FX_PAIRS, fuelCountry, isAfrican } from '@/lib/markets'
import { isEnergy } from '@/lib/data/sources'
import { deskLinkSet } from '@/lib/desk'

/**
 * What the "For you" panel shows a visitor from one country: news about that
 * country (else its region, else the world, CEII Desk articles first) and the
 * local figures the site holds. Same answer for everyone in that country, so
 * it caches; the visitor's country is resolved separately by /api/geo.
 */
export const GET: APIRoute = async ({ params }) => {
  const c = countryByIso((params.iso ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))
  if (!c) return new Response(JSON.stringify({ error: 'Unknown country' }), { status: 404, headers: { 'Content-Type': 'application/json' } })

  const [news, fx, fuel, ent, wb] = await Promise.all([getNews(), getFx(), getRetailFuel(), getEntsoe(), getIndicators()])
  let desk = new Set<string>()
  try { desk = deskLinkSet() } catch { /* database not ready */ }
  // The live wire plus the archive's last two weeks: far more stories per country than the front page holds.
  const live = news.data?.items ?? []
  const seen = new Set(live.map((i) => i.link))
  const recent = (await readArchive().catch(() => [])).filter((i) => !seen.has(i.link) && Date.now() - Date.parse(i.publishedAt) < 14 * 86_400_000)
  const items = [...live, ...recent].filter((i) => isEnergy(i.title))
  // African readers fall back to the continent (the World Bank files North Africa under the Middle East).
  const africa = isAfrican(c.iso3)
  const neighbours = new Set(COUNTRIES.filter((x) => (africa ? isAfrican(x.iso3) : x.regionId === c.regionId)).map((x) => x.iso3))
  const REGION: Record<string, string> = {
    'Middle East, North Africa, Afghanistan & Pakistan': 'the Middle East', 'Europe & Central Asia': 'Europe and Central Asia',
    'East Asia & Pacific': 'East Asia and the Pacific', 'Latin America & Caribbean': 'Latin America and the Caribbean',
  }
  const regionName = africa ? 'Africa' : REGION[c.region] ?? c.region
  const pick = (pool: typeof items) => [...pool].sort((a, b) => Number(desk.has(b.link)) - Number(desk.has(a.link)) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, 4)
  let scope: 'country' | 'region' | 'world' = 'country'
  let stories = pick(items.filter((i) => i.countries?.includes(c.iso3)))
  if (stories.length < 2) {
    scope = 'region'
    const inRegion = items.filter((i) => i.countries?.some((x) => neighbours.has(x)))
    // Nigerian feeds dominate the African pool: other Africans see their neighbours' news first.
    const others = inRegion.filter((i) => i.countries?.some((x) => x !== 'NGA' && neighbours.has(x)))
    stories = pick(c.iso3 !== 'NGA' && others.length >= 2 ? others : inRegion)
  }
  if (stories.length < 2) { scope = 'world'; stories = pick(items) }

  const cur = c.currencies[0] ?? null
  const pair = cur ? FX_PAIRS.find((p) => p.base === 'USD' && p.quote === cur) : undefined
  const perUsd = cur && cur !== 'USD' ? fx.data?.usd?.[cur] ?? null : null

  const row = (fuel.data?.europe ?? []).map((r) => ({ ...r, f: fuelCountry(r.country) })).find((r) => r.f.iso3 === c.iso3)
  const zone = ZONES.find((z) => z.iso3 === c.iso3)
  const hours = (zone && ent.data?.[c.iso3]?.today?.hours?.filter((h): h is number => h != null)) || []
  const access = wb.data?.['EG.ELC.ACCS.ZS']?.series[c.iso3]?.at(-1) ?? null
  const renew = wb.data?.['EG.ELC.RNEW.ZS']?.series[c.iso3]?.at(-1) ?? null

  const body = {
    iso3: c.iso3, name: c.common, flag: c.flag, href: countryHref(c), region: regionName, scope,
    news: stories.map((s) => ({ title: s.title, href: `/news/${newsSlug(s)}`, source: s.source, at: s.publishedAt, desk: desk.has(s.link) })),
    currency: cur && perUsd ? { code: cur, perUsd, href: pair ? `/exchange-rates/${pair.slug}` : '/exchange-rates' } : null,
    fuel: row?.gasoline != null ? { petrolEurPerLitre: row.gasoline, href: `/fuel-prices/${row.f.slug}` } : c.iso3 === 'USA' && fuel.data?.usa.length ? { href: '/fuel-prices/united-states' } : null,
    power: hours.length ? { eurPerMwh: hours.reduce((a, b) => a + b, 0) / hours.length, href: `/electricity-prices/${c.slug}` } : null,
    access: access ? { value: access.value, year: access.year } : null,
    renewables: renew ? { value: renew.value, year: renew.year } : null,
  }
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })
}
