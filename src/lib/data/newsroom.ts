/**
 * The CEII Newsroom: every story from the wire gets a page on
 * centreforenergy.org with CEII's own framing — topic, context and links to
 * the Centre's data — around a short attributed excerpt. The article itself
 * stays with its publisher: we link to it and credit it, never copy it.
 */
import { TERMINAL_URL } from '@/lib/site'
import type { NewsItem, Topic } from './sources'

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36).slice(0, 6)
}

export function newsSlug(it: Pick<NewsItem, 'title' | 'link'>) {
  const base = it.title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 10)
    .join('-')
    .slice(0, 70)
    .replace(/-+$/, '')
  return `${base}-${hash(it.link)}`
}

export const TOPIC_LABEL: Record<Topic, string> = {
  power: 'Power', oil: 'Oil', gas: 'Gas', renewables: 'Renewables', policy: 'Policy', markets: 'Markets',
}

/** House photography per topic (licensed; see /legal/credits). Never the publisher's images. */
export const TOPIC_IMAGES: Record<Topic | 'default', string[]> = {
  power: ['solar-thermal', 'offshore-wind', 'solar-karibib'],
  oil: ['offshore-dusk', 'offshore-holstein'],
  gas: ['offshore-holstein', 'offshore-dusk'],
  renewables: ['solar-karibib', 'offshore-wind', 'solar-thermal', 'solar-irrigation'],
  policy: ['offshore-wind', 'solar-thermal', 'solar-karibib'],
  markets: ['offshore-dusk', 'solar-karibib', 'offshore-wind'],
  default: ['solar-karibib', 'offshore-wind', 'solar-thermal'],
}
/** Nigerian stories use Nigerian photography. */
const NIGERIA_IMAGES: Record<Topic | 'default', string[]> = {
  power: ['abuja-grid', 'abuja-city'],
  oil: ['offshore-dusk', 'ptdf-abuja'],
  gas: ['offshore-holstein', 'ptdf-abuja'],
  renewables: ['minigrid-bayelsa', 'solar-irrigation'],
  policy: ['national-assembly', 'abuja-gate'],
  markets: ['abuja-city', 'abuja-gate'],
  default: ['abuja-aso-rock', 'abuja-city'],
}

/** A stable photo for a story: same story, same image; neighbours differ. */
export function storyImage(it: Pick<NewsItem, 'link' | 'topics' | 'countries'>) {
  const set = it.countries?.[0] === 'NGA' ? NIGERIA_IMAGES : TOPIC_IMAGES
  const list = set[it.topics[0] ?? 'default']
  let h = 0
  for (const c of it.link) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return list[h % list.length]!
}

/** Photos for a set of cards shown together: each story's own choice unless a neighbour already has it. */
export function distinctImages(items: Pick<NewsItem, 'link' | 'topics' | 'countries'>[]) {
  const used = new Set<string>()
  return items.map((it) => {
    const set = it.countries?.[0] === 'NGA' ? NIGERIA_IMAGES : TOPIC_IMAGES
    const list = set[it.topics[0] ?? 'default']
    const first = storyImage(it)
    const pool = [first, ...list.filter((x) => x !== first), ...set.default, ...TOPIC_IMAGES.default]
    const pick = pool.find((x) => !used.has(x)) ?? first
    used.add(pick)
    return pick
  })
}

export const primaryTopic = (it: NewsItem): Topic | 'default' => it.topics[0] ?? 'default'

/** CEII context attached to each story, by topic. */
export const CONTEXT: Record<Topic | 'default', { text: string; links: { href: string; label: string }[] }> = {
  power: {
    text: 'Grids decide whether generation becomes power that homes and businesses can rely on. Generation mix, transmission and distribution losses, and tariffs together shape reliability and the case for investment.',
    links: [
      { href: '/data/indicators/electricity-access', label: 'Access to electricity, every country' },
      { href: '/intelligence/power', label: 'Nigeria grid map' },
      { href: '/data/indicators/transmission-losses', label: 'Transmission and distribution losses' },
    ],
  },
  oil: {
    text: 'Crude benchmarks move budgets, currencies and inflation in producer and importer countries alike. For economies such as Nigeria, where fuels dominate exports, production and refining decisions move the whole economy.',
    links: [
      { href: '/intelligence/markets', label: 'Markets and prices' },
      { href: '/data/indicators/fuel-exports-share', label: 'Fuel share of exports' },
      { href: '/data/indicators/oil-rents', label: 'Oil rents' },
    ],
  },
  gas: {
    text: 'Gas is the flexible backbone of many grids and the designated transition fuel in many national plans, from LNG trade to domestic LPG and CNG. Supply security and pricing drive both power reliability and emissions.',
    links: [
      { href: '/data/indicators/electricity-from-gas', label: 'Gas in the power mix' },
      { href: '/transition', label: 'Energy transition plans' },
      { href: '/data/indicators/gas-rents', label: 'Natural gas rents' },
    ],
  },
  renewables: {
    text: 'Renewables are the fastest-growing part of the world’s energy system. The COP28 goal is to triple capacity by 2030, and solar mini-grids are the fastest route to power for millions of people without electricity.',
    links: [
      { href: '/intelligence/solar', label: 'Solar resource this week' },
      { href: '/transition', label: 'Energy transition plans' },
      { href: '/data/indicators/electricity-access-rural', label: 'Rural electricity access' },
    ],
  },
  policy: {
    text: 'Policy sets the direction for energy investment: national transition plans, market reforms such as Nigeria’s Electricity Act 2023, and global commitments under the Paris Agreement.',
    links: [
      { href: '/transition', label: 'Energy transition plans' },
      { href: '/programmes', label: 'CEII advisory programmes' },
    ],
  },
  markets: {
    text: 'Exchange rates and the cost of capital shape every energy project, especially in emerging markets where equipment is priced in dollars.',
    links: [
      { href: '/intelligence/markets', label: 'Naira reference rates' },
      { href: TERMINAL_URL, label: 'CEII Energy Terminal' },
    ],
  },
  default: {
    text: 'CEII follows developments across the world’s energy system and connects them to the data behind them.',
    links: [
      { href: TERMINAL_URL, label: 'CEII Energy Terminal' },
      { href: '/data', label: 'Data catalogue' },
    ],
  },
}

/* ── Archive: stories keep their CEII page after leaving the live wire ── */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { env } from '@/lib/env'
import type { NewsItem as Item } from './sources'

const archiveFile = () => path.join(path.resolve(env('DATA_CACHE_DIR') ?? './var/cache'), 'news-archive.json')
let archiveMemo: { at: number; items: Item[] } | null = null

export async function readArchive(): Promise<Item[]> {
  if (archiveMemo && Date.now() - archiveMemo.at < 60_000) return archiveMemo.items
  const file = archiveFile()
  const seed = path.join(path.resolve(env('DATA_SEED_DIR') ?? './seed'), 'news-archive.json')
  const src = existsSync(file) ? file : existsSync(seed) ? seed : null
  // Stories archived before feed decoding was fixed may carry markup in their excerpt: drop it.
  const items: Item[] = (src ? (JSON.parse(await readFile(src, 'utf8')) as Item[]) : []).map((i) => (/&lt;|&amp;lt;|<[a-z/]/i.test(i.excerpt ?? '') ? { ...i, excerpt: null } : i))
  archiveMemo = { at: Date.now(), items }
  return items
}

export async function archiveNews(fresh: Item[]) {
  const old = await readArchive()
  const seen = new Set(fresh.map((i) => i.link))
  const merged = [...fresh, ...old.filter((i) => !seen.has(i.link))]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3000)
  const file = archiveFile()
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(`${file}.tmp`, JSON.stringify(merged))
  await rename(`${file}.tmp`, file)
  archiveMemo = { at: Date.now(), items: merged }
}

export async function findStory(live: Item[], slug: string) {
  return live.find((i) => newsSlug(i) === slug) ?? (await readArchive()).find((i) => newsSlug(i) === slug) ?? null
}
