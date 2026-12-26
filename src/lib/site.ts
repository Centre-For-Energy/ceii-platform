/**
 * Institutional content and information architecture.
 *
 * Content authority: institutional statements come only from CEII-published
 * sources — the approved organisation profile (github.com/Centre-For-Energy),
 * the recovered centreforenergy.org archive (about, objectives, leadership,
 * 2024 article), and CEII's own letterhead and membership artwork. Nothing
 * here is invented; where a source is silent, the page says less.
 * Client proposals and correspondence in Assets/ are confidential and are
 * not quoted.
 */
import { INDICATORS, THEMES } from './data/indicators'
import { PLANS } from './transition'
import { env } from './env'

export const ORG = {
  name: 'Centre for Energy Investment and Innovation',
  short: 'CEII',
  founded: 2022,
  mission: 'Accelerating investment and innovation within the global energy industry',
  /** Source: CEII's published tagline (LinkedIn and Instagram profiles). */
  vision: 'Accelerating energy sustainability, innovation and investment to champion global development',
  domain: 'centreforenergy.org',
  email: 'info@centreforenergy.org',
  /** Official line, E.164 for tel: links and structured data. */
  phone: '+2348055551294',
  phoneDisplay: '+234 805 555 1294',
  /** Headquarters first. */
  offices: [
    { city: 'Abuja', label: 'Headquarters', lines: ['05 Bobo Street', 'Maitama', 'Abuja 900271, Nigeria'], street: '05 Bobo Street, Maitama', locality: 'Abuja', region: 'Federal Capital Territory', postal: '900271' },
    { city: 'Lagos', label: 'Lagos office', lines: ['05 Aso Street', 'Ikoyi', 'Lagos, Nigeria'], street: '05 Aso Street, Ikoyi', locality: 'Lagos', region: 'Lagos', postal: '' },
  ],
  /** Every X link on the site and in emails follows this; turn off if the account is ever out of CEII's control. */
  xActive: true,
  xHandle: 'CentreforEnergy',
  x: 'https://x.com/CentreforEnergy',
  github: 'https://github.com/Centre-For-Energy',
  linkedin: 'https://www.linkedin.com/company/centreforenergy.org',
  instagram: 'https://www.instagram.com/centreforenergy/',
  wikidata: 'https://www.wikidata.org/wiki/Q141728298',
  /** Google Business Profile (Knowledge Graph /g/11zyg61rnl). */
  maps: 'https://www.google.com/maps?cid=15129410543444802702',
  geo: { lat: 9.080102, lng: 7.4988156 },
}

/** The subdomain sites (fund., finance., terminal.); in development, paths on the local server. */
export const FUND_ORIGIN = env('FUND_ORIGIN') ?? `https://fund.${ORG.domain}`
export const FINANCE_ORIGIN = env('FINANCE_ORIGIN') ?? `https://finance.${ORG.domain}`
export const TERMINAL_ORIGIN = env('TERMINAL_ORIGIN') ?? `https://terminal.${ORG.domain}`
export const TERMINAL_URL = `${TERMINAL_ORIGIN}/`

export const OVERVIEW =
  'CEII is a multi-disciplinary hub for energy knowledge, investment and innovation, working with experts, governments and industry across Africa and the world. Founded in 2022, the Centre is an advisory and investment facilitation organisation for the exchange of knowledge, technological innovation and opportunity across the energy sector, with emphasis on energy security, energy transition and sustainable development.'

export const COMMITMENT =
  'We are committed to driving sustainable growth in the energy sector, promoting responsible investment, and ensuring a secure and reliable energy supply for generations to come.'

/** Source: legacy objectives page (wording preserved, lightly edited). */
export const OBJECTIVES = [
  'Create a platform for conversations on transformation plans and the energy transition drive across all sectors.',
  'Drive in-depth research and learning within the energy sector to gain insight into models of sustainable investing.',
  'Develop human capital expertise within the energy sector.',
  'Advise organisations within the energy and financing framework on investment decisions in the energy transition era.',
  'Engage governments on the best policies to aid the growth and development of the energy industry.',
  'Drive innovative approaches to the complexities of the oil and gas sector, promoting natural gas investment and proper stakeholder engagement.',
  'Help the finance industry make sense of the transitions happening within the energy industry.',
]

/** Source: approved organisation profile — "What We Do". */
export const PRACTICE = [
  { id: 'investment-advisory', title: 'Energy investment advisory', text: 'Governance and investment frameworks for national and state governments, including Niger State and Liberia.' },
  { id: 'sovereign-funds', title: 'Sovereign fund development', text: 'Designing sovereign and blended-finance vehicles, such as the proposed Nigeria Energy Transition Fund.' },
  { id: 'transition-strategy', title: 'Energy transition strategy', text: 'National decarbonisation roadmaps and transition planning.' },
  { id: 'policy', title: 'Policy advocacy', text: 'Advising governments on energy policy and regulatory reform.' },
  { id: 'human-capital', title: 'Human capital development', text: 'Training programmes, learning frameworks and capacity building.' },
  { id: 'research', title: 'Research and publications', text: 'Energy market analysis, and open energy data for 217 economies through the CEII Energy Terminal.' },
]

/** Source: approved organisation profile — "Key Initiatives". */
export const INITIATIVES = [
  { id: 'netfund', title: 'Nigeria Energy Transition Fund', abbr: 'NETFUND', text: 'Attracting foreign direct investment into Nigeria’s energy sector.', place: 'Nigeria' },
  { id: 'new-niger', title: 'New Niger Governance and Investment Framework', abbr: null, text: 'Sovereign investment framework for Niger State.', place: 'Niger State' },
  { id: 'new-liberia', title: 'New Liberia Governance and Investment Framework', abbr: 'NLGIF', text: 'Strategic roadmap for the Republic of Liberia.', place: 'Liberia' },
  { id: 'decarbonisation', title: 'National Decarbonisation Programme', abbr: null, text: 'Roadmap development for Nigeria’s decarbonisation efforts.', place: 'Nigeria' },
]

/** Source: approved organisation profile — "Our Focus". */
export const FOCUS = [
  { title: 'Africa-centric energy solutions', text: 'Driving sustainable energy across the continent.' },
  { title: 'Investment facilitation', text: 'Connecting global capital with African energy opportunities.' },
  { title: 'Energy transition', text: 'Supporting the shift to clean and renewable energy.' },
  { title: 'Governance frameworks', text: 'Building transparent, investor-friendly regulatory environments.' },
  { title: 'Data-driven insights', text: 'Research and analysis for informed decision-making.' },
]

/** Source: legacy leadership page (2023) and CEII article (2024). */
export const GOVERNANCE = {
  bodies: [
    { title: 'Governing Board', text: 'Led by the Chairman of the Governing Board, the Centre’s highest governing authority, which also governs the Advisory Board.' },
    { title: 'Advisory Board', text: 'Advises the Centre and is governed by the Chairman of the Governing Board.' },
    { title: 'Management Board', text: 'The Centre’s management tier, led through the Office of the Director General.' },
  ],
  dg: {
    name: 'Grema Sulaiman',
    role: 'Director General',
    text: 'Appointed the Centre’s Director General in 2022 and since named Chairman, he leads its work convening industry professionals, researchers and policymakers, and has built partnerships in support of energy projects and initiatives across Nigeria and Africa.',
    quote: 'Architecting high-level frameworks that bridge international capital, state policy and localised energy infrastructure across the global south.',
    quoteYear: 2024,
  },
}

/** Plain statement of who membership is for; the artwork beside it carries its own promotional text. */
export const MEMBERSHIP =
  'Membership is open to professionals and organisations working in, investing in or regulating the energy sector. Categories and terms are agreed with each applicant.'

/* ── Navigation ───────────────────────────────────────────────────────── */

export interface NavLink {
  href: string
  label: string
  note?: string
}
export interface NavGroup {
  id: string
  label: string
  href: string
  summary: string
  links: NavLink[]
  /** Shown in the header bar (all groups appear in the directory and footer). */
  primary?: boolean
}

export const NAV: NavGroup[] = [
  {
    id: 'centre', label: 'The Centre', href: '/about', primary: true,
    summary: 'Who we are, who leads us and how we are governed.',
    links: [
      { href: '/about', label: 'About CEII' },
      { href: '/about#leadership', label: 'Leadership' },
      { href: '/about/governance', label: 'Governance' },
      { href: '/about#mandate', label: 'Mandate and objectives' },
      { href: '/membership', label: 'Membership' },
      { href: '/about/media', label: 'CEII in the media' },
      { href: '/contact', label: 'Contact the Centre' },
    ],
  },
  {
    id: 'countries', label: 'Countries', href: '/countries', primary: true,
    summary: 'Energy profiles for every country and region in the world.',
    links: [
      { href: '/countries', label: 'All 217 economies' },
      { href: '/countries/nigeria', label: 'Nigeria' },
      { href: '/countries/united-states', label: 'United States' },
      { href: '/countries/china', label: 'China' },
      { href: '/countries/india', label: 'India' },
      { href: '/countries/germany', label: 'Germany' },
      { href: '/countries/brazil', label: 'Brazil' },
      { href: '/countries/south-africa', label: 'South Africa' },
      { href: '/countries/saudi-arabia', label: 'Saudi Arabia' },
    ],
  },
  {
    id: 'programmes', label: 'Programmes', href: '/programmes',
    summary: 'Advisory practice, initiatives and the frameworks behind them.',
    links: [
      { href: '/programmes', label: 'All programmes' },
      ...INITIATIVES.map((i) => ({ href: `/programmes#${i.id}`, label: i.title })),
    ],
  },
  {
    id: 'finance', label: 'Finance', href: `${FINANCE_ORIGIN}/`, primary: true,
    summary: 'Energy finance, tracked in the open, and the Centre’s fund-design practice.',
    links: [
      { href: `${FINANCE_ORIGIN}/`, label: 'CEII Energy Finance' },
      { href: `${FINANCE_ORIGIN}/projects`, label: 'Energy finance tracker' },
      { href: `${FINANCE_ORIGIN}/countries`, label: 'Energy finance by country' },
      { href: `${FINANCE_ORIGIN}/lenders`, label: 'Who finances energy' },
      { href: `${FINANCE_ORIGIN}/guide`, label: 'How energy projects are financed' },
      { href: `${FUND_ORIGIN}/`, label: 'CEII Fund Advisory' },
      { href: `${FUND_ORIGIN}/netfund`, label: 'NETFUND' },
    ],
  },
  {
    id: 'transition', label: 'Transition', href: '/transition', primary: true,
    summary: 'Global and national transition frameworks, explained.',
    links: [
      { href: '/transition', label: 'All transition plans' },
      ...PLANS.map((p) => ({ href: `/transition/${p.slug}`, label: p.name })),
    ],
  },
  {
    id: 'intelligence', label: 'Terminal', href: TERMINAL_URL, primary: true,
    summary: 'The CEII Energy Terminal and the market, power and solar intelligence behind it.',
    links: [
      { href: TERMINAL_URL, label: 'CEII Energy Terminal' },
      { href: '/prices', label: 'Energy and commodity prices' },
      { href: '/exchange-rates', label: 'Exchange rates' },
      { href: '/electricity-prices', label: 'Electricity prices in Europe' },
      { href: '/fuel-prices', label: 'Fuel prices by country' },
      { href: '/rankings', label: 'World energy rankings' },
      { href: '/intelligence/markets', label: 'Markets overview' },
      { href: '/intelligence/power', label: 'Power infrastructure map' },
      { href: '/intelligence/solar', label: 'Solar resource' },
    ],
  },
  {
    id: 'news', label: 'Newsroom', href: '/news', primary: true,
    summary: 'Energy reporting from the CEII Desk, with the Centre’s insights, events and publications.',
    links: [
      { href: '/news', label: 'Energy newsroom' },
      { href: '/news/standards', label: 'Newsroom standards' },
      { href: '/about/media', label: 'CEII in the media' },
      { href: '/insights', label: 'CEII insights' },
      { href: '/events', label: 'Energy events calendar' },
      { href: '/publications', label: 'Publications' },
      { href: '/research', label: 'Research agenda' },
      { href: '/newsletter', label: 'The Energy Brief newsletter' },
      { href: '/watchlist', label: 'Country and fuel watchlist' },
    ],
  },
  {
    id: 'data', label: 'Data', href: '/data', primary: true,
    summary: 'Documented datasets with sources, units and revision dates.',
    links: [
      { href: '/data', label: 'Data catalogue' },
      ...Object.entries(THEMES).map(([id, t]) => ({ href: `/data#${id}`, label: t.title })),
      { href: '/data/api', label: 'Open data API' },
      { href: '/sources', label: 'Sources and methodology' },
      { href: '/methodology', label: 'Methodology' },
      { href: '/glossary', label: 'Energy glossary' },
    ],
  },
]

export const FOOTER_EXTRA = {
  indicators: INDICATORS.slice(0, 8).map((i) => ({ href: `/data/indicators/${i.slug}`, label: i.short })),
  help: [
    { href: '/watchlist', label: 'Country and fuel alerts' },
    { href: '/accessibility', label: 'Accessibility' },
    { href: '/legal/privacy', label: 'Privacy notice' },
    { href: '/legal/cookies', label: 'Cookies and storage' },
    { href: '/legal/terms', label: 'Terms of use' },
    { href: '/corrections', label: 'Corrections log' },
    { href: '/legal/credits', label: 'Image and data credits' },
    { href: '/site-map', label: 'Site map' },
  ],
}

/* ── People ───────────────────────────────────────────────────────────── */

/**
 * Leadership shown on the homepage and /about#leadership. Photos are
 * cropped from CEII's official portrait and staff ID artwork (faces only;
 * no ID numbers, QR codes or barcodes are published). Titles per CEII.
 */
export const LEADERSHIP = [
  {
    id: 'grema-sulaiman',
    name: 'Grema Sulaiman',
    short: 'Grema Sulaiman',
    role: 'Chairman, The Centre For Energy Investment And Innovation (CEII)',
    roleShort: 'Chairman',
    photo: '/team/grema-sulaiman',
    bio: 'Grema Sulaiman is a prominent African energy industry leader and the Chairman of the Centre for Energy Investment and Innovation. He architects high-level frameworks that bridge international capital, state policy and localised energy infrastructure across sub-Saharan Africa’s evolving power landscape.',
    about: [
      'Grema Sulaiman is a prominent African energy industry leader and a philosopher of high-impact strategies dedicated to pioneering sustainable economic frameworks across the Global South. As the Chairman of the Centre for Energy Investment and Innovation (CEII), he serves as a vital institutional anchor — architecting high-level frameworks that bridge international capital, state policy and localised energy infrastructure to navigate the complexities of sub-Saharan Africa’s evolving power landscape.',
      'Equipped with a sound academic foundation in communications and specialised executive credentials in Strategy and Leadership, Sulaiman has a proven track record of driving disruptive market strategies. Before steering CEII’s strategic governance mandates, he engineered pioneering market initiatives such as BuyFuel, a trailblazing venture recognised as one of Africa’s first e-commerce solutions designed to digitalise and transparently manage retail downstream fuel logistics.',
      'His visionary leadership centres on the execution of pragmatic, data-driven development projects while promoting a global “Just Energy Transition” narrative for developing economies. He gained widespread recognition for conceptualising the Nigeria Energy Transition Fund (NET-FUND) as a pioneer blueprint championing a “blended financing” framework — positioning domestic gas as an indispensable transition fuel while aggressively scaling up decentralised renewable networks.',
      'Grema Sulaiman is an influential voice in the global energy governance space, actively interfacing with international financial institutions and state regulators to shape equitable policies.',
    ],
    quote: 'Architecting high-level frameworks that bridge international capital, state policy and localised energy infrastructure across the global south.',
  },
  {
    id: 'goni-sulaiman',
    name: 'Goni Sulaiman A.',
    short: 'Goni Sulaiman A.',
    role: 'Personal Assistant',
    photo: '/team/goni-sulaiman',
    bio: null,
    about: [] as string[],
    quote: null,
  },
] as const

/* ── Approach (source: CEII submission to the TotalEnergies Startupper programme, in the Director General’s words) ── */
export const APPROACH = {
  framework: 'A Just Energy Transition Framework for Africa, built through partnership and collaboration',
  points: [
    { title: 'Conversation', text: 'Convening government, industry and investors to discuss transition plans and how each sector moves to cleaner energy.' },
    { title: 'Research', text: 'In-depth research and learning to understand the models of sustainable investing across the energy industry.' },
    { title: 'Advisory', text: 'The CEII Research and Advisory Directorate works with organisations and governments on energy transition strategies and informed investment decisions.' },
    { title: 'Capability', text: 'Developing human capital expertise within the energy industry, in urban and rural communities alike.' },
    { title: 'Policy', text: 'Engaging governments on the best policies to aid the growth and development of the energy industry.' },
    { title: 'Gas and value chain', text: 'Promoting investment in natural gas and working with operators, regulators and host communities across the oil and gas value chain.' },
  ],
  belief: 'Without energy the world stops. Every person on the planet is a beneficiary of good, diligent work in energy research and innovation.',
  hub: 'As a hub in the global energy industry, CEII works to propel Nigeria’s and Africa’s growth globally: business-to-business development across the energy value chain, a balanced transition, impact investing in the green economy and responsible investment.',
}
