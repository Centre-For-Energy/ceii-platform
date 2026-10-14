/**
 * Independent press coverage of the Centre, verified against each article
 * (outlet, date and headline). Summaries are the Centre's own words; the
 * original publishers remain the source of record. Add new coverage here.
 */
export interface Coverage { date: string; outlet: string; headline: string; url: string; summary: string }

export const PRESS: Coverage[] = [
  {
    date: '2024-07-18', outlet: 'ThisDay', headline: 'Grema Sulaiman Proposes NET-FUND For Nigeria',
    url: 'https://www.thisdaylive.com/2024/07/18/grema-sulaiman-proposes-net-fund-for-nigeria/',
    summary: 'At the African Natural Resources and Energy Investment Summit in Abuja, the Centre’s Director General set out the Nigeria Energy Transition Fund, a blended-finance vehicle with private investors as limited partners and government as regulator, treating gas as a transition fuel.',
  },
  {
    date: '2024-07-09', outlet: 'Daily Trust', headline: 'Centre for Energy DG Visits IBB in Minna',
    url: 'https://dailytrust.com/centre-for-energy-dg-visits-ibb-in-minna/',
    summary: 'Grema Sulaiman visited former Head of State General Ibrahim Badamasi Babangida in Minna, Niger State, to introduce the Centre and its plans for energy innovation and investment in Nigeria.',
  },
  {
    date: '2024-06-21', outlet: 'Nigerian Tribune', headline: 'How I’m advancing energy investment, innovation — Grema Sulaiman',
    url: 'https://tribuneonlineng.com/how-im-advancing-energy-investment-innovation-grema-sulaiman/',
    summary: 'A profile of the Centre’s founder and its role as a meeting point for industry professionals, researchers and policymakers working on Nigeria’s and Africa’s energy sector.',
  },
  {
    date: '2022-01-01', outlet: 'The Guardian Nigeria', headline: 'CEII appoints founder as director general',
    url: 'https://guardian.ng/news/ceii-appoints-founder-as-director-general/',
    summary: 'The Centre announced the appointment of its founder, Grema Sulaiman, as Director General, to lead its work in research, investment advisory, industry data and human capital development.',
  },
]
