import { defineMiddleware } from 'astro:middleware'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'
import { createHash } from 'node:crypto'
import { currentUser } from './lib/cms/auth'
import { cachePage, pages, type Bytes, type Entry } from './lib/pagecache'
import { recordView } from './lib/cms/content'
import { clientIp, countryFor } from './lib/geoip'
import { mayMeasure } from './lib/privacy'
import { COUNTRIES } from './lib/countries'
import { legacyRedirect } from './lib/legacy'
import { SUB, TERMINAL, subUrl } from './lib/fund'
import { ORG } from './lib/site'
import { turnstileOn } from './lib/turnstile'
import { audit } from './lib/cms/audit'

const ISO3 = new Map(COUNTRIES.map((c) => [c.iso2, c.iso3]))
const BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|curl|wget|python|axios/i
/**
 * First-party audience measurement: one counter per day, path and country.
 * No cookies, no IP stored, and only where the visitor's consent choice or
 * jurisdiction allows it (see lib/privacy.ts).
 */
function count(request: Request, path: string, ip: string) {
  if (BOT.test(request.headers.get('user-agent') ?? '')) return
  const iso2 = countryFor(request, ip)
  if (!mayMeasure(request, iso2)) return
  setImmediate(() => { try { recordView(path, ISO3.get(iso2 ?? '') ?? '') } catch { /* analytics never breaks a page */ } })
}

/**
 * Response compression, security headers and a page micro-cache.
 *
 * Shared hosting proxies do not always compress Node responses, so HTML,
 * JSON and XML are Brotli/gzip-encoded here. Rendered pages are kept in
 * memory, already compressed, for as long as their own Cache-Control
 * s-maxage allows (pages render from the data cache, so a minute-old copy
 * is identical in content). Query strings, API routes and non-200
 * responses are never cached.
 */
const COMPRESSIBLE = /^(text\/|application\/(json|xml|rss\+xml|javascript))/

function security(h: Headers, https: boolean) {
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set('X-Frame-Options', 'SAMEORIGIN')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()')
  if (https) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
}

/**
 * Content-Security-Policy. Scripts may come only from this site, and the few
 * inline scripts Astro writes into each page are allowed by their exact
 * SHA-256 hash, computed here from the page itself. Anything injected later
 * (a compromised feed, a malicious comment) has no matching hash and never runs.
 */
const SCRIPT = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi
const EXEC = /^\s*$|type=["']?(module|text\/javascript|application\/javascript)/i
function csp(html: string, https: boolean) {
  const hashes = new Set<string>()
  for (const [, attrs, body] of html.matchAll(SCRIPT)) {
    if (EXEC.test(attrs!) && body!.trim()) hashes.add(`'sha256-${createHash('sha256').update(body!).digest('base64')}'`)
  }
  // Cloudflare Turnstile (the form human check) needs its script, frame and API origin.
  const ts = turnstileOn() ? 'https://challenges.cloudflare.com' : ''
  // Cloudflare's own layer may add its cookieless web-analytics beacon to proxied pages.
  const insights = https ? 'https://static.cloudflareinsights.com' : ''
  return [
    "default-src 'self'",
    `script-src 'self' ${[...hashes, ts, insights].filter(Boolean).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self'${ts ? ` ${ts}` : ''}${insights ? ' https://cloudflareinsights.com' : ''}`,
    "media-src 'self'",
    `frame-src ${ts || "'none'"}`,
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}

function respond(e: Entry, accept: string, hit: boolean) {
  const h = new Headers(e.headers)
  let body: Bytes = e.raw
  if (/\bbr\b/.test(accept)) { body = e.br; h.set('Content-Encoding', 'br') }
  else if (/\bgzip\b/.test(accept)) { body = e.gz; h.set('Content-Encoding', 'gzip') }
  h.set('Vary', 'Accept-Encoding')
  h.set('X-Cache', hit ? 'HIT' : 'MISS')
  return new Response(body, { status: e.status, headers: h })
}

export const onRequest = defineMiddleware(async (ctx, next) => {
  const { request, url } = ctx
  const accept = request.headers.get('accept-encoding') ?? ''
  const https = url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https'
  // Public forms take a few kilobytes; refuse oversized bodies before anything reads them.
  if (request.method === 'POST') {
    const limit = url.pathname === '/admin/media' ? 50 * 1024 * 1024 : url.pathname.startsWith('/admin/') ? 2 * 1024 * 1024 : 64 * 1024
    const length = Number(request.headers.get('content-length') ?? 0)
    if (length > limit) return new Response('Request too large', { status: 413 })
    // A chunked body has no declared length and could stream past the limit; refuse it.
    if (!request.headers.get('content-length') && /chunked/i.test(request.headers.get('transfer-encoding') ?? ''))
      return new Response('Length required', { status: 411 })
  }
  // Subdomain sites served by this app: fund. and finance. map to /fund/* and /finance/*; terminal. shows
  // /terminal at its root. Assets, APIs and files are shared. On the main domain, those paths move to their subdomain.
  const host = (request.headers.get('host') ?? url.host).toLowerCase().replace(/:\d+$/, '')
  const sub = host === SUB.fund.host ? 'fund' : host === SUB.finance.host ? 'finance' : host === TERMINAL.host ? 'terminal' : null
  const onFund = sub !== null
  const moved = (to: string) => new Response(null, { status: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=86400' } })
  if (host === ORG.domain && (request.method === 'GET' || request.method === 'HEAD')) {
    const m = /^\/(fund|finance)(\/.*)?$/.exec(url.pathname)
    if (m) return moved(`${subUrl(m[1] as 'fund' | 'finance', m[2] && m[2] !== '/' ? m[2] : '/')}${url.search}`)
    if (/^\/terminal\/?$/.test(url.pathname)) return moved(`${TERMINAL.origin}/${url.search}`)
  }
  const shared = /^\/(api|_astro|_image)(\/|$)/.test(url.pathname) || /\.[a-z0-9]{2,12}$/i.test(url.pathname)
  let route: string | null = null
  if (sub === 'terminal' && !shared) {
    // The terminal is one screen: every other path on its host belongs to the main site.
    if (url.pathname !== '/') return moved(`https://${ORG.domain}${url.pathname}${url.search}`)
    route = '/terminal'
  } else if (sub === 'fund' && /^\/(projects|lenders|countries|guide)(\/|$)/.test(url.pathname)) {
    // The finance pages lived on fund. for a day before finance. existed.
    return moved(`${subUrl('finance', url.pathname)}${url.search}`)
  } else if (sub && sub !== 'terminal' && !shared) {
    route = `${SUB[sub].prefix}${url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '')}`
  }
  // Addresses from the previous website: send them permanently to their current page.
  if (!onFund && (request.method === 'GET' || request.method === 'HEAD')) {
    const to = legacyRedirect(url.pathname)
    if (to && to.split('#')[0] !== url.pathname) return new Response(null, { status: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=86400' } })
  }
  // Admin: authenticate every request, never cache, never index.
  // On a subdomain host the admin path is served by this app only for shared files
  // (for example .csv exports), so the guard runs there too.
  if (url.pathname.startsWith('/admin') && (!onFund || shared)) {
    ctx.locals.user = currentUser(ctx.cookies)
    const open = ['/admin/login', '/admin/setup', '/admin/passkey/login-options', '/admin/passkey/login-verify'].includes(url.pathname)
    if (!ctx.locals.user && !open) return ctx.redirect(`${onFund ? `https://${ORG.domain}` : ''}/admin/login?next=${encodeURIComponent(url.pathname)}`, 302)
    const res = await next()
    // Every completed admin change is recorded: who, what path, from which visitor address.
    if (request.method === 'POST' && ctx.locals.user && res.status < 400)
      audit(ctx.locals.user.id, ctx.locals.user.email, 'admin change', url.pathname, clientIp(request, ctx.clientAddress))
    res.headers.set('Cache-Control', 'no-store')
    res.headers.set('X-Robots-Tag', 'noindex, nofollow')
    security(res.headers, https)
    if (!res.body || !(res.headers.get('content-type') ?? '').startsWith('text/html')) return res
    const html = await res.text()
    res.headers.set('Content-Security-Policy', csp(html, https))
    res.headers.delete('Content-Length')
    return new Response(html, { status: res.status, statusText: res.statusText, headers: res.headers })
  }
  ctx.locals.user = null
  const cacheable = request.method === 'GET' && !url.search && !url.pathname.startsWith('/api/')
  const key = sub ? `${sub}:${url.pathname}` : url.pathname

  const isPage = request.method === 'GET' && !url.pathname.startsWith('/api/') && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)
  if (cacheable) {
    const e = pages.get(key)
    if (e && Date.now() - e.at < e.ttl) { if (isPage) count(request, key, clientIp(request, ctx.clientAddress)); return respond(e, accept, true) }
  }

  const res = await (route ? next(route) : next())
  // A main-site path typed on a subdomain (fund…/about): send it to the main site.
  if (route && res.status === 404) return new Response(null, { status: 301, headers: { Location: `https://${ORG.domain}${url.pathname}${url.search}`, 'Cache-Control': 'public, max-age=3600' } })
  const h = res.headers
  security(h, https)
  const type = h.get('content-type') ?? ''
  if (!res.body || h.has('content-encoding') || !COMPRESSIBLE.test(type) || res.status === 204 || res.status === 304) return res

  if (isPage && res.status === 200 && type.startsWith('text/html')) count(request, url.pathname, clientIp(request, ctx.clientAddress))
  const raw = new Uint8Array(await res.arrayBuffer())
  if (type.startsWith('text/html')) h.set('Content-Security-Policy', csp(new TextDecoder().decode(raw), https))
  const ttl = Number(/s-maxage=(\d+)/.exec(h.get('cache-control') ?? '')?.[1] ?? 0) * 1000
  if (cacheable && res.status === 200 && ttl > 0 && type.startsWith('text/html')) {
    const entry: Entry = {
      at: Date.now(), ttl, status: res.status, headers: [...h.entries()], raw,
      br: new Uint8Array(brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } })),
      gz: new Uint8Array(gzipSync(raw, { level: 6 })),
    }
    cachePage(key, entry)
    return respond(entry, accept, false)
  }
  if (raw.length < 1024) return new Response(raw, { status: res.status, headers: h })
  let body: Bytes = raw
  if (/\bbr\b/.test(accept)) { body = new Uint8Array(brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })); h.set('Content-Encoding', 'br') }
  else if (/\bgzip\b/.test(accept)) { body = new Uint8Array(gzipSync(raw, { level: 6 })); h.set('Content-Encoding', 'gzip') }
  h.append('Vary', 'Accept-Encoding')
  h.delete('Content-Length')
  return new Response(body, { status: res.status, statusText: res.statusText, headers: h })
})
