/**
 * Development finance for energy: every active World Bank project whose
 * major sector is Energy and Extractives, from the Bank's public Projects
 * API (CC BY 4.0). Commitments are the Bank's own figures in US dollars;
 * co-financing by others is not included.
 */
import { countryByIso, COUNTRIES } from '@/lib/countries'
import { getJSON, type SourceDefinition } from './engine'

const HOUR = 3_600_000

export interface FinanceProject {
  id: string
  name: string
  /** ISO3, or null for regional and global projects. */
  iso3: string | null
  /** Country or region as the Bank names it. */
  where: string
  region: string | null
  /** World Bank commitment, US dollars. */
  usd: number
  approved: string | null
  closes: string | null
  instrument: string | null
  /** First sentence of the project development objective. */
  objective: string | null
  url: string
}
export interface FinanceData { projects: FinanceProject[]; total: number }

/** Most recent board approval in the feed: the API lags the Bank’s own site. */
export const newestApproval = (d: FinanceData | null | undefined) => (d?.projects ?? []).reduce<string | null>((m, p) => (p.approved && (!m || p.approved > m) ? p.approved : m), null)

const iso2to3 = new Map(COUNTRIES.map((c) => [c.iso2, c.iso3]))

type Row = { mjsectorcode?: string[]; id: string; project_name: string; totalcommamt?: string; boardapprovaldate?: string; closingdate?: string; countrycode?: string[]; countryshortname?: string; regionname?: string; pdo?: string; lendinginstr?: string; url?: string }

/**
 * Energy projects: major sector Energy and Extractives (LX). Projects approved
 * since 2023 often carry no sector code in the API, so an unclassified project
 * counts when its name is plainly about energy.
 */
const ENERGY_NAME = /\b(electri\w*|power|energy|renewables?|solar|grids?|hydro\w*|geothermal|transmission|clean cooking|gas|wind|mini-grids?|interconnect\w*)\b/i
export const isEnergy = (r: Pick<Row, 'mjsectorcode' | 'project_name'>) =>
  r.mjsectorcode?.length ? r.mjsectorcode.includes('LX') : ENERGY_NAME.test(r.project_name)

/** "To increase access to electricity … in X. The project …" → first sentence, tidied. */
export function objective(pdo?: string): string | null {
  if (!pdo) return null
  const s = pdo.replace(/\s+/g, ' ').replace(/�/g, '').trim()
  const one = (/^(.{40,400}?[.;])(\s|$)/.exec(s)?.[1] ?? s.slice(0, 300)).replace(/;$/, '.')
  return one.charAt(0).toUpperCase() + one.slice(1)
}

/** "4/30/2025 12:00:00 AM" or ISO → YYYY-MM-DD. */
function day(s?: string) {
  if (!s) return null
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s)
  if (us) return `${us[3]}-${us[1]!.padStart(2, '0')}-${us[2]!.padStart(2, '0')}`
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
}

/** A few names arrive in capitals ("SEYCHELLES THIRD FISCAL …"): set them in title case, keeping short acronyms. */
function tidyName(name: string) {
  const n = name.trim().replace(/\s+/g, ' ')
  if (n !== n.toUpperCase() || !/[A-Z]{4}/.test(n)) return n
  const small = new Set(['and', 'of', 'for', 'the', 'in', 'to', 'on', 'a'])
  return n.toLowerCase().split(' ').map((w, i) => (/^(dpf|dpo|ipp|ida|ibrd|af|pforr|ii|iii|iv)$/.test(w) ? w.toUpperCase() : i && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
}

export function toProject(r: Row): FinanceProject {
  const iso3 = iso2to3.get(r.countrycode?.[0] ?? '') ?? null
  return {
    id: r.id, name: tidyName(r.project_name), iso3, where: iso3 ? countryByIso(iso3)!.common : r.countryshortname ?? 'Regional',
    region: r.regionname ?? null, usd: Number((r.totalcommamt ?? '0').replace(/,/g, '')) || 0,
    approved: day(r.boardapprovaldate), closes: day(r.closingdate), instrument: r.lendinginstr ?? null,
    objective: objective(r.pdo), url: r.url ?? `https://projects.worldbank.org/en/projects-operations/project-detail/${r.id}`,
  }
}

export const finance: SourceDefinition<FinanceData> = {
  id: 'wb-energy-projects',
  name: 'World Bank energy projects (active)',
  publisher: 'World Bank Group',
  url: 'https://projects.worldbank.org/',
  licence: 'CC BY 4.0',
  kind: 'official',
  cadence: 'Checked twice a day',
  caveat: 'Active World Bank projects whose major sector is Energy and Extractives, plus recent projects the Bank has not yet coded by sector whose names are about energy. The Bank’s public projects API currently lists approvals up to the date shown on the tracker. Amounts are the Bank’s commitments (IBRD, IDA and trust funds it administers); co-financing from governments and other lenders is not included.',
  ttlMs: 12 * HOUR,
  timeoutMs: 290_000,
  async load(signal) {
    const fl = 'id,project_name,totalcommamt,boardapprovaldate,closingdate,countrycode,countryshortname,regionname,pdo,lendinginstr,url,mjsectorcode'
    const page = (os: number) => getJSON<{ total: string; projects: Record<string, Row> }>(
      `https://search.worldbank.org/api/v2/projects?${new URLSearchParams({ format: 'json', rows: '1000', os: String(os), status_exact: 'Active', fl })}`, signal)
    // The API is slow (about a minute per thousand rows): fetch the pages together.
    const first = await page(0)
    const rest = await Promise.all(Array.from({ length: Math.min(5, Math.ceil((Number(first.total) || 0) / 1000) - 1) }, (_, i) => page((i + 1) * 1000)))
    const pages = [first, ...rest]
    const rows = [...new Map(pages.flatMap((p) => Object.values(p.projects ?? {})).map((r) => [r.id, r])).values()]
    const projects = rows.filter(isEnergy).map(toProject).sort((a, b) => (b.approved ?? '').localeCompare(a.approved ?? ''))
    if (!projects.length) throw new Error('World Bank returned no projects')
    return { projects, total: projects.reduce((s, p) => s + p.usd, 0) }
  },
}

export function financeFor(data: FinanceData | null | undefined, iso3: string) {
  const list = (data?.projects ?? []).filter((p) => p.iso3 === iso3)
  return { projects: list, total: list.reduce((s, p) => s + p.usd, 0) }
}

/** Africa-wide and sub-regional projects carry no country code; the Bank's region names say where they are. */
const AFRICAN_REGIONS = /^(Africa|Eastern and Southern Africa|Western and Central Africa)$/
export function summarise(data: FinanceData | null | undefined, isAfrican: (iso3: string) => boolean) {
  const projects = data?.projects ?? []
  const byRegion = new Map<string, number>(), byCountry = new Map<string, { usd: number; n: number }>()
  let africa = 0
  for (const p of projects) {
    const r = p.region ?? 'Other'
    byRegion.set(r, (byRegion.get(r) ?? 0) + p.usd)
    if (p.iso3) { const c = byCountry.get(p.iso3) ?? { usd: 0, n: 0 }; c.usd += p.usd; c.n++; byCountry.set(p.iso3, c) }
    if (p.iso3 ? isAfrican(p.iso3) : AFRICAN_REGIONS.test(p.region ?? '')) africa += p.usd
  }
  const total = projects.reduce((s, p) => s + p.usd, 0)
  return {
    total, count: projects.length, countries: byCountry.size, africa, africaShare: total ? africa / total : 0,
    regions: [...byRegion].map(([name, usd]) => ({ name, usd })).sort((a, b) => b.usd - a.usd),
    countries_: [...byCountry].map(([iso3, v]) => ({ iso3, ...v })).sort((a, b) => b.usd - a.usd),
    latest: [...projects].sort((a, b) => (b.approved ?? '').localeCompare(a.approved ?? '')),
  }
}

/** "$56.3 billion", "$750 million". */
export function usd(v: number, short = false) {
  if (!(v > 0)) return '—'
  if (v >= 1e9) return `$${(v / 1e9).toFixed(v >= 1e10 ? 1 : 2).replace(/\.?0+$/, '')}${short ? 'bn' : ' billion'}`
  if (v >= 1e6) return `$${Math.round(v / 1e6).toLocaleString('en-GB')}${short ? 'm' : ' million'}`
  return `$${Math.round(v).toLocaleString('en-GB')}`
}
