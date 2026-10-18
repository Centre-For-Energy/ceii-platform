/**
 * Country registry (217 economies) built by scripts/build-world.mjs from the
 * World Bank registry, mledoze/countries and WRI's Global Power Plant Database.
 */
import world from '@/data/world/countries.json'

export type Country = (typeof world.countries)[number]
export const COUNTRIES: Country[] = world.countries
export const ECONOMIES = new Set(COUNTRIES.map((c) => c.iso3))
const byIso = new Map(COUNTRIES.map((c) => [c.iso3, c]))
const bySlug = new Map(COUNTRIES.map((c) => [c.slug, c]))

export const countryByIso = (iso3: string) => byIso.get(iso3)
export const countryBySlug = (slug: string) => bySlug.get(slug)
export const countryHref = (c: Pick<Country, 'slug'>) => `/countries/${c.slug}`

export const REGION_ORDER = [
  'Sub-Saharan Africa', 'Middle East, North Africa, Afghanistan & Pakistan', 'Middle East & North Africa', 'Europe & Central Asia',
  'East Asia & Pacific', 'South Asia', 'Latin America & Caribbean', 'North America',
]

export function byRegion() {
  const groups = new Map<string, Country[]>()
  for (const c of COUNTRIES) groups.set(c.region, [...(groups.get(c.region) ?? []), c])
  return [...groups].sort((a, b) => {
    const ia = REGION_ORDER.indexOf(a[0]), ib = REGION_ORDER.indexOf(b[0])
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
}

/** World Bank region id for an economy's region aggregate. */
export const regionAggregate = (c: Country) => c.regionId

/** Countries named in a piece of text (whole-word match on common names). */
const NAME_RE = COUNTRIES
  .filter((c) => c.common.length > 3)
  .map((c) => ({ iso3: c.iso3, re: new RegExp(`\\b${c.common.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') }))
/** Place names that contain a country's name but are elsewhere: the Niger Delta and Niger State are in Nigeria. */
const NOT_THE_COUNTRY = /\bNiger (Delta|State|Deltans?)\b|\bNew Mexico\b|\bGuinea (worm|pig)s?\b/gi
export function countriesIn(text: string): string[] {
  const t = text.replace(NOT_THE_COUNTRY, (m) => (/^niger/i.test(m) ? 'Nigeria' : ' '))
  return NAME_RE.filter((n) => n.re.test(t)).map((n) => n.iso3).slice(0, 4)
}

export const GPPD_FUEL_COLOR: Record<string, string> = {
  Coal: '#4a4a46', Oil: '#8a5a44', Gas: '#d9702a', Nuclear: '#9b7fd1', Hydro: '#4f86e0',
  Solar: '#26a581', Wind: '#3fb6c4', Biomass: '#7a9a3a', Geothermal: '#c4553f', Waste: '#9fb8ad',
  Storage: '#b39ddb', Cogeneration: '#a1887f', Other: '#9fb8ad', 'Wave and Tidal': '#5fa8d3', Petcoke: '#6d5d4b',
}
