import { describe, expect, it } from 'vitest'
import { robotsPattern } from '../src/lib/desk/extract'
import { alreadyCovered, cluster, eligible, verbatimOverlap } from '../src/lib/desk'
import type { NewsItem } from '../src/lib/data/sources'

const item = (title: string, source: string, hoursAgo = 1): NewsItem => ({
  title, source, link: `https://${source.toLowerCase().replace(/\W/g, '')}.example/${encodeURIComponent(title)}`, sourceId: source, kind: 'press',
  publishedAt: new Date(Date.now() - hoursAgo * 3600_000).toISOString(), topics: ['oil'], excerpt: null, via: 'rss', countries: [],
})

describe('robots.txt matching', () => {
  it('treats * as a wildcard rather than blocking the whole site', () => {
    expect(robotsPattern('/*?s=').test('/obasanjo-diri/')).toBe(false)
    expect(robotsPattern('/*?s=').test('/news/?s=oil')).toBe(true)
  })
  it('honours prefixes, full blocks and end anchors', () => {
    expect(robotsPattern('/search/').test('/search/oil')).toBe(true)
    expect(robotsPattern('/').test('/anything')).toBe(true)
    expect(robotsPattern('/*.pdf$').test('/a/b.pdf')).toBe(true)
    expect(robotsPattern('/*.pdf$').test('/a/b.pdf?x=1')).toBe(false)
  })
})

describe('plagiarism guard', () => {
  const source = 'The Nigerian National Petroleum Company said on Monday that crude output rose to 1.7 million barrels per day in September, the highest level in four years.'
  it('detects long passages copied from a source', () => {
    expect(verbatimOverlap(`According to reports, ${source}`, [source])).toBeGreaterThan(3)
  })
  it('does not flag an independently worded article', () => {
    expect(verbatimOverlap('Output climbed to 1.7 million barrels a day last month, NNPC said, a four-year high.', [source])).toBe(0)
  })
})

describe('story clustering', () => {
  it('groups outlets covering the same event and keeps distinct stories apart', () => {
    const groups = cluster([
      item('Dangote refinery extends IPO amid strong investor demand', 'Premium Times'),
      item('Dangote Petroleum Refinery IPO extended on strong investor demand', 'Punch', 2),
      item('Ghana signs new gas supply deal with Nigeria', 'MyJoyOnline'),
    ])
    expect(groups).toHaveLength(2)
    expect(groups.find((g) => g.items.length === 2)?.items.map((i) => i.source).sort()).toEqual(['Premium Times', 'Punch'])
  })
  it('keeps one item per outlet in a group', () => {
    const groups = cluster([item('NERC approves new tariff for Band A customers', 'Punch', 3), item('NERC approves new tariff for Band A customers', 'Punch', 1)])
    expect(groups[0]!.items).toHaveLength(1)
  })
})

import { properCase } from '../src/lib/desk'
describe('Desk headline capitals', () => {
  it('restores names, acronyms and months a writer lowercased', () => {
    expect(properCase('Nigeria meets opec quota as oil output rises in september')).toBe('Nigeria meets OPEC quota as oil output rises in September')
    expect(properCase('nnpc and niger delta communities agree lng deal')).toBe('NNPC and Niger Delta communities agree LNG deal')
  })
  it('leaves ordinary words alone', () => {
    expect(properCase('Prices may fall, analysts tell us')).toBe('Prices may fall, analysts tell us')
  })
})

describe('duplicate guard', () => {
  it('recognises a story the Desk already covered under another outlet’s headline', () => {
    const covered = ['Shell agrees to sell Nigerian domestic gas division to Vaaris Energy', 'Gas pipeline blast injures 20 and destroys 50 houses in Rivers State']
    expect(alreadyCovered('Shell agrees to sell domestic gas business to Vaaris Energy', covered)).toBe(true)
    expect(alreadyCovered('Gas pipeline blast injures 20 and destroys homes in Rivers', covered)).toBe(true)
    expect(alreadyCovered('Dangote refinery starts jet fuel exports to Europe', covered)).toBe(false)
  })
})

describe('what the Desk writes', () => {
  const item = (o: Partial<import('../src/lib/data/sources').NewsItem>) => ({ title: 'Story', link: `https://x/${Math.random()}`, source: 'Outlet', sourceId: 'o', kind: 'press' as const, publishedAt: new Date().toISOString(), topics: [], excerpt: null, via: 'rss' as const, ...o })
  it('takes stories two outlets reported, official ones, and ones about a country', () => {
    expect(eligible({ items: [item({ title: 'Oil rises' }), item({ title: 'Oil rises', source: 'Other' })] })).toBe(true)
    expect(eligible({ items: [item({ title: 'Kenya grid expansion', countries: ['KEN'] })] })).toBe(true)
    expect(eligible({ items: [item({ title: 'Egypt gas deal', countries: ['EGY'] })] })).toBe(true)
    expect(eligible({ items: [item({ title: 'Ministry statement', kind: 'official' })] })).toBe(true)
  })
  it('covers any country, but leaves a single-outlet story tied to no country as a headline', () => {
    expect(eligible({ items: [item({ title: 'India adds solar capacity', countries: ['IND'] })] })).toBe(true)
    expect(eligible({ items: [item({ title: 'Panasonic unveils heat pumps' })] })).toBe(false)
  })
})
