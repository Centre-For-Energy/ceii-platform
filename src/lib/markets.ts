/**
 * Definitions and statistics behind the public market pages:
 * /prices, /rankings, /exchange-rates and /fuel-prices.
 *
 * Every figure on those pages is computed here from data the platform has
 * retrieved from its sources; descriptions are factual background only.
 */
import { COUNTRIES, countryByIso } from './countries'
import { ranking as intlRanking } from './data/intl'
import type { IntlSeries } from './data/sources'
import type { EmberData } from './data/extra'

export type Point = { date: string; value: number }

/* ── Commodity and fuel benchmarks ─────────────────────────────────── */

export interface PriceDef {
  slug: string
  /** Series id in the crude (EIA, daily) or fred (IMF, monthly) source. */
  id: string
  source: 'eia' | 'imf'
  name: string
  /** Page title: what people search for. */
  title: string
  unit: string
  /** Display unit for one quantity, used in sentences. */
  per: 'barrel' | 'MMBtu' | 'gallon' | 'tonne' | 'lb'
  decimals: number
  group: 'Crude oil' | 'Natural gas' | 'Refined products' | 'Coal and uranium' | 'Transition metals'
  about: string
  matters: string
  /** Words that mark a news headline as relevant. */
  keywords: RegExp
}

export const PRICES: PriceDef[] = [
  {
    slug: 'brent-crude-oil', id: 'RBRTE', source: 'eia', name: 'Brent', title: 'Brent crude oil price', unit: 'US$ per barrel', per: 'barrel', decimals: 2, group: 'Crude oil',
    about: 'Brent is the spot price of light, sweet crude oil from the North Sea. It is the reference price for most of the crude oil traded internationally, including West African grades.',
    matters: 'Nigeria’s export grades, such as Bonny Light and Forcados, are sold at a premium or discount to Brent, so Brent drives the country’s oil revenue, its budget arithmetic and the foreign exchange that reaches the naira market.',
    keywords: /\b(brent|crude|oil price|opec)/i,
  },
  {
    slug: 'wti-crude-oil', id: 'RWTC', source: 'eia', name: 'WTI', title: 'WTI crude oil price', unit: 'US$ per barrel', per: 'barrel', decimals: 2, group: 'Crude oil',
    about: 'West Texas Intermediate (WTI) is the spot price of US light, sweet crude delivered at Cushing, Oklahoma, and the main benchmark for oil produced in the United States.',
    matters: 'The gap between WTI and Brent shows how much US crude competes with other light grades, including Nigerian crude, in Europe and Asia.',
    keywords: /\b(wti|crude|oil price|shale)/i,
  },
  {
    slug: 'henry-hub-natural-gas', id: 'RNGWHHD', source: 'eia', name: 'Henry Hub', title: 'Henry Hub natural gas price', unit: 'US$ per MMBtu', per: 'MMBtu', decimals: 2, group: 'Natural gas',
    about: 'Henry Hub is the spot price of natural gas at the Henry Hub pipeline interchange in Louisiana, the benchmark for gas traded in North America and for US liquefied natural gas (LNG) export contracts.',
    matters: 'US LNG priced off Henry Hub competes with Nigerian LNG for buyers in Europe and Asia, so the spread between Henry Hub and European or Asian gas prices shapes Nigeria’s gas export prospects.',
    keywords: /\b(natural gas|henry hub|lng|gas price)/i,
  },
  {
    slug: 'gasoline', id: 'EER_EPMRU_PF4_Y35NY_DPG', source: 'eia', name: 'Gasoline', title: 'Gasoline (petrol) wholesale price', unit: 'US$ per gallon', per: 'gallon', decimals: 3, group: 'Refined products',
    about: 'The spot price of conventional regular gasoline in New York Harbor, a reference for wholesale petrol traded across the Atlantic Basin.',
    matters: 'For much of the past decade Nigeria imported most of its petrol, so Atlantic Basin gasoline prices fed directly into the landing cost of PMS. Domestic refining is now changing that relationship.',
    keywords: /\b(petrol|gasoline|pms|fuel price)/i,
  },
  {
    slug: 'diesel', id: 'EER_EPD2DXL0_PF4_RGC_DPG', source: 'eia', name: 'Diesel', title: 'Diesel wholesale price', unit: 'US$ per gallon', per: 'gallon', decimals: 3, group: 'Refined products',
    about: 'The spot price of ultra-low-sulphur diesel on the US Gulf Coast, the world’s largest diesel export hub.',
    matters: 'Diesel (AGO) powers much of Nigeria’s off-grid generation, freight and industry, so international diesel prices reach the cost of electricity, transport and food.',
    keywords: /\b(diesel|ago|fuel price|refin)/i,
  },
  {
    slug: 'jet-fuel', id: 'EER_EPJK_PF4_RGC_DPG', source: 'eia', name: 'Jet fuel', title: 'Jet fuel price', unit: 'US$ per gallon', per: 'gallon', decimals: 3, group: 'Refined products',
    about: 'The spot price of kerosene-type jet fuel on the US Gulf Coast.',
    matters: 'Aviation fuel is the largest operating cost for airlines; changes in jet fuel prices pass quickly into air fares and cargo rates, including on African routes.',
    keywords: /\b(jet fuel|aviation|airline|atk)/i,
  },
  {
    slug: 'heating-oil', id: 'EER_EPD2F_PF4_Y35NY_DPG', source: 'eia', name: 'Heating oil', title: 'Heating oil price', unit: 'US$ per gallon', per: 'gallon', decimals: 3, group: 'Refined products',
    about: 'The spot price of No. 2 heating oil in New York Harbor, a middle distillate closely related to diesel.',
    matters: 'Heating oil tracks the global market for middle distillates, which also sets the price of diesel and kerosene imported into West Africa.',
    keywords: /\b(heating oil|distillate|diesel)/i,
  },
  {
    slug: 'propane', id: 'EER_EPLLPA_PF4_Y44MB_DPG', source: 'eia', name: 'Propane', title: 'Propane price', unit: 'US$ per gallon', per: 'gallon', decimals: 3, group: 'Refined products',
    about: 'The spot price of propane at Mont Belvieu, Texas, the main pricing hub for natural gas liquids in North America.',
    matters: 'Propane and butane make up liquefied petroleum gas (LPG), the cooking gas whose wider use is central to Nigeria’s clean-cooking goals.',
    keywords: /\b(propane|lpg|cooking gas|butane)/i,
  },
  {
    slug: 'european-gas-ttf', id: 'PNGASEUUSDM', source: 'imf', name: 'European gas (TTF)', title: 'European natural gas price (TTF)', unit: 'US$ per MMBtu', per: 'MMBtu', decimals: 2, group: 'Natural gas',
    about: 'The monthly average price of natural gas in Europe, based on the Dutch Title Transfer Facility (TTF), Europe’s main gas trading hub, as compiled by the International Monetary Fund.',
    matters: 'Europe is a natural market for African gas, by pipeline from North Africa and as LNG from Nigeria and other producers. European prices set the value of those exports.',
    keywords: /\b(gas|lng|ttf|europe)/i,
  },
  {
    slug: 'asian-lng', id: 'PNGASJPUSDM', source: 'imf', name: 'Asian LNG (Japan)', title: 'Asian LNG price (Japan)', unit: 'US$ per MMBtu', per: 'MMBtu', decimals: 2, group: 'Natural gas',
    about: 'The monthly average price of liquefied natural gas imported into Japan, as compiled by the International Monetary Fund; a reference for LNG sold to Asia.',
    matters: 'Asia is the largest LNG market. The gap between Asian and European prices decides where flexible cargoes, including Nigerian LNG, are sent.',
    keywords: /\b(lng|liquefied|gas)/i,
  },
  {
    slug: 'coal', id: 'PCOALAUUSDM', source: 'imf', name: 'Coal (Australia)', title: 'Thermal coal price', unit: 'US$ per tonne', per: 'tonne', decimals: 2, group: 'Coal and uranium',
    about: 'The monthly average price of Australian thermal (steam) coal, the main benchmark for coal burned in power stations across Asia, as compiled by the International Monetary Fund.',
    matters: 'Coal still generates a large share of the world’s electricity. Its price shapes power costs in Asia and the economics of the switch to gas and renewables.',
    keywords: /\b(coal)/i,
  },
  {
    slug: 'uranium', id: 'PURANUSDM', source: 'imf', name: 'Uranium', title: 'Uranium price', unit: 'US$ per pound', per: 'lb', decimals: 2, group: 'Coal and uranium',
    about: 'The monthly average spot price of uranium, quoted per pound of uranium oxide (U₃O₈), as compiled by the International Monetary Fund.',
    matters: 'Uranium fuels nuclear power. Niger and Namibia are among the world’s significant producers, so the price matters for African exporters as well as for countries planning new reactors.',
    keywords: /\b(uranium|nuclear)/i,
  },
  {
    slug: 'copper', id: 'PCOPPUSDM', source: 'imf', name: 'Copper', title: 'Copper price', unit: 'US$ per tonne', per: 'tonne', decimals: 0, group: 'Transition metals',
    about: 'The monthly average price of grade A copper on the London Metal Exchange, as compiled by the International Monetary Fund.',
    matters: 'Copper is the metal of electrification: grids, motors, wind turbines and solar systems all need it. The Democratic Republic of the Congo and Zambia are among the largest producers.',
    keywords: /\b(copper|metals?|mining)/i,
  },
  {
    slug: 'aluminium', id: 'PALUMUSDM', source: 'imf', name: 'Aluminium', title: 'Aluminium price', unit: 'US$ per tonne', per: 'tonne', decimals: 0, group: 'Transition metals',
    about: 'The monthly average price of high-grade primary aluminium on the London Metal Exchange, as compiled by the International Monetary Fund.',
    matters: 'Aluminium smelting uses large amounts of electricity, and the metal is used in power lines, solar frames and vehicles, linking its price to both energy costs and the transition.',
    keywords: /\b(aluminium|aluminum|bauxite|metals?)/i,
  },
  {
    slug: 'nickel', id: 'PNICKUSDM', source: 'imf', name: 'Nickel', title: 'Nickel price', unit: 'US$ per tonne', per: 'tonne', decimals: 0, group: 'Transition metals',
    about: 'The monthly average price of nickel on the London Metal Exchange, as compiled by the International Monetary Fund.',
    matters: 'Nickel is used in stainless steel and in many lithium-ion battery chemistries, which ties its price to the growth of electric vehicles and storage.',
    keywords: /\b(nickel|battery|batteries)/i,
  },
  {
    slug: 'zinc', id: 'PZINCUSDM', source: 'imf', name: 'Zinc', title: 'Zinc price', unit: 'US$ per tonne', per: 'tonne', decimals: 0, group: 'Transition metals',
    about: 'The monthly average price of high-grade zinc on the London Metal Exchange, as compiled by the International Monetary Fund.',
    matters: 'Zinc protects steel from corrosion in transmission towers, wind turbines and solar mounting structures.',
    keywords: /\b(zinc|metals?)/i,
  },
  {
    slug: 'iron-ore', id: 'PIORECRUSDM', source: 'imf', name: 'Iron ore', title: 'Iron ore price', unit: 'US$ per tonne', per: 'tonne', decimals: 2, group: 'Transition metals',
    about: 'The monthly average price of iron ore fines (62% iron content) delivered to China, as compiled by the International Monetary Fund.',
    matters: 'Iron ore is the raw material for steel, the backbone of energy infrastructure from pipelines to wind towers; Guinea’s Simandou deposit is set to make West Africa a major supplier.',
    keywords: /\b(iron ore|steel|simandou)/i,
  },
]
export const priceBySlug = (slug: string) => PRICES.find((p) => p.slug === slug)
export const priceById = (id: string) => PRICES.find((p) => p.id === id)

export const LITRES_PER_GALLON = 3.785411784
export const LITRES_PER_BARREL = 158.987294928

const at = (pts: Point[], daysBack: number) => {
  const last = pts.at(-1)
  if (!last) return null
  const target = Date.parse(last.date) - daysBack * 86_400_000
  for (let i = pts.length - 1; i >= 0; i--) if (Date.parse(pts[i]!.date) <= target) return pts[i]!
  return null
}
const pct = (now: number, then: number) => ((now - then) / then) * 100

/** Latest value, changes over standard horizons, 52-week range and calendar averages. */
export function priceStats(pts: Point[]) {
  const last = pts.at(-1)
  if (!last) return null
  const prev = pts.at(-2) ?? null
  const year = last.date.slice(0, 4)
  const ytdBase = [...pts].reverse().find((p) => p.date.slice(0, 4) < year) ?? null
  const horizon = (days: number, label: string) => { const p = at(pts, days); return p && p !== last ? { label, from: p, change: last.value - p.value, pct: pct(last.value, p.value) } : null }
  const window = pts.filter((p) => Date.parse(p.date) > Date.parse(last.date) - 365 * 86_400_000)
  const hi = window.reduce((a, p) => (p.value > a.value ? p : a), window[0]!)
  const lo = window.reduce((a, p) => (p.value < a.value ? p : a), window[0]!)
  const monthly = new Map<string, number[]>()
  for (const p of pts) monthly.set(p.date.slice(0, 7), [...(monthly.get(p.date.slice(0, 7)) ?? []), p.value])
  const yearly = new Map<string, number[]>()
  for (const p of pts) yearly.set(p.date.slice(0, 4), [...(yearly.get(p.date.slice(0, 4)) ?? []), p.value])
  const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  return {
    last, prev,
    dayChange: prev ? { change: last.value - prev.value, pct: pct(last.value, prev.value) } : null,
    horizons: [horizon(7, '1 week'), horizon(30, '1 month'), horizon(91, '3 months'), horizon(182, '6 months'), horizon(365, '1 year')].filter((h) => h !== null),
    ytd: ytdBase ? { from: ytdBase, change: last.value - ytdBase.value, pct: pct(last.value, ytdBase.value) } : null,
    high: hi, low: lo,
    monthly: [...monthly].map(([m, v]) => ({ month: m, avg: avg(v), n: v.length })).reverse(),
    yearly: [...yearly].map(([y, v]) => ({ year: y, avg: avg(v), n: v.length, min: Math.min(...v), max: Math.max(...v) })).reverse(),
  }
}

/* ── World rankings ─────────────────────────────────────────────────── */

export interface RankDef {
  slug: string
  title: string
  short: string
  /** EIA international series id, or an Ember measure. */
  from: { eia: string } | { ember: 'clean' | 'intensity' | 'share'; fuel?: string }
  unit: string
  decimals: number
  /** Sentence fragment: "{country} {verb} {value}". */
  verb: string
  intro: string
  order: 'desc' | 'asc'
}

export const RANKINGS: RankDef[] = [
  { slug: 'largest-oil-producers', title: 'Largest oil producers in the world', short: 'Crude oil production', from: { eia: 'oil' }, unit: 'thousand barrels per day', decimals: 0, verb: 'produced', order: 'desc', intro: 'Crude oil production by country, including lease condensate, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-oil-consumers', title: 'Largest oil consumers in the world', short: 'Oil consumption', from: { eia: 'oilcons' }, unit: 'thousand barrels per day', decimals: 0, verb: 'consumed', order: 'desc', intro: 'Consumption of petroleum and other liquids by country, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-gas-producers', title: 'Largest natural gas producers in the world', short: 'Natural gas production', from: { eia: 'gas' }, unit: 'billion cubic metres', decimals: 1, verb: 'produced', order: 'desc', intro: 'Dry natural gas production by country, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-gas-consumers', title: 'Largest natural gas consumers in the world', short: 'Natural gas consumption', from: { eia: 'gascons' }, unit: 'billion cubic metres', decimals: 1, verb: 'consumed', order: 'desc', intro: 'Dry natural gas consumption by country, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-coal-producers', title: 'Largest coal producers in the world', short: 'Coal production', from: { eia: 'coal' }, unit: 'million tonnes', decimals: 1, verb: 'produced', order: 'desc', intro: 'Coal production by country, all ranks, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-electricity-producers', title: 'Largest electricity producers in the world', short: 'Electricity generation', from: { eia: 'power' }, unit: 'terawatt-hours', decimals: 1, verb: 'generated', order: 'desc', intro: 'Net electricity generation by country, all sources, as reported to the U.S. Energy Information Administration.' },
  { slug: 'renewable-electricity-generation', title: 'Countries that generate the most renewable electricity', short: 'Renewable generation', from: { eia: 'renew' }, unit: 'terawatt-hours', decimals: 1, verb: 'generated', order: 'desc', intro: 'Electricity generated from renewable sources (hydro, wind, solar, geothermal, biomass and others) by country, as reported to the U.S. Energy Information Administration.' },
  { slug: 'largest-energy-consumers', title: 'Largest energy consumers in the world', short: 'Primary energy consumption', from: { eia: 'energy' }, unit: 'quadrillion Btu', decimals: 2, verb: 'consumed', order: 'desc', intro: 'Total primary energy consumption by country, all fuels, as reported to the U.S. Energy Information Administration.' },
  { slug: 'clean-electricity-share', title: 'Countries with the cleanest electricity', short: 'Clean electricity share', from: { ember: 'clean' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of electricity generated from low-carbon sources (renewables and nuclear), from Ember’s yearly electricity data.' },
  { slug: 'grid-carbon-intensity', title: 'Carbon intensity of electricity by country', short: 'Grid carbon intensity', from: { ember: 'intensity' }, unit: 'grams of CO₂ per kWh', decimals: 0, verb: 'emitted', order: 'asc', intro: 'Life-cycle emissions per unit of electricity generated, from Ember. Lower is cleaner, so the cleanest grids rank first.' },
  { slug: 'solar-power-share', title: 'Countries with the most solar power', short: 'Solar share of electricity', from: { ember: 'share', fuel: 'Solar' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated by solar power, from Ember’s yearly electricity data.' },
  { slug: 'wind-power-share', title: 'Countries with the most wind power', short: 'Wind share of electricity', from: { ember: 'share', fuel: 'Wind' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated by wind power, from Ember’s yearly electricity data.' },
  { slug: 'hydropower-share', title: 'Countries most reliant on hydropower', short: 'Hydro share of electricity', from: { ember: 'share', fuel: 'Hydro' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated by hydropower, from Ember’s yearly electricity data.' },
  { slug: 'nuclear-power-share', title: 'Countries most reliant on nuclear power', short: 'Nuclear share of electricity', from: { ember: 'share', fuel: 'Nuclear' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated by nuclear power, from Ember’s yearly electricity data.' },
  { slug: 'gas-power-share', title: 'Countries most reliant on gas for electricity', short: 'Gas share of electricity', from: { ember: 'share', fuel: 'Gas' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated from natural gas, from Ember’s yearly electricity data.' },
  { slug: 'coal-power-share', title: 'Countries most reliant on coal for electricity', short: 'Coal share of electricity', from: { ember: 'share', fuel: 'Coal' }, unit: '% of generation', decimals: 1, verb: 'generated', order: 'desc', intro: 'Share of each country’s electricity generated from coal, from Ember’s yearly electricity data.' },
]
export const rankBySlug = (slug: string) => RANKINGS.find((r) => r.slug === slug)

const NORTH_AFRICA = new Set(['DZA', 'EGY', 'LBY', 'MAR', 'TUN'])
export const isAfrican = (iso3: string) => countryByIso(iso3)?.regionId === 'SSF' || NORTH_AFRICA.has(iso3)

/** Five plain-language world zones for filters (the World Bank files North Africa with the Middle East). */
export const WORLD_ZONES = { africa: 'Africa', europe: 'Europe and Central Asia', 'middle-east': 'Middle East', asia: 'Asia and the Pacific', americas: 'Americas' } as const
export type WorldZone = keyof typeof WORLD_ZONES
export function worldZone(iso3: string): WorldZone | null {
  if (isAfrican(iso3)) return 'africa'
  const r = countryByIso(iso3)?.regionId
  return r === 'ECS' ? 'europe' : r === 'MEA' ? 'middle-east' : r === 'EAS' || r === 'SAS' ? 'asia' : r === 'LCN' || r === 'NAC' ? 'americas' : null
}

export interface RankRow { iso3: string; name: string; flag: string; href: string; value: number; year: number; rank: number; share: number | null }

/** Every country with a value for the ranking, ordered best first. */
export function rankRows(def: RankDef, intl: IntlSeries[] | null | undefined, ember: EmberData | null | undefined): { rows: RankRow[]; world: { value: number; year: number } | null } {
  const known = new Set(COUNTRIES.map((c) => c.iso3))
  let raw: { iso3: string; value: number; year: number; share: number | null }[] = []
  let world: { value: number; year: number } | null = null
  if ('eia' in def.from) {
    const s = intl?.find((x) => x.id === (def.from as { eia: string }).eia)
    if (s) {
      raw = intlRanking(s).map((r) => ({ iso3: r.iso3, value: r.value, year: r.year, share: r.share }))
      const w = s.values.WLD?.at(-1)
      world = w ? { value: w.value, year: w.year } : null
    }
  } else if (ember) {
    const f = def.from
    if (f.ember === 'intensity') raw = Object.entries(ember.intensity).map(([iso3, v]) => ({ iso3, value: v.value, year: v.year, share: null }))
    else raw = Object.entries(ember.mix).map(([iso3, m]) => ({ iso3, value: f.ember === 'clean' ? m.clean : (m.share[f.fuel!] ?? 0), year: m.year, share: null }))
    const w = f.ember === 'intensity' ? ember.intensity.WLD : ember.mix.WLD
    world = w ? { value: f.ember === 'intensity' ? (w as { value: number }).value : f.ember === 'clean' ? (w as EmberData['mix'][string]).clean : ((w as EmberData['mix'][string]).share[f.fuel!] ?? 0), year: w.year } : null
    // Shares only rank countries that actually use the source.
    if (f.ember === 'share') raw = raw.filter((r) => r.value >= 0.05)
  }
  const rows = raw
    .filter((r) => known.has(r.iso3) && Number.isFinite(r.value))
    .sort((a, b) => (def.order === 'desc' ? b.value - a.value : a.value - b.value))
    .map((r, i) => { const c = countryByIso(r.iso3)!; return { ...r, rank: i + 1, name: c.common, flag: c.flag, href: `/countries/${c.slug}` } })
  return { rows, world }
}

/* ── Exchange rates ─────────────────────────────────────────────────── */

export interface FxPair { slug: string; base: string; quote: string; history: 'ecb' | 'log' }
const ECB = ['EUR', 'GBP', 'JPY', 'CNY', 'INR', 'ZAR', 'BRL', 'CAD', 'AUD', 'KRW', 'MXN', 'TRY'] as const
export const FX_PAIRS: FxPair[] = [
  { slug: 'usd-to-ngn', base: 'USD', quote: 'NGN', history: 'log' },
  { slug: 'eur-to-ngn', base: 'EUR', quote: 'NGN', history: 'log' },
  { slug: 'gbp-to-ngn', base: 'GBP', quote: 'NGN', history: 'log' },
  { slug: 'cny-to-ngn', base: 'CNY', quote: 'NGN', history: 'log' },
  ...ECB.map((c) => ({ slug: `usd-to-${c.toLowerCase()}`, base: 'USD', quote: c, history: 'ecb' as const })),
]
export const pairBySlug = (slug: string) => FX_PAIRS.find((p) => p.slug === slug)
export const currencyName = (code: string) => new Intl.DisplayNames(['en'], { type: 'currency' }).of(code) ?? code

/* ── Pump prices ────────────────────────────────────────────────────── */

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Provider names that differ from the World Bank names used across the site. */
const FUEL_ALIASES: Record<string, string> = { 'Czech Republic': 'CZE', Czechia: 'CZE', 'Bosnia and Herzegovina': 'BIH', 'North Macedonia': 'MKD', Macedonia: 'MKD', Moldova: 'MDA', Russia: 'RUS', Turkey: 'TUR', 'Türkiye': 'TUR', Slovakia: 'SVK', 'United Kingdom': 'GBR', UK: 'GBR', Kosovo: 'XKX', Netherlands: 'NLD' }
export function fuelCountry(name: string) {
  const iso = FUEL_ALIASES[name] ?? COUNTRIES.find((c) => c.common === name || c.name === name)?.iso3
  const c = iso ? countryByIso(iso) : undefined
  return { slug: slug(c?.common ?? name), name: c?.common ?? name, iso3: c?.iso3 ?? null, flag: c?.flag ?? '', currencies: (c?.currencies ?? []) as string[] }
}
