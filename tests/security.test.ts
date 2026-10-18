import { describe, expect, it } from 'vitest'
import { clientIp, isCloudflare, viaCloudflare } from '../src/lib/geoip'
import { isPublicAddress } from '../src/lib/net'
import { isEmail, limited } from '../src/lib/ratelimit'
import { renderMarkdown } from '../src/lib/cms/content'

const req = (h: Record<string, string>) => new Request('https://centreforenergy.org/', { headers: h })

describe('client address', () => {
  it('uses the hop the hosting proxy appended, not what the client claims', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 102.89.1.2' }))).toBe('102.89.1.2')
  })
  it('ignores forged Cloudflare headers from a non-Cloudflare peer', () => {
    const r = req({ 'x-forwarded-for': '102.89.1.2', 'cf-ray': 'x', 'cf-connecting-ip': '6.6.6.6', 'cf-ipcountry': 'FR' })
    expect(viaCloudflare(r)).toBe(false)
    expect(clientIp(r)).toBe('102.89.1.2')
  })
  it('trusts CF-Connecting-IP only from a real Cloudflare edge', () => {
    const r = req({ 'x-forwarded-for': '172.70.1.1', 'cf-connecting-ip': '102.89.1.2' })
    expect(viaCloudflare(r)).toBe(true)
    expect(clientIp(r)).toBe('102.89.1.2')
  })
  it('matches Cloudflare IPv4 and IPv6 ranges', () => {
    expect(isCloudflare('104.16.0.1')).toBe(true)
    expect(isCloudflare('2606:4700::6810:84e5')).toBe(true)
    expect(isCloudflare('8.8.8.8')).toBe(false)
    expect(isCloudflare('2001:4860::8888')).toBe(false)
  })
})

describe('outbound fetch guard', () => {
  it('rejects internal and reserved addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '0.0.0.0', '::1', '::', 'fd00::1', 'fe80::1', 'fec0::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::127.0.0.1', '::7f00:1', '64:ff9b::7f00:1', '64:ff9b::10.0.0.1', '2002:7f00:1::', '2002:c0a8:101::1', 'ff02::1']) expect(isPublicAddress(ip), ip).toBe(false)
  })
  it('allows public addresses', () => {
    for (const ip of ['8.8.8.8', '102.89.1.2', '2606:4700::1', '::ffff:8.8.8.8', '64:ff9b::808:808', '2002:808:808::1']) expect(isPublicAddress(ip), ip).toBe(true)
  })
})

describe('form input', () => {
  it('accepts ordinary addresses and refuses header tricks', () => {
    expect(isEmail('ada.obi+news@centreforenergy.org')).toBe(true)
    for (const bad of ['a@b', 'x@y.com, z@w.com', '"a"@b.com', 'a@b.com>', 'a b@c.com', 'a@b.com;c@d.com']) expect(isEmail(bad), bad).toBe(false)
  })
  it('limits per key, independently', () => {
    const k = `t:${Math.random()}`
    for (let i = 0; i < 3; i++) expect(limited(k, 3, 60_000)).toBe(false)
    expect(limited(k, 3, 60_000)).toBe(true)
    expect(limited(`${k}:other`, 3, 60_000)).toBe(false)
  })
})

describe('markdown', () => {
  it('drops raw HTML and unsafe link schemes', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[a](javascript:alert(1)) [b](data:text/html,x) [c](vbscript:x) ![i](javascript:x) [ok](https://iea.org) [rel](/about)')
    expect(html).not.toMatch(/<script|javascript:|data:text|vbscript:/i)
    expect(html).toContain('href="https://iea.org"')
    expect(html).toContain('href="/about"')
  })
})

import { legacyRedirect } from '../src/lib/legacy'
describe('legacy WordPress addresses', () => {
  it('maps old pages to their current equivalents', () => {
    expect(legacyRedirect('/about-us/')).toBe('/about')
    expect(legacyRedirect('/people/abdulrazaq-modibbo/')).toBe('/about#leadership')
    expect(legacyRedirect('/category/news/')).toBe('/news')
    expect(legacyRedirect('/2024/06/21/us-offers-850-million-in-grants-to-clean-up-oil-sector-methane-emissions/')).toBe('/news')
    expect(legacyRedirect('/chevron-nnpc-make-niger-delta-oil-find/')).toBe('/news')
    expect(legacyRedirect('/AboutEnergy/ONG/ShaleGas/Overview.asp')).toBe('/data')
    expect(legacyRedirect('/feed/')).toBe('/news/rss.xml')
    expect(legacyRedirect('/some-old-post/feed/')).toBe('/news/rss.xml')
    expect(legacyRedirect('/page/2/')).toBe('/news')
    expect(legacyRedirect('/author-sitemap.xml')).toBe('/sitemap.xml')
    expect(legacyRedirect('/lsvr_gallery_tag-sitemap.xml')).toBe('/sitemap.xml')
    expect(legacyRedirect('/contact-us/')).toBe('/contact')
  })
  it('leaves current pages alone', () => {
    for (const p of ['/', '/about', '/news', '/events', '/data', '/countries/nigeria', '/prices/brent-crude-oil', '/sitemap.xml', '/news-sitemap.xml', '/sitemaps/countries.xml', '/news/rss.xml', '/llms.txt']) expect(legacyRedirect(p)).toBeNull()
  })
})

import { issueToken, spamScore, tokenValid } from '../src/lib/formguard'
describe('form spam defence', () => {
  it('accepts a token that is 2 s to 3 h old and rejects forged, fresh or stale ones', () => {
    const t0 = Date.now()
    const tok = issueToken(t0)
    expect(tokenValid(tok, t0 + 5_000)).toBe(true)
    expect(tokenValid(tok, t0 + 500)).toBe(false)
    expect(tokenValid(tok, t0 + 4 * 3_600_000)).toBe(false)
    expect(tokenValid(tok.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a')), t0 + 5_000)).toBe(false)
    expect(tokenValid(undefined)).toBe(false)
  })
  it('flags the bot that reached the inbox, but not an ordinary enquiry', () => {
    const t0 = Date.now(), token = issueToken(t0 - 60_000)
    const bot = spamScore({ token: null, name: 'JamesJibra', email: 'jac.k.r.ami.re.z.ne.w.a.c.c@gmail.com', organisation: 'AliExpress', body: 'Hi everyone! I don\'t usually jump into discussions, but I found this topic interesting.' }, t0)
    expect(bot.spam).toBe(true)
    const person = spamScore({ token, name: 'Amina Bello', email: 'amina.bello@gmail.com', organisation: 'NNPC', body: 'We would like to discuss a briefing on gas-to-power investment in Kaduna.' }, t0)
    expect(person.spam).toBe(false)
  })
})
