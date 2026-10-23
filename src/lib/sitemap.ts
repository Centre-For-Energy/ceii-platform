/**
 * Every indexable URL, grouped into sections so Search Console reports
 * coverage per section. Last-modified dates come from the data or content
 * behind each page, never "today" by default: search engines ignore sitemaps
 * whose dates are always new.
 */
import { NAV, FOOTER_EXTRA } from './site'
import { SUB, TERMINAL, subUrl } from './fund'
import { getEvents, getFinance } from './data'
import { INDICATORS } from './data/indicators'
import { PLANS } from './transition'
import { COUNTRIES } from './countries'
import { listPublished, TYPE_LABEL } from './cms/content'
import { listDesk } from './desk'
import { newsSlug } from './data/newsroom'
import { FX_PAIRS, PRICES, RANKINGS, fuelCountry } from './markets'
import { getCrude, getEmber, getEntsoe, getFred, getFx, getIndicators, getIntl, getRetailFuel } from './data'
import { ZONES } from './data/entsoe'

export interface Entry { path: string; lastmod?: string; images?: string[] }
export const SECTIONS = ['pages', 'countries', 'markets', 'data', 'news', 'finance'] as const
export type Section = (typeof SECTIONS)[number]

const day = (iso?: string | null) => (iso ? iso.slice(0, 10) : undefined)
const REDIRECTED = new Set(['/about/team', '/intelligence', '/terminal'])
/** Paths another section lists; the pages section skips them so no URL is in two sitemaps. */
const OWNED = /^\/(countries|prices|exchange-rates|fuel-prices|electricity-prices|data|rankings)([/?#]|$)/
const SUB_ORIGINS = [SUB.fund.origin, SUB.finance.origin, TERMINAL.origin].map((o) => `${o.replace(/\/$/, '')}/`)

export async function sitemapSection(name: Section): Promise<Entry[]> {
  const out = new Map<string, Entry>()
  const add = (path: string, lastmod?: string, images?: string[]) => {
    const clean = path.split('#')[0]!.split('?')[0]!
    // Subdomain sites (same Search Console domain property) are listed with absolute URLs.
    if (!(clean.startsWith('/') || SUB_ORIGINS.some((o) => clean.startsWith(o))) || clean.endsWith('.xml') || REDIRECTED.has(clean) || out.has(clean)) return
    out.set(clean, { path: clean, lastmod, images })
  }
  if (name === 'pages') {
    const crude = await getCrude()
    add('/', day(crude.fetchedAt))
    add('/news')
    for (const g of NAV) for (const l of [g, ...g.links]) if (l.href.startsWith('/') && !OWNED.test(l.href)) add(l.href)
    for (const l of FOOTER_EXTRA.help) if (!OWNED.test(l.href)) add(l.href)
    for (const t of ['post', 'event', 'publication'] as const) {
      add(TYPE_LABEL[t].path)
      try { for (const i of listPublished(t, 1000)) add(`${TYPE_LABEL[t].path}/${i.slug}`, day(i.updated_at ?? i.published_at)) } catch { /* database not ready */ }
    }
    for (const p of PLANS) add(`/transition/${p.slug}`)
    for (const l of ['/fr', '/de', '/ar']) add(l, day(crude.fetchedAt))
    const ev = await getEvents()
    add('/events', day(ev.fetchedAt))
  }
  if (name === 'finance') {
    // finance., fund. and terminal. subdomains.
    const [fin, crude] = await Promise.all([getFinance(), getCrude()])
    const live = day(fin.fetchedAt)
    add(`${TERMINAL.origin}/`, day(crude.fetchedAt))
    for (const n of SUB.finance.nav) add(subUrl('finance', n.href), ['/', '/projects', '/countries'].includes(n.href) ? live : undefined)
    const slugs = new Set((fin.data?.projects ?? []).map((p) => p.iso3).filter(Boolean))
    for (const c of COUNTRIES) if (slugs.has(c.iso3)) add(subUrl('finance', `/countries/${c.slug}`), live)
    for (const n of SUB.fund.nav) add(subUrl('fund', n.href))
  }
  if (name === 'countries') {
    const [wb, intl, ember] = await Promise.all([getIndicators(), getIntl(), getEmber()])
    const lm = [wb.fetchedAt, intl.fetchedAt, ember.fetchedAt].filter(Boolean).sort().at(-1) ?? undefined
    add('/countries', day(lm))
    for (const c of COUNTRIES) add(`/countries/${c.slug}`, day(lm))
  }
  if (name === 'markets') {
    const [crude, fred, fx, fuel, intl, ember] = await Promise.all([getCrude(), getFred(), getFx(), getRetailFuel(), getIntl(), getEmber()])
    add('/prices', day(crude.fetchedAt))
    for (const p of PRICES) {
      const pts = p.source === 'eia' ? crude.data?.series.find((s) => s.id === p.id)?.points : fred.data?.find((c) => c.id === p.id)?.points
      add(`/prices/${p.slug}`, pts?.at(-1)?.date)
    }
    add('/exchange-rates', day(fx.data?.providerUpdatedAt))
    for (const p of FX_PAIRS) add(`/exchange-rates/${p.slug}`, day(fx.data?.providerUpdatedAt))
    add('/fuel-prices', day(fuel.fetchedAt))
    for (const r of fuel.data?.europe ?? []) add(`/fuel-prices/${fuelCountry(r.country).slug}`, day(fuel.fetchedAt))
    if (fuel.data?.usa.length) add('/fuel-prices/united-states', day(fuel.fetchedAt))
    const ent = await getEntsoe()
    add('/electricity-prices', day(ent.fetchedAt))
    for (const z of ZONES) { const c = COUNTRIES.find((x) => x.iso3 === z.iso3); if (c && ent.data?.[z.iso3]) add(`/electricity-prices/${c.slug}`, day(ent.fetchedAt)) }
    add('/rankings', day(intl.fetchedAt))
    for (const r of RANKINGS) add(`/rankings/${r.slug}`, day('eia' in r.from ? intl.fetchedAt : ember.fetchedAt))
  }
  if (name === 'data') {
    const wb = await getIndicators()
    add('/data', day(wb.fetchedAt))
    for (const i of INDICATORS) add(`/data/indicators/${i.slug}`, day(wb.data?.[i.code]?.lastUpdated ?? wb.fetchedAt))
  }
  if (name === 'news') {
    try {
      for (const d of listDesk(1000).filter((x) => x.status === 'published')) {
        const first = d.sources[0]
        add(`/news/${newsSlug({ title: first?.title ?? d.title, link: first?.url ?? '' })}`, day(d.published_at))
      }
    } catch { /* database not ready */ }
  }
  return [...out.values()]
}
