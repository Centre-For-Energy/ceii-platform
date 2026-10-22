/**
 * Permanent redirects from the previous WordPress site's addresses (as
 * recorded by the Internet Archive) to their closest current page, so links
 * from other sites and old bookmarks keep working and pass on their value.
 */
const EXACT: Record<string, string> = {
  '/about-us': '/about',
  '/fr/about-us': '/about',
  '/objectives': '/about#mandate',
  '/leadership': '/about#leadership',
  '/people/grema': '/about#grema-sulaiman',
  '/2024/06/21/how-im-advancing-energy-investment-innovation-grema-sulaiman': '/about#grema-sulaiman',
  '/contacts': '/contact',
  '/terms-and-conditions': '/legal/terms',
  '/terms-of-use': '/legal/terms',
  '/fr/terms-and-conditions': '/legal/terms',
  '/fr/terms-of-use': '/legal/terms',
  '/disclamer': '/legal/terms',
  '/documents/opec-basket-price': '/prices/brent-crude-oil',
  '/notices/weekly-review': '/newsletter',
  '/education': '/programmes',
  '/programs': '/programmes',
  '/program': '/programmes',
  '/governance': '/about/governance',
  '/faq': '/about#faq',
  '/contact-us': '/contact',
  '/centre-logo': '/about',
  '/index.php': '/',
  '/feed': '/news/rss.xml',
  '/comments/feed': '/news/rss.xml',
  '/sitemap.rss': '/news/rss.xml',
  '/directory': '/events',
  '/galleries': '/events',
  '/event-location': '/events',
}
const PREFIX: [RegExp, string][] = [
  // WordPress feeds, per-post feeds, paginated archives, sitemaps and uploads.
  [/\/feed$/, '/news/rss.xml'],
  [/^\/page\/\d+$/, '/news'],
  [/^\/(wp-sitemap|sitemap_index|(post|page|category|post_tag|author|attachment|lsvr_[a-z_]+)-sitemap\d*)\.xml$/, '/sitemap.xml'],
  [/^\/wp-content\/uploads\//, '/'],
  [/^\/(people|author)\//, '/about#leadership'],
  [/^\/(category|fr\/category|news\/page)(\/|$)/, '/news'],
  // Old WordPress event pages (/events/<slug>) are handled by the event route itself: unknown slugs go to /events.
  [/^\/(event-location|galleries|directory)\/./, '/events'],
  [/^\/(documents|notices)(\/|$)/, '/data'],
  [/^\/aboutenergy\//, '/data'],
  // Old WordPress posts lived at /yyyy/mm/dd/slug/ or /slug/ and were wire stories: the newsroom replaces them.
  [/^\/\d{4}\/\d{2}\/\d{2}\//, '/news'],
]
const OLD_POSTS = new Set([
  'africa-needs-to-take-advantage-of-its-carbon-markets-afc-president', 'as-biofuels-boom-companies-retool-oilseeds-to-crack-new-markets',
  'chevron-nnpc-make-niger-delta-oil-find', 'energy-finance-and-climate-leaders-address-need-to-boost-investment-in-clean-energy-at-high-level-dialogue-in-london',
  'france-braces-for-power-demand-surge-driven-by-evs-alternative-fuels', 'oil-prices-regain-some-ground-after-7-loss-last-week',
  'oil-steady-as-investors-weigh-supply-and-demand-drivers', 'russian-oil-supplies-to-eu-via-southern-druzhba-to-rise-16-in-june-sources',
])

/** The current address for a legacy path, or null. */
export function legacyRedirect(pathname: string): string | null {
  const p = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  if (EXACT[p]) return EXACT[p]!
  if (OLD_POSTS.has(p.slice(1))) return '/news'
  for (const [re, to] of PREFIX) if (re.test(p)) return to
  return null
}
