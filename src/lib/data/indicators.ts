/**
 * Indicator catalogue. Every series covers every economy the World Bank
 * reports on, plus the world and regional aggregates. Each entry becomes a
 * dataset page at /data/indicators/[slug] and a row on every country page.
 */
import world from '@/data/world/countries.json'

export type Theme = 'access' | 'supply' | 'transition' | 'economy'

export interface IndicatorDef {
  slug: string
  code: string
  title: string
  short: string
  unit: string
  /** Unit suffix used inline after numbers. */
  suffix: string
  decimals: number
  theme: Theme
  /** Higher is better? Drives how change is described, never colour alone. */
  better: 'higher' | 'lower' | 'neutral'
  why: string
}

export const THEMES: Record<Theme, { title: string; blurb: string }> = {
  access: { title: 'Energy access', blurb: 'Who has electricity and clean cooking, and how fast that is changing.' },
  supply: { title: 'Power supply and mix', blurb: 'How electricity is generated, and how much reaches consumers.' },
  transition: { title: 'Energy transition', blurb: 'Renewables, emissions and the efficiency of energy use.' },
  economy: { title: 'Energy economy', blurb: 'How economies depend on, and pay for, energy.' },
}

export const INDICATORS: IndicatorDef[] = [
  { slug: 'electricity-access', code: 'EG.ELC.ACCS.ZS', title: 'Access to electricity', short: 'Electricity access', unit: '% of population', suffix: '%', decimals: 1, theme: 'access', better: 'higher', why: 'The headline measure of energy poverty and the starting point for any electrification investment case.' },
  { slug: 'electricity-access-rural', code: 'EG.ELC.ACCS.RU.ZS', title: 'Access to electricity, rural', short: 'Rural access', unit: '% of rural population', suffix: '%', decimals: 1, theme: 'access', better: 'higher', why: 'The rural gap is where mini-grids and standalone solar compete with grid extension.' },
  { slug: 'electricity-access-urban', code: 'EG.ELC.ACCS.UR.ZS', title: 'Access to electricity, urban', short: 'Urban access', unit: '% of urban population', suffix: '%', decimals: 1, theme: 'access', better: 'higher', why: 'Urban connection rates are high almost everywhere, but connection is not the same as reliable supply.' },
  { slug: 'clean-cooking', code: 'EG.CFT.ACCS.ZS', title: 'Access to clean fuels and technologies for cooking', short: 'Clean cooking', unit: '% of population', suffix: '%', decimals: 1, theme: 'access', better: 'higher', why: 'Clean cooking drives LPG and electric-cooking demand and is one of the largest health levers in the energy system.' },
  { slug: 'electricity-from-coal', code: 'EG.ELC.COAL.ZS', title: 'Electricity production from coal', short: 'Coal in power mix', unit: '% of total', suffix: '%', decimals: 1, theme: 'supply', better: 'lower', why: 'Coal remains the largest single source of electricity worldwide and the largest source of power-sector emissions.' },
  { slug: 'electricity-from-gas', code: 'EG.ELC.NGAS.ZS', title: 'Electricity production from natural gas', short: 'Gas in power mix', unit: '% of total', suffix: '%', decimals: 1, theme: 'supply', better: 'neutral', why: 'Gas is the flexible backbone of many grids and the designated transition fuel in many national plans.' },
  { slug: 'electricity-from-oil', code: 'EG.ELC.PETR.ZS', title: 'Electricity production from oil', short: 'Oil in power mix', unit: '% of total', suffix: '%', decimals: 1, theme: 'supply', better: 'lower', why: 'Oil-fired generation is expensive and import-exposed; a high share often signals small or isolated grids.' },
  { slug: 'electricity-from-nuclear', code: 'EG.ELC.NUCL.ZS', title: 'Electricity production from nuclear', short: 'Nuclear in power mix', unit: '% of total', suffix: '%', decimals: 1, theme: 'supply', better: 'neutral', why: 'Nuclear supplies large volumes of low-carbon baseload power in a minority of countries.' },
  { slug: 'electricity-from-hydro', code: 'EG.ELC.HYRO.ZS', title: 'Electricity production from hydroelectric sources', short: 'Hydro in power mix', unit: '% of total', suffix: '%', decimals: 1, theme: 'supply', better: 'neutral', why: 'Hydropower is the largest renewable source of electricity, and makes river flows a material factor in supply.' },
  { slug: 'transmission-losses', code: 'EG.ELC.LOSS.ZS', title: 'Electric power transmission and distribution losses', short: 'T&D losses', unit: '% of output', suffix: '%', decimals: 1, theme: 'supply', better: 'lower', why: 'Technical and commercial losses determine how much generated power earns revenue.' },
  { slug: 'power-consumption-per-capita', code: 'EG.USE.ELEC.KH.PC', title: 'Electric power consumption per capita', short: 'Consumption per person', unit: 'kWh per capita', suffix: ' kWh', decimals: 0, theme: 'supply', better: 'higher', why: 'A blunt but comparable measure of how much electricity an economy actually uses.' },
  { slug: 'renewable-electricity-ex-hydro', code: 'EG.ELC.RNWX.ZS', title: 'Electricity production from renewables, excluding hydro', short: 'Solar, wind and other renewables', unit: '% of total', suffix: '%', decimals: 1, theme: 'transition', better: 'higher', why: 'The share of power from solar, wind, geothermal and biomass: the fastest-growing part of the world’s energy system.' },
  { slug: 'renewable-electricity-share', code: 'EG.ELC.RNEW.ZS', title: 'Renewable electricity output', short: 'Renewable electricity', unit: '% of total electricity output', suffix: '%', decimals: 1, theme: 'transition', better: 'higher', why: 'Tracks each grid’s total renewable share, including large hydro.' },
  { slug: 'renewable-energy-share', code: 'EG.FEC.RNEW.ZS', title: 'Renewable energy consumption', short: 'Renewables in final energy', unit: '% of total final energy consumption', suffix: '%', decimals: 1, theme: 'transition', better: 'neutral', why: 'Includes traditional biomass: a high share can signal energy poverty as much as clean energy.' },
  { slug: 'co2-per-capita', code: 'EN.GHG.CO2.PC.CE.AR5', title: 'CO₂ emissions per capita (excluding LULUCF)', short: 'CO₂ per person', unit: 't CO₂e per capita', suffix: ' t', decimals: 2, theme: 'transition', better: 'lower', why: 'The baseline against which national net-zero commitments are measured.' },
  { slug: 'co2-total', code: 'EN.GHG.CO2.MT.CE.AR5', title: 'CO₂ emissions, total (excluding LULUCF)', short: 'Total CO₂', unit: 'Mt CO₂e', suffix: ' Mt', decimals: 1, theme: 'transition', better: 'lower', why: 'Where the world’s emissions come from, and how fast each economy is bending its curve.' },
  { slug: 'energy-intensity', code: 'EG.EGY.PRIM.PP.KD', title: 'Energy intensity of primary energy', short: 'Energy intensity', unit: 'MJ per $2017 PPP GDP', suffix: ' MJ/$', decimals: 2, theme: 'transition', better: 'lower', why: 'How much energy each unit of economic output needs; SDG 7.3 targets doubling its rate of improvement.' },
  { slug: 'fuel-exports-share', code: 'TX.VAL.FUEL.ZS.UN', title: 'Fuel exports', short: 'Fuel share of exports', unit: '% of merchandise exports', suffix: '%', decimals: 1, theme: 'economy', better: 'neutral', why: 'Measures how dependent an export economy is on oil, gas and coal.' },
  { slug: 'oil-rents', code: 'NY.GDP.PETR.RT.ZS', title: 'Oil rents', short: 'Oil rents', unit: '% of GDP', suffix: '%', decimals: 2, theme: 'economy', better: 'neutral', why: 'Oil revenue above production cost, relative to the size of the economy.' },
  { slug: 'gas-rents', code: 'NY.GDP.NGAS.RT.ZS', title: 'Natural gas rents', short: 'Gas rents', unit: '% of GDP', suffix: '%', decimals: 2, theme: 'economy', better: 'neutral', why: 'Gas revenue above production cost, relative to the size of the economy.' },
  { slug: 'gdp-per-capita', code: 'NY.GDP.PCAP.CD', title: 'GDP per capita', short: 'GDP per person', unit: 'current US$', suffix: '', decimals: 0, theme: 'economy', better: 'higher', why: 'Income levels shape energy demand, affordability and the capacity to invest.' },
  { slug: 'population', code: 'SP.POP.TOTL', title: 'Population, total', short: 'Population', unit: 'people', suffix: '', decimals: 0, theme: 'economy', better: 'neutral', why: 'The denominator behind every per-person energy statistic.' },
]

/** World and World Bank regions, used as comparators everywhere. */
export const REGIONS = [
  { iso3: 'WLD', name: 'World' },
  { iso3: 'SSF', name: 'Sub-Saharan Africa' },
  { iso3: 'MEA', name: 'Middle East & North Africa' },
  { iso3: 'EAS', name: 'East Asia & Pacific' },
  { iso3: 'SAS', name: 'South Asia' },
  { iso3: 'ECS', name: 'Europe & Central Asia' },
  { iso3: 'LCN', name: 'Latin America & Caribbean' },
  { iso3: 'NAC', name: 'North America' },
] as const

/** Back-compat: peers used by older views. */
export const PEERS = REGIONS.filter((r) => r.iso3 !== 'WLD')

export const COUNTRY_NAMES: Record<string, string> = {
  ...Object.fromEntries(world.aggregates.map((a) => [a.iso3, a.name])),
  ...Object.fromEntries(REGIONS.map((r) => [r.iso3, r.name])),
  ...Object.fromEntries(world.countries.map((c) => [c.iso3, c.common])),
}

/** Electricity mix components that add up to (about) 100% of generation. */
export const MIX = [
  // Order and colours validated as an adjacent-pair palette (stacked bar); labels, gaps and a table carry identity too.
  { code: 'EG.ELC.PETR.ZS', label: 'Oil', color: '#eda100', ink: '#14211d' },
  { code: 'EG.ELC.COAL.ZS', label: 'Coal', color: '#6250d6', ink: '#ffffff' },
  { code: 'EG.ELC.NGAS.ZS', label: 'Gas', color: '#eb6834', ink: '#14211d' },
  { code: 'EG.ELC.HYRO.ZS', label: 'Hydro', color: '#1f66c2', ink: '#ffffff' },
  { code: 'EG.ELC.NUCL.ZS', label: 'Nuclear', color: '#e87ba4', ink: '#14211d' },
  { code: 'EG.ELC.RNWX.ZS', label: 'Solar, wind & other', color: '#1baf7a', ink: '#14211d' },
] as const

export const bySlug = (slug: string) => INDICATORS.find((i) => i.slug === slug)
