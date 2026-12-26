# CEII Platform

The website and global energy-intelligence platform of the **Centre for Energy Investment and Innovation**, a global energy hub headquartered in Abuja: <https://centreforenergy.org>.

It is an institutional site and a live desk on Nigerian energy in one application:

- **CEII Energy Terminal** (`/terminal`, also embedded on the homepage): a live multi-pane console for currency, crude, grid, solar, macro data and the newsroom wire. It has keyboard views, a command line and a 60-second live refresh.
- **CEII Newsroom** (`/news`): energy stories from the regulator, the business press and optional RapidAPI news search. Each story gets its own page on centreforenergy.org with CEII context and data, a short attributed excerpt and a link to the original. There's an RSS feed and a Google News sitemap.
- **Energy transition** (`/transition`): seven frameworks (ETP, NDC, Climate Change Act, Electricity Act 2023, Decade of Gas, Mission 300 compact and CEII's National Decarbonisation Programme), each with facts, targets, sources and a CEII view.
- **Countries** (`/countries`): energy profiles for all 217 World Bank economies, covering generation mix, access, emissions, power plants (WRI GPPD), currency, the capital's solar forecast and related news, plus world choropleths and rankings for every indicator.
- **Search** (`/search`): one search across pages, datasets, countries, glossary, articles, news, events and publications.
- **Leadership** (`/about#leadership`): the Chairman and team, with passport portraits.
- **Data:** an interactive power-grid map, twenty documented indicators with CSV downloads, and an open JSON API.
- **Admin** (`/admin`): password and passkey sign-in; editors manage insights, events, publications, the CEII Desk, media, messages and the newsletter.

Every figure names its source and retrieval time; licences are on `/legal/credits`.

## Quick start

```bash
npm install
cp .env.example .env      # every key is optional
npm run dev               # http://localhost:4321
```

| Command | What it does |
|---|---|
| `npm run dev` | Local server with hot reload |
| `npm test` | Unit tests (feed parsing, cache engine, series helpers) |
| `npm run check` | Type-check all `.astro` and `.ts` files |
| `npm run build` | Type-check, then production build into `dist/` |
| `npm run bootstrap` | One-time server setup on Namecheap over SSH (see [DEPLOY.md](DEPLOY.md)) |
| `npm run deploy` | Build, upload, switch, health-check, auto-rollback |
| `npm run qa` | Device-emulated QA (iPhone SE/13, iPad, desktop): overflow, console errors, screenshots |
| `npm run og` | Regenerate the 1200×630 social cards |
| `npm run rollback` | Return production to the previous release |
| `npm run seed` | Copy current data snapshots into `seed/` to ship with releases |
| `npm run geo` | Rebuild the Nigeria grid map from geoBoundaries and OpenStreetMap |
| `npm run world` | Rebuild world map, country registry and per-country power plant summaries |
| `npm run images` | Re-fetch photography from Wikimedia Commons with licence checks |

## Architecture

```
Browser ──► Astro (server-rendered HTML, ~2 kB of JS) ──► data engine ──► providers
                                                           │
                                         var/cache/*.json (last verified snapshots)
                                         seed/*.json      (shipped with each release)
```

- **Astro 5 with the Node adapter.** Pages render on the server from cached data, so they arrive complete. There is no client framework. The only JavaScript is a few small scripts: the chart readout, map tooltips and filters, the menu, the news filter, and the "minutes ago" updater.
- **Data engine** (`src/lib/data/engine.ts`): a stale-while-revalidate cache with disk persistence.
  - A page never waits on a provider once a snapshot exists.
  - A cold cache waits at most 4 seconds.
  - Every snapshot keeps its real retrieval time.
  - Sources without credentials report "not connected"; nothing is substituted.
- **Source registry** (`src/lib/data/sources.ts`): one definition per provider, holding its publisher, licence, cadence, caveat and loader. The footer status, `/sources`, `/api/status` and the open data API are all generated from it.
- **Indicators** (`src/lib/data/indicators.ts`): adding an entry creates a fully documented page at `/data/indicators/<slug>` with a chart, peer comparison, metadata and a CSV download.
- **Map** (`scripts/build-geo.mjs` → `src/data/geo/nigeria.json`): projected at build time, so production never depends on OpenStreetMap being reachable.

### Data sources

| Source | Publisher | Licence | Key needed |
|---|---|---|---|
| Energy news wire | NERC, Nairametrics, BusinessDay, Punch, THISDAY, Premium Times (RSS) | Headlines and links only | No |
| Naira reference rates | ExchangeRate-API | Free with attribution | No |
| Solar irradiation forecast | Open-Meteo | CC BY 4.0 | No |
| Development indicators (22 series × every economy) | World Bank WDI | CC BY 4.0 | No |
| Country registry, currencies, capitals | World Bank; mledoze/countries | CC BY 4.0; ODbL | No |
| World power plants (34,886) | WRI Global Power Plant Database v1.3 | CC BY 4.0 | No |
| World map | Natural Earth 1:110m | Public domain | No |
| Power plants, transmission lines | OpenStreetMap contributors | ODbL 1.0 | No |
| State boundaries | geoBoundaries / GRID3 | CC BY 4.0 | No |
| Brent and WTI spot prices | U.S. EIA | Public domain | `EIA_API_KEY` (free) |
| Retail fuel prices | RapidAPI provider, to be chosen | Per provider | `RAPIDAPI_KEY` + `RAPIDAPI_FUEL_HOST` |

### Design system

- **Colour:** derived from the seal. Seal Green `#024B38` is the institution. Globe Orange `#F2852F` is reserved for live data, focus and calls to action. Everything else is green-tinted neutrals.
- **Type:** one family, Public Sans (OFL), with tabular figures for data.
- **Signature element:** the hero's *live seal*, CEII's seal rebuilt so its ring of text carries current readings.
- **Motion:** native cross-document View Transitions and CSS scroll-driven animations. No animation library, nothing hides content while it waits, and everything decorative is off under `prefers-reduced-motion`.
- **Charts:** Nigeria in orange against recessive comparators, direct labels plus a legend, keyboard crosshair (arrow keys), and a data table for every chart. Map fuel colours are validated for colour-vision deficiency on the dark surface.

## Content rules

Institutional statements come only from CEII-published sources: the approved organisation profile, the recovered centreforenergy.org archive, CEII letterhead and the membership artwork. See `src/lib/site.ts`. Client proposals and correspondence in `Assets/` are confidential and are never quoted. `Assets/` is gitignored.

## Project layout

```
src/
  components/     Header, Footer, Pulse, LiveSeal, GridMap, LineChart, …
  layouts/        Base (SEO, chrome), Prose (legal and docs pages)
  lib/
    data/         engine, sources, indicators, series helpers
    site.ts       institutional copy and information architecture
  pages/          routes, including /api/* and CSV endpoints
  scripts/        client-side chart interaction
  styles/         global design tokens and components
scripts/          build-time tools (geometry, images, seed)
deploy/           app.cjs (Passenger), deploy.sh, rollback.sh
seed/             data snapshots shipped with each release
tests/            vitest
```
