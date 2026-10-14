/**
 * Nigeria's energy transition frameworks. Facts are limited to what the
 * official documents and their published summaries state; every plan links
 * to a primary or authoritative source. The "CEII view" lines are the
 * Centre's own framing and are labelled as such on the page.
 */
export type Scope = 'Global' | 'Africa' | 'Nigeria'

export interface Plan {
  slug: string
  scope: Scope
  name: string
  short: string
  kind: 'Plan' | 'Commitment' | 'Law' | 'Programme' | 'Compact' | 'CEII initiative'
  year: number
  /** Span shown on the horizon chart. */
  span: [number, number]
  image: string
  summary: string
  facts: { value: string; label: string }[]
  body: string[]
  targets: string[]
  ceiiView: string
  sources: { label: string; href: string }[]
  related: { href: string; label: string }[]
}

/** When these summaries were last checked against their primary sources. Update on every content review. */
export const PLANS_REVIEWED = '2026-10-13'

export const PLANS: Plan[] = [
  {
    slug: 'paris-agreement',
    scope: 'Global',
    name: 'Paris Agreement',
    short: 'Paris',
    kind: 'Commitment',
    year: 2015,
    span: [2015, 2050],
    image: 'offshore-wind',
    summary: 'The global climate treaty: hold warming well below 2°C and pursue efforts to limit it to 1.5°C, with national plans ratcheted up every five years.',
    facts: [
      { value: '1.5°C', label: 'Temperature limit countries pursue efforts towards' },
      { value: '2015', label: 'Adopted at COP21 in Paris' },
      { value: '5 yrs', label: 'Cycle for submitting stronger national plans (NDCs)' },
    ],
    body: [
      'The Paris Agreement was adopted at COP21 in December 2015 and entered into force in November 2016. Nearly every country is a party. It commits them to hold the increase in global average temperature to well below 2°C above pre-industrial levels and to pursue efforts to limit it to 1.5°C.',
      'Each party sets out its own Nationally Determined Contribution and is expected to submit a stronger one every five years. A global stocktake assesses collective progress, also every five years.',
    ],
    targets: [
      'Well below 2°C of warming, pursuing 1.5°C',
      'National climate plans (NDCs) strengthened every five years',
      'Finance flows consistent with low-emission, climate-resilient development',
    ],
    ceiiView:
      'Paris turned climate policy into an investment signal: every NDC is, in effect, a national demand forecast for clean energy, grids and efficiency. The countries that translate their NDCs into project pipelines will capture the capital.',
    sources: [{ label: 'UNFCCC: The Paris Agreement', href: 'https://unfccc.int/process-and-meetings/the-paris-agreement' }],
    related: [
      { href: '/data/indicators/co2-total', label: 'Total CO₂ by country' },
      { href: '/data/indicators/co2-per-capita', label: 'CO₂ per person' },
    ],
  },
  {
    slug: 'uae-consensus',
    scope: 'Global',
    name: 'UAE Consensus (COP28)',
    short: 'UAE Consensus',
    kind: 'Commitment',
    year: 2023,
    span: [2023, 2050],
    image: 'solar-thermal',
    summary: 'The first global stocktake’s outcome: triple renewable capacity and double energy-efficiency improvements by 2030, and transition away from fossil fuels in energy systems.',
    facts: [
      { value: '3×', label: 'Global renewable capacity by 2030' },
      { value: '2×', label: 'Annual rate of energy-efficiency improvement by 2030' },
      { value: '2050', label: 'Net zero, in keeping with the science' },
    ],
    body: [
      'At COP28 in Dubai in December 2023, parties concluded the first global stocktake under the Paris Agreement. The decision calls on countries to contribute to tripling global renewable energy capacity and doubling the global average annual rate of energy-efficiency improvements by 2030.',
      'It also calls for transitioning away from fossil fuels in energy systems in a just, orderly and equitable manner, accelerating action in this decade, so as to achieve net zero by 2050 in keeping with the science.',
    ],
    targets: [
      'Tripling global renewable energy capacity by 2030',
      'Doubling the rate of energy-efficiency improvement by 2030',
      'Transitioning away from fossil fuels in energy systems',
      'Net-zero emissions by 2050',
    ],
    ceiiView:
      'Tripling renewables is a capital-allocation target before it is an engineering one. Emerging economies, where the cost of capital is highest, are where the target is won or lost.',
    sources: [{ label: 'UNFCCC: Outcome of the first global stocktake', href: 'https://unfccc.int/topics/global-stocktake' }],
    related: [
      { href: '/data/indicators/renewable-electricity-ex-hydro', label: 'Solar, wind and other renewables by country' },
      { href: '/data/indicators/energy-intensity', label: 'Energy intensity by country' },
    ],
  },
  {
    slug: 'sdg-7',
    scope: 'Global',
    name: 'Sustainable Development Goal 7',
    short: 'SDG 7',
    kind: 'Commitment',
    year: 2015,
    span: [2015, 2030],
    image: 'solar-irrigation',
    summary: 'The UN goal to ensure access to affordable, reliable, sustainable and modern energy for all by 2030.',
    facts: [
      { value: '2030', label: 'Target year for universal energy access' },
      { value: '7.1', label: 'Universal access to electricity and clean cooking' },
      { value: '7.2', label: 'Substantially more renewables in the energy mix' },
      { value: '7.3', label: 'Double the rate of energy-efficiency improvement' },
    ],
    body: [
      'Sustainable Development Goal 7, adopted by all UN member states in 2015, commits the world to affordable, reliable, sustainable and modern energy for all by 2030.',
      'Its targets cover universal access to electricity and clean cooking, a substantial increase in the share of renewable energy, and a doubling of the global rate of improvement in energy efficiency. Progress is tracked with the indicators on this site.',
    ],
    targets: [
      'Universal access to affordable, reliable and modern energy services',
      'A substantially higher share of renewable energy',
      'Double the global rate of improvement in energy efficiency',
    ],
    ceiiView:
      'SDG 7 is measurable, which makes it useful: access, renewables and efficiency are tracked for every country on this platform. The gap is concentrated, and so is the opportunity.',
    sources: [{ label: 'UN SDG 7', href: 'https://sdgs.un.org/goals/goal7' }],
    related: [
      { href: '/data/indicators/electricity-access', label: 'Access to electricity by country' },
      { href: '/data/indicators/clean-cooking', label: 'Clean cooking by country' },
    ],
  },
  {
    slug: 'energy-transition-plan',
    scope: 'Nigeria',
    name: 'Nigeria Energy Transition Plan',
    short: 'ETP',
    kind: 'Plan',
    year: 2022,
    span: [2022, 2060],
    image: 'solar-karibib',
    summary: 'Nigeria’s roadmap to universal energy access by 2030 and a carbon-neutral energy system by 2060.',
    facts: [
      { value: '2060', label: 'Net-zero target year for the energy system' },
      { value: '$410bn', label: 'Estimated investment needed to reach net zero' },
      { value: '$10bn+', label: 'Additional investment needed every year' },
      { value: '5', label: 'Sectors: power, cooking, oil and gas, transport, industry' },
    ],
    body: [
      'The Federal Government launched the Energy Transition Plan in August 2022. It sets out how Nigeria can deliver universal energy access by 2030 while decarbonising its energy system to net zero by 2060, without sacrificing growth.',
      'The plan works sector by sector — power, cooking, oil and gas, transport and industry — and treats natural gas as a transition fuel while solar and other renewables scale up. It estimates a total investment requirement of about $410 billion to 2060, or at least $10 billion a year above business as usual.',
      'At its launch, the World Bank and the US Export–Import Bank (through Sun Africa) announced roughly $3 billion in support.',
    ],
    targets: [
      'Universal access to electricity and clean cooking by 2030',
      'Net-zero emissions from the energy sector by 2060',
      'Gas as the bridge fuel for power, cooking and industry in the medium term',
      'Large-scale deployment of solar, including distributed systems and mini-grids',
    ],
    ceiiView:
      'The plan is credible on direction and clear on the size of the bill. The binding constraint is capital: closing a financing gap of over $10 billion a year requires bankable projects, reliable revenue in the power sector and investment vehicles that domestic and international capital trust.',
    sources: [
      { label: 'Energy Transition Office (energytransition.gov.ng)', href: 'https://energytransition.gov.ng/' },
      { label: 'SEforALL: Nigeria Energy Transition Plan', href: 'https://www.seforall.org/' },
    ],
    related: [
      { href: '/data/indicators/electricity-access', label: 'Access to electricity' },
      { href: '/data/indicators/clean-cooking', label: 'Clean cooking access' },
      { href: '/data/indicators/co2-per-capita', label: 'CO₂ per person' },
    ],
  },
  {
    slug: 'nationally-determined-contribution',
    scope: 'Nigeria',
    name: 'Nigeria’s Nationally Determined Contribution',
    short: 'NDC',
    kind: 'Commitment',
    year: 2021,
    span: [2021, 2030],
    image: 'national-assembly',
    summary: 'Nigeria’s emissions pledge under the Paris Agreement: 20% below business as usual by 2030 on its own, 47% with international support.',
    facts: [
      { value: '20%', label: 'Unconditional cut below business as usual by 2030' },
      { value: '47%', label: 'Conditional cut, with international support' },
      { value: '2018', label: 'Updated base year for the emissions assessment' },
      { value: '2030', label: 'Target year' },
    ],
    body: [
      'Nigeria submitted its updated Nationally Determined Contribution in 2021. It kept the unconditional target at 20% below business-as-usual emissions by 2030 and raised the conditional target, which depends on international finance, technology and capacity support, from 45% to 47%.',
      'The update moved the base year for the greenhouse-gas assessment from 2010 to 2018 and widened the scope to include an enhanced waste-sector contribution, water resources and nature-based solutions.',
    ],
    targets: [
      '20% reduction below business as usual by 2030 (unconditional)',
      '47% reduction below business as usual by 2030 (conditional on support)',
      'Broader coverage including waste, water and nature-based solutions',
    ],
    ceiiView:
      'The gap between 20% and 47% is the size of the opportunity for climate finance in Nigeria. Projects that can show measurable emissions reductions are positioned to draw on that international support.',
    sources: [
      { label: 'UNFCCC NDC Registry', href: 'https://unfccc.int/NDCREG' },
      { label: 'Climate Action Tracker: Nigeria', href: 'https://climateactiontracker.org/countries/nigeria/' },
    ],
    related: [
      { href: '/data/indicators/co2-per-capita', label: 'CO₂ per person' },
      { href: '/data/indicators/renewable-energy-share', label: 'Renewables in final energy' },
    ],
  },
  {
    slug: 'climate-change-act',
    scope: 'Nigeria',
    name: 'Nigeria Climate Change Act 2021',
    short: 'Climate Act',
    kind: 'Law',
    year: 2021,
    span: [2021, 2070],
    image: 'national-assembly',
    summary: 'The law that puts Nigeria’s net-zero ambition on a statutory footing and creates the National Council on Climate Change.',
    facts: [
      { value: '18 Nov 2021', label: 'Signed into law' },
      { value: '2050–2070', label: 'Statutory window for net-zero emissions' },
      { value: 'NCCC', label: 'National Council on Climate Change established' },
    ],
    body: [
      'President Muhammadu Buhari signed the Climate Change Act on 18 November 2021, shortly after Nigeria committed at COP26 in Glasgow to reach net zero by 2060.',
      'The Act sets the objective of achieving net-zero emissions between 2050 and 2070, establishes the National Council on Climate Change to coordinate implementation, and charges it with the National Climate Change Action Plan.',
    ],
    targets: [
      'Net-zero greenhouse-gas emissions between 2050 and 2070',
      'Mainstreaming climate action into national planning',
      'A coordinating council for climate policy across government',
    ],
    ceiiView:
      'A statutory target gives investors something policy statements cannot: durability across administrations. The Council’s capacity to coordinate ministries will determine how much of that durability is real.',
    sources: [
      { label: 'Climate Change Laws of the World: Nigeria', href: 'https://climate-laws.org/geographies/nigeria' },
      { label: 'National Council on Climate Change', href: 'https://natccc.gov.ng/' },
    ],
    related: [{ href: '/data/indicators/co2-per-capita', label: 'CO₂ per person' }],
  },
  {
    slug: 'electricity-act-2023',
    scope: 'Nigeria',
    name: 'Nigeria Electricity Act 2023',
    short: 'Electricity Act',
    kind: 'Law',
    year: 2023,
    span: [2023, 2035],
    image: 'abuja-grid',
    summary: 'The law that ended the federal monopoly on electricity regulation and lets states build their own electricity markets.',
    facts: [
      { value: 'June 2023', label: 'Signed into law by President Bola Tinubu' },
      { value: '36', label: 'States empowered to regulate their own electricity markets' },
      { value: 'IRP', label: 'Integrated resource planning across all sources' },
    ],
    body: [
      'The Electricity Act 2023 replaced the Electric Power Sector Reform Act of 2005. Its most significant change is that states can now make laws for and regulate electricity generation, transmission and distribution within their borders, while NERC continues to regulate the national market and interstate supply.',
      'The Act also calls for integrated resource planning that recognises all sources of generation and supports the integration of renewable energy into the mix. Several states, including Lagos, Edo and Kaduna, have moved to establish their own electricity markets.',
    ],
    targets: [
      'Decentralised, state-level electricity markets',
      'Integrated resource planning across generation sources',
      'Greater room for renewables, mini-grids and embedded generation',
    ],
    ceiiView:
      'Thirty-six potential regulators create thirty-six potential markets. States that move first with clear tariff and licensing rules will attract the capital for embedded generation and mini-grids.',
    sources: [
      { label: 'Nigerian Electricity Regulatory Commission', href: 'https://nerc.gov.ng/' },
    ],
    related: [
      { href: '/intelligence/power', label: 'Power infrastructure map' },
      { href: '/data/indicators/transmission-losses', label: 'T&D losses' },
    ],
  },
  {
    slug: 'decade-of-gas',
    scope: 'Nigeria',
    name: 'Nigeria Decade of Gas',
    short: 'Decade of Gas',
    kind: 'Programme',
    year: 2021,
    span: [2021, 2030],
    image: 'offshore-holstein',
    summary: 'The Federal Government’s declaration of 2021–2030 as the decade to grow domestic gas production and use.',
    facts: [
      { value: '2021–2030', label: 'Declared Decade of Gas' },
      { value: 'Dec 2020', label: 'National Gas Expansion Programme launched' },
      { value: '72.9%', label: 'Share of electricity from gas (World Bank, 2024)' },
    ],
    body: [
      'The Federal Government designated 2021 to 2030 as Nigeria’s Decade of Gas, aiming to accelerate gas production and utilisation for domestic use and export. It builds on the National Gas Expansion Programme, launched in December 2020 to make gas the preferred, cleaner and cheaper fuel for households, transport and industry.',
      'Gas already dominates grid electricity, and the programme underpins efforts on LPG for cooking and compressed natural gas for transport.',
    ],
    targets: [
      'Higher domestic gas production and utilisation',
      'LPG adoption for clean cooking',
      'CNG for transport and industry',
      'Gas-to-power as the backbone of grid supply',
    ],
    ceiiView:
      'Gas is both Nigeria’s transition fuel and the grid’s biggest constraint: plants sit idle when supply fails. Midstream infrastructure and pricing that pays producers to supply the domestic market matter more than headline reserves.',
    sources: [
      { label: 'NNPC Limited', href: 'https://nnpcgroup.com/' },
    ],
    related: [
      { href: '/data/indicators/electricity-from-gas', label: 'Gas in the power mix' },
      { href: '/data/indicators/gas-rents', label: 'Natural gas rents' },
    ],
  },
  {
    slug: 'mission-300-energy-compact',
    scope: 'Africa',
    name: 'Mission 300 and Nigeria’s Energy Compact',
    short: 'Mission 300',
    kind: 'Compact',
    year: 2025,
    span: [2025, 2030],
    image: 'minigrid-bayelsa',
    summary: 'Nigeria’s commitments under the World Bank and African Development Bank drive to connect 300 million Africans to electricity by 2030.',
    facts: [
      { value: '300m', label: 'Africans to be connected by 2030 under Mission 300' },
      { value: '22% → 50%', label: 'Renewables in Nigeria’s generation mix' },
      { value: '4% → 9%', label: 'Annual pace of new electricity access' },
      { value: '2030', label: 'Universal access target year' },
    ],
    body: [
      'Mission 300 is a World Bank and African Development Bank initiative to connect 300 million people in Africa to electricity by 2030 — 250 million through the World Bank Group and 50 million through the AfDB. Nigeria is among the first group of countries to adopt a National Energy Compact under it.',
      'Nigeria’s compact commits to more than double the annual pace of new electricity connections, from about 4% to 9% of the population a year, to raise the pace of clean-cooking access, and to increase renewables in the generation mix from 22% to 50%.',
    ],
    targets: [
      'Universal electricity access by 2030',
      'Faster rollout of clean cooking',
      'Renewables at 50% of the generation mix',
      'Private capital mobilised alongside public and development finance',
    ],
    ceiiView:
      'The compact turns access targets into a pipeline that development banks have committed to finance. The bottleneck is project preparation: bankable, well-structured projects at state level.',
    sources: [
      { label: 'Mission 300 (World Bank)', href: 'https://www.worldbank.org/en/programs/energizing-africa' },
      { label: 'SEforALL', href: 'https://www.seforall.org/' },
    ],
    related: [
      { href: '/data/indicators/electricity-access-rural', label: 'Rural electricity access' },
      { href: '/intelligence/solar', label: 'Solar resource' },
    ],
  },
  {
    slug: 'national-decarbonisation-programme',
    scope: 'Nigeria',
    name: 'National Decarbonisation Programme (Nigeria)',
    short: 'Decarbonisation',
    kind: 'CEII initiative',
    year: 2025,
    span: [2025, 2060],
    image: 'solar-irrigation',
    summary: 'CEII’s initiative to develop a strategic roadmap for Nigeria’s decarbonisation efforts.',
    facts: [
      { value: 'CEII', label: 'Initiative led by the Centre' },
      { value: 'Roadmap', label: 'Strategic roadmap development' },
    ],
    body: [
      'The National Decarbonisation Programme is one of the Centre’s key initiatives: the development of a strategic roadmap for Nigeria’s decarbonisation efforts, aligned with the country’s net-zero commitments and the principles of a just energy transition.',
      'The roadmap work brings together policy and governance, sectoral emissions baselines and coordination across federal and subnational government, the private sector and development partners.',
    ],
    targets: [
      'A structured, actionable decarbonisation roadmap',
      'Clear institutional roles and coordination mechanisms',
      'Alignment with the Energy Transition Plan and the NDC',
    ],
    ceiiView:
      'Nigeria has the targets. What it needs is the sequencing — which sectors, which investments, in which order — and the institutions to carry it out. That is the work of this programme.',
    sources: [{ label: 'CEII programmes', href: '/programmes#decarbonisation' }],
    related: [
      { href: '/programmes', label: 'CEII programmes' },
      { href: '/contact?topic=National%20Decarbonisation%20Programme', label: 'Enquire about this initiative' },
    ],
  },
]

export const SCOPES: Scope[] = ['Global', 'Africa', 'Nigeria']

export const bySlug = (s: string) => PLANS.find((p) => p.slug === s)
