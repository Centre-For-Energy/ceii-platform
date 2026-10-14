/**
 * Privacy and consent rules by jurisdiction.
 *
 * The site sets no advertising or third-party cookies. Its only optional
 * processing is cookieless, aggregate audience measurement (page and country
 * counts) and remembering display preferences. How those are offered depends
 * on where the visitor is:
 *
 *  - opt-in: nothing optional runs until the visitor agrees (GDPR/ePrivacy
 *    countries, UK, Switzerland, Nigeria, Brazil, India and similar regimes).
 *  - opt-out: optional measurement runs unless the visitor objects; browser
 *    privacy signals (Global Privacy Control, Do Not Track) count as an
 *    objection (US state laws, Canada and elsewhere).
 *
 * The choice is stored in the strictly necessary `ceii_consent` cookie.
 */

export type ConsentModel = 'opt-in' | 'opt-out'
export interface Regime { model: ConsentModel; law: string }

const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ')
const EEA = ['IS', 'LI', 'NO']

const LAWS: Record<string, string> = {
  ...Object.fromEntries([...EU, ...EEA].map((c) => [c, 'the EU General Data Protection Regulation (GDPR) and ePrivacy rules'])),
  GB: 'the UK GDPR, the Data Protection Act 2018 and PECR',
  CH: 'the Swiss Federal Act on Data Protection (revFADP)',
  NG: 'the Nigeria Data Protection Act 2023',
  BR: 'Brazil’s General Data Protection Law (LGPD)',
  IN: 'India’s Digital Personal Data Protection Act 2023',
  ZA: 'South Africa’s Protection of Personal Information Act (POPIA)',
  KE: 'Kenya’s Data Protection Act 2019',
  GH: 'Ghana’s Data Protection Act 2012',
  EG: 'Egypt’s Personal Data Protection Law',
  RW: 'Rwanda’s Law on the Protection of Personal Data and Privacy',
  UG: 'Uganda’s Data Protection and Privacy Act 2019',
  TZ: 'Tanzania’s Personal Data Protection Act 2022',
  MA: 'Morocco’s Law 09-08',
  SA: 'Saudi Arabia’s Personal Data Protection Law',
  AE: 'the UAE Personal Data Protection Law',
  QA: 'Qatar’s Personal Data Privacy Protection Law',
  TR: 'Türkiye’s Personal Data Protection Law (KVKK)',
  CN: 'China’s Personal Information Protection Law (PIPL)',
  JP: 'Japan’s Act on the Protection of Personal Information (APPI)',
  KR: 'Korea’s Personal Information Protection Act (PIPA)',
  SG: 'Singapore’s Personal Data Protection Act (PDPA)',
  AU: 'Australia’s Privacy Act 1988',
  NZ: 'New Zealand’s Privacy Act 2020',
  CA: 'Canada’s PIPEDA and provincial privacy laws',
  US: 'applicable US state privacy laws, including the California Consumer Privacy Act (CCPA/CPRA)',
}

/** Jurisdictions where optional processing waits for consent. */
const OPT_IN = new Set([...EU, ...EEA, 'GB', 'CH', 'NG', 'BR', 'IN', 'ZA', 'KE', 'GH', 'EG', 'RW', 'UG', 'TZ', 'MA', 'SA', 'AE', 'QA', 'TR', 'CN', 'KR'])

export function regimeFor(iso2: string | null | undefined): Regime {
  const c = (iso2 ?? '').toUpperCase()
  // Unknown location: apply the strictest standard.
  if (!c) return { model: 'opt-in', law: 'the data protection law that applies where you are' }
  return { model: OPT_IN.has(c) ? 'opt-in' : 'opt-out', law: LAWS[c] ?? 'the data protection law that applies where you are' }
}

export interface Consent { analytics: boolean; preferences: boolean; at: string }

/** Cookie format: v1.<analytics 0|1>.<preferences 0|1>.<ISO date> */
export function parseConsent(cookieHeader: string | null): Consent | null {
  const m = cookieHeader?.match(/(?:^|;\s*)ceii_consent=v1\.([01])\.([01])\.([0-9TZ:.-]+)/)
  return m ? { analytics: m[1] === '1', preferences: m[2] === '1', at: m[3]! } : null
}

/** Whether aggregate audience measurement may count this request. */
export function mayMeasure(request: Request, iso2: string | null) {
  const c = parseConsent(request.headers.get('cookie'))
  if (c) return c.analytics
  if (request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1') return false
  return regimeFor(iso2).model === 'opt-out'
}
