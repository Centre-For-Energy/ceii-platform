import type { APIRoute } from 'astro'

// Built as a file, so the web server can serve it even while the app restarts.
export const prerender = true
import { ORG, OVERVIEW } from '@/lib/site'
import { SITE } from '@/lib/seo'

/** A plain-text guide to the site for AI assistants and answer engines (llmstxt.org). */
export const GET: APIRoute = () => {
  const l = (title: string, path: string, note: string) => `- [${title}](${SITE}${path}): ${note}`
  const body = [
    `# ${ORG.name} (${ORG.short})`,
    '',
    `> ${OVERVIEW}`,
    '',
    `Headquarters: ${ORG.offices[0]!.lines.join(', ')}. Contact: ${ORG.email}, ${ORG.phoneDisplay}. Founded ${ORG.founded}.`,
    '',
    '## The Centre',
    l('About CEII', '/about', 'mission, leadership and objectives, with answers to common questions'),
    l('Governance', '/about/governance', 'how the Centre is governed'),
    l('Programmes', '/programmes', 'advisory practice and initiatives'),
    l('CEII in the media', '/about/media', 'independent press coverage'),
    '',
    '## Energy data (sourced, updated continuously)',
    `- [Energy Terminal](https://terminal.${ORG.domain}/): live benchmarks, currencies, European power and 217 country profiles`,
    l('Energy and commodity prices', '/prices', 'Brent, WTI, gas, refined products and metals, with history and CSV'),
    l('Electricity prices', '/electricity-prices', 'European day-ahead wholesale prices by country (ENTSO-E)'),
    l('Fuel prices', '/fuel-prices', 'retail petrol and diesel prices by country'),
    l('Exchange rates', '/exchange-rates', 'reference rates including the naira'),
    l('Country profiles', '/countries', 'energy and economy indicators for 217 economies'),
    l('Rankings', '/rankings', 'countries ranked by production, consumption and mix'),
    l('Data catalogue', '/data', 'every dataset with its source and licence'),
    l('Sources and methodology', '/sources', 'publishers, licences and update frequency of each feed'),
    l('Methodology', '/methodology', 'how CEII treats indicators, prices, rankings and corrections'),
    l('Corrections log', '/corrections', 'confirmed errors, what changed and when'),
    '',
    '## News',
    l('Newsroom', '/news', 'CEII Desk reporting on energy, each article listing its sources'),
    l('Newsroom standards', '/news/standards', 'how CEII Desk articles are produced and corrected'),
    l('The Energy Brief', '/newsletter', 'the Centre’s newsletter, every Wednesday and Sunday'),
    l('Watchlist and alerts', '/watchlist', 'email alerts for chosen countries and fuels, with double opt-in and one-click unsubscribe'),
    l('Energy events calendar', '/events', 'upcoming energy conferences, trainings and webinars worldwide (IEA, energypedia and the Centre), with an iCalendar feed'),
    '',
    '## Finance (finance.centreforenergy.org and fund.centreforenergy.org)',
    `- [CEII Energy Finance](https://finance.${ORG.domain}/): open tracking of development finance for energy`,
    `- [Energy finance tracker](https://finance.${ORG.domain}/projects): every active World Bank energy project`,
    `- [Energy finance by country](https://finance.${ORG.domain}/countries): commitments, projects and the access gap per country`,
    `- [Who finances energy](https://finance.${ORG.domain}/lenders): development banks, climate funds and Nigerian institutions`,
    `- [How energy projects are financed](https://finance.${ORG.domain}/guide): a plain guide to project finance`,
    `- [CEII Fund Advisory](https://fund.${ORG.domain}/): the Centre’s fund-design practice and NETFUND; CEII is not a lender`,
    '',
    '## Other languages',
    l('Français', '/fr', 'the Centre in French'),
    l('Deutsch', '/de', 'the Centre in German'),
    l('العربية', '/ar', 'the Centre in Arabic'),
    '',
  ].join('\n')
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } })
}
