/**
 * The Centre's two finance subdomains, served by this app (see middleware):
 *
 *  - fund.centreforenergy.org — CEII Fund Advisory: the Centre's fund-design
 *    practice (NETFUND, sovereign and blended-finance vehicles, investment
 *    frameworks). CEII designs funds for others; it does not lend, grant or
 *    take deposits, and these pages must never suggest otherwise.
 *  - finance.centreforenergy.org — CEII Energy Finance: open tracking of
 *    development finance for energy, a directory of lenders and a guide.
 *
 * Institutional statements come from src/lib/site.ts; lender descriptions are
 * factual summaries of each institution's public mandate, linked to its site.
 */
import { env } from './env'
import { FINANCE_ORIGIN, FUND_ORIGIN, ORG, TERMINAL_ORIGIN } from './site'

export type SubKey = 'fund' | 'finance'
export interface SubSite { key: SubKey; name: string; lockup: string; host: string; origin: string; prefix: string; nav: { href: string; label: string }[]; cta: { href: string; label: string } }

export const SUB: Record<SubKey, SubSite> = {
  fund: {
    key: 'fund', name: 'CEII Fund Advisory', lockup: 'Fund Advisory', host: `fund.${ORG.domain}`, origin: FUND_ORIGIN, prefix: '/fund',
    nav: [{ href: '/', label: 'Overview' }, { href: '/netfund', label: 'NETFUND' }, { href: '/frameworks', label: 'Investment frameworks' }],
    cta: { href: '/#work-with-us', label: 'Work with us' },
  },
  finance: {
    key: 'finance', name: 'CEII Energy Finance', lockup: 'Energy Finance', host: `finance.${ORG.domain}`, origin: FINANCE_ORIGIN, prefix: '/finance',
    nav: [{ href: '/', label: 'Overview' }, { href: '/projects', label: 'Project tracker' }, { href: '/countries', label: 'By country' }, { href: '/lenders', label: 'Who finances energy' }, { href: '/guide', label: 'How financing works' }],
    cta: { href: '/lenders', label: 'Find a lender' },
  },
}
export const TERMINAL = { host: `terminal.${ORG.domain}`, origin: TERMINAL_ORIGIN }

/** Main-site origin for links out of the subdomain sites (absolute: they run on other hosts). */
export const MAIN = env('MAIN_ORIGIN') ?? `https://${ORG.domain}`
export const subUrl = (k: SubKey, path = '/') => `${SUB[k].origin.replace(/\/$/, '')}${path}`
export const fundUrl = (path = '/') => subUrl('fund', path)
export const financeUrl = (path = '/') => subUrl('finance', path)
export const mainUrl = (path = '/') => `${MAIN}${path}`

export type LenderKind = 'Multilateral bank' | 'Development finance institution' | 'Climate fund' | 'African institution' | 'Nigerian institution'
export interface Lender { id: string; name: string; abbr?: string; kind: LenderKind; base: string; founded?: number; url: string; finances: string }

/**
 * Institutions that finance energy in Africa and other emerging markets.
 * Founding years and headquarters are as each institution publishes them.
 */
export const LENDERS: Lender[] = [
  { id: 'world-bank', name: 'World Bank (IBRD and IDA)', kind: 'Multilateral bank', base: 'Washington, DC', founded: 1944, url: 'https://www.worldbank.org/en/topic/energy', finances: 'Loans, credits and grants to governments for generation, transmission, distribution and access. Co-leads Mission 300 with the African Development Bank, which aims to connect 300 million Africans to electricity by 2030.' },
  { id: 'ifc', name: 'International Finance Corporation', abbr: 'IFC', kind: 'Development finance institution', base: 'Washington, DC', founded: 1956, url: 'https://www.ifc.org/en/what-we-do/sector-expertise/infrastructure/energy', finances: 'Equity and loans for private power producers, utilities and off-grid companies; the World Bank Group’s private-sector arm.' },
  { id: 'miga', name: 'Multilateral Investment Guarantee Agency', abbr: 'MIGA', kind: 'Development finance institution', base: 'Washington, DC', founded: 1988, url: 'https://www.miga.org/', finances: 'Political-risk insurance and credit enhancement that make cross-border energy investments bankable.' },
  { id: 'afdb', name: 'African Development Bank', abbr: 'AfDB', kind: 'African institution', base: 'Abidjan', founded: 1964, url: 'https://www.afdb.org/en/topics-and-sectors/sectors/energy-power', finances: 'Sovereign and private loans across Africa’s power sector, including Desert to Power; co-leads Mission 300.' },
  { id: 'sefa', name: 'Sustainable Energy Fund for Africa', abbr: 'SEFA', kind: 'Climate fund', base: 'Abidjan (managed by the AfDB)', url: 'https://www.afdb.org/en/topics-and-sectors/initiatives-partnerships/sustainable-energy-fund-for-africa', finances: 'Grants and concessional finance for project preparation, mini-grids, clean cooking and green baseload, managed by the African Development Bank.' },
  { id: 'opec-fund', name: 'OPEC Fund for International Development', abbr: 'OPEC Fund', kind: 'Multilateral bank', base: 'Vienna', founded: 1976, url: 'https://opecfund.org/', finances: 'Public- and private-sector loans and grants in developing countries, with energy among its core sectors.' },
  { id: 'isdb', name: 'Islamic Development Bank', abbr: 'IsDB', kind: 'Multilateral bank', base: 'Jeddah', founded: 1973, url: 'https://www.isdb.org/', finances: 'Sharia-compliant finance for power, renewables and energy access in its member countries.' },
  { id: 'afreximbank', name: 'African Export-Import Bank', abbr: 'Afreximbank', kind: 'African institution', base: 'Cairo', founded: 1993, url: 'https://www.afreximbank.com/', finances: 'Trade and project finance across Africa, including oil, gas and power infrastructure.' },
  { id: 'afc', name: 'Africa Finance Corporation', abbr: 'AFC', kind: 'African institution', base: 'Lagos', founded: 2007, url: 'https://www.africafc.org/', finances: 'Equity, debt and project development for African infrastructure, with power one of its largest sectors.' },
  { id: 'africa50', name: 'Africa50', kind: 'African institution', base: 'Casablanca', url: 'https://www.africa50.com/', finances: 'An infrastructure investment platform owned by African governments and the AfDB that develops and invests in power and transport projects.' },
  { id: 'gcf', name: 'Green Climate Fund', abbr: 'GCF', kind: 'Climate fund', base: 'Songdo, Republic of Korea', founded: 2010, url: 'https://www.greenclimate.fund/', finances: 'Grants, concessional loans, equity and guarantees for low-emission and climate-resilient projects, through accredited entities.' },
  { id: 'cif', name: 'Climate Investment Funds', abbr: 'CIF', kind: 'Climate fund', base: 'Washington, DC', founded: 2008, url: 'https://www.cif.org/', finances: 'Concessional finance, delivered through the multilateral banks, for clean technology, renewables in low-income countries and coal transition.' },
  { id: 'eib', name: 'European Investment Bank', abbr: 'EIB', kind: 'Multilateral bank', base: 'Luxembourg', founded: 1958, url: 'https://www.eib.org/en/projects/topics/energy-natural-resources/index', finances: 'The EU’s lending arm: loans for renewables, grids and efficiency inside and outside Europe.' },
  { id: 'aiib', name: 'Asian Infrastructure Investment Bank', abbr: 'AIIB', kind: 'Multilateral bank', base: 'Beijing', founded: 2016, url: 'https://www.aiib.org/', finances: 'Infrastructure loans, with energy one of its largest sectors, for members in Asia and beyond.' },
  { id: 'bii', name: 'British International Investment', abbr: 'BII', kind: 'Development finance institution', base: 'London', url: 'https://www.bii.co.uk/', finances: 'The UK’s development finance institution: equity and debt for power and renewables in Africa and South Asia.' },
  { id: 'dfc', name: 'U.S. International Development Finance Corporation', abbr: 'DFC', kind: 'Development finance institution', base: 'Washington, DC', founded: 2019, url: 'https://www.dfc.gov/', finances: 'Loans, guarantees, equity and political-risk insurance for private projects in developing countries, including power.' },
  { id: 'proparco', name: 'Proparco', kind: 'Development finance institution', base: 'Paris', url: 'https://www.proparco.fr/en', finances: 'Private-sector arm of the French development agency (AFD): loans and equity for power and renewable producers.' },
  { id: 'nsia', name: 'Nigeria Sovereign Investment Authority', abbr: 'NSIA', kind: 'Nigerian institution', base: 'Abuja', founded: 2011, url: 'https://nsia.com.ng/', finances: 'Nigeria’s sovereign wealth fund; its infrastructure fund invests in power and other domestic infrastructure.' },
  { id: 'infracredit', name: 'InfraCredit', kind: 'Nigerian institution', base: 'Lagos', founded: 2017, url: 'https://infracredit.ng/', finances: 'Guarantees that let Nigerian infrastructure projects, including off-grid and embedded power, borrow long-term in naira.' },
  { id: 'rea', name: 'Rural Electrification Agency', abbr: 'REA', kind: 'Nigerian institution', base: 'Abuja', url: 'https://rea.gov.ng/', finances: 'The federal agency that channels grants and results-based finance from development partners to mini-grid and solar-home-system developers.' },
]
export const LENDER_KINDS: LenderKind[] = ['Multilateral bank', 'Development finance institution', 'Climate fund', 'African institution', 'Nigerian institution']
