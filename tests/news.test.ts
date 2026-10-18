import { describe, expect, it } from 'vitest'
import { diverse, isEnergy, parseFeed, topicsOf, type Feed, type NewsItem } from '../src/lib/data/sources'

const feed = (filter = false): Feed => ({ id: 'x', name: 'Example', url: 'https://example.com/feed', home: 'https://example.com', kind: 'press', filter })
const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items}</channel></rss>`
const item = (title: string, link = 'https://example.com/a', date = 'Tue, 13 Oct 2026 08:00:00 +0000') =>
  `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate></item>`

describe('parseFeed', () => {
  it('extracts title, link, ISO date and decodes entities', () => {
    const [it0] = parseFeed(rss(item('NERC&#8217;s new tariff order &amp; Band A')), feed())
    expect(it0).toMatchObject({ title: 'NERC’s new tariff order & Band A', link: 'https://example.com/a', source: 'Example', publishedAt: '2026-10-13T08:00:00.000Z' })
    expect(it0!.topics).toContain('power')
  })

  it('drops items with no link, unsafe links or unparseable dates', () => {
    const xml = rss(item('A', 'javascript:alert(1)') + item('B', 'https://ok', 'not a date') + item('C'))
    expect(parseFeed(xml, feed()).map((i) => i.title)).toEqual(['C'])
  })

  it('filters general feeds to energy stories without matching the verb "power"', () => {
    const xml = rss(item('NIBSS to power the national payment stack') + item('Dangote refinery cuts petrol price') + item('Football transfer news'))
    expect(parseFeed(xml, feed(true)).map((i) => i.title)).toEqual(['Dangote refinery cuts petrol price'])
  })

  it('handles a single-item feed', () => {
    expect(parseFeed(rss(item('Gas supply to power plants improves')), feed())).toHaveLength(1)
  })
})

describe('diverse', () => {
  it('caps items per publisher while keeping order', () => {
    const mk = (sourceId: string, n: number) => ({ sourceId, title: `${sourceId}${n}` }) as NewsItem
    const items = [mk('a', 1), mk('a', 2), mk('a', 3), mk('b', 1), mk('a', 4), mk('b', 2)]
    expect(diverse(items, 10, 2).map((i) => i.title)).toEqual(['a1', 'a2', 'b1', 'b2'])
  })
})

import { shortExcerpt } from '../src/lib/data/sources'
describe('shortExcerpt', () => {
  it('keeps at most two sentences and drops WordPress boilerplate', () => {
    const t = 'The grid collapsed on Monday. TCN said restoration began at noon. Supply returned to Abuja by evening. The post Grid fails appeared first on Example.'
    expect(shortExcerpt(t, 'Grid fails')).toBe('The grid collapsed on Monday. TCN said restoration began at noon.')
  })
  it('returns null for empty or trivial summaries', () => {
    expect(shortExcerpt('Grid fails', 'Grid fails')).toBeNull()
  })
})

import { decode } from '../src/lib/data/sources'
describe('feed text decoding', () => {
  it('removes markup that arrives entity-encoded, once or twice', () => {
    expect(decode('&lt;figure&gt;&lt;div&gt;&lt;img src="x.jpg"&gt;&lt;/div&gt;&lt;/figure&gt; Electric Power Research Institute analysis')).toBe('Electric Power Research Institute analysis')
    expect(decode('&amp;lt;p&amp;gt;Grid &amp;amp; storage&amp;lt;/p&amp;gt;')).toBe('Grid & storage')
  })
  it('drops a tag cut off by truncation and decodes numeric entities', () => {
    expect(decode('Prices rose &#8211; sharply <img src="http://x')).toBe('Prices rose – sharply')
    expect(decode('It&#x2019;s <b>up</b>')).toBe('It’s up')
  })
})

describe('energy relevance', () => {
  it('does not mistake palm oil or tear gas for energy news', () => {
    expect(isEnergy('NDLEA intercepts Saudi-bound drug consignment hidden in palm oil')).toBe(false)
    expect(isEnergy('Police fire tear gas at protesters')).toBe(false)
    expect(topicsOf('Drugs hidden in palm oil kegs')).not.toContain('oil')
  })
  it('still recognises real energy stories', () => {
    expect(isEnergy('Dangote refinery cuts petrol price')).toBe(true)
    expect(isEnergy('Cooking gas prices rise in Lagos')).toBe(true)
    expect(topicsOf('Crude oil exports rise')).toContain('oil')
  })
})

describe('feed boilerplate', () => {
  it('ignores a description repeated on every item', () => {
    const boiler = 'BusinessDay is a Lagos newspaper with a bureau in Ghana.'
    const item = (t: string) => `<item><title>${t}</title><link>https://example.com/${encodeURIComponent(t)}</link><pubDate>Mon, 12 Oct 2026 10:00:00 GMT</pubDate><description>${boiler}</description></item>`
    const xml = `<rss><channel>${['Edo power deal signed', 'Solar firm expands storage', 'Refinery output rises'].map(item).join('')}</channel></rss>`
    const out = parseFeed(xml, { id: 'bd', name: 'BD', url: 'https://example.com', home: 'https://example.com', kind: 'press' })
    expect(out.every((i) => i.excerpt === null)).toBe(true)
    expect(out.every((i) => !i.countries?.includes('GHA') && i.countries?.includes('NGA'))).toBe(true)
  })
})
