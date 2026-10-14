/**
 * Visitor country from IP, resolved locally with the DB-IP Country Lite
 * database (CC BY 4.0). No third-party request, nothing stored.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { Reader, type CountryResponse } from 'mmdb-lib'
import { env } from './env'

let reader: Reader<CountryResponse> | null | undefined

function open() {
  if (reader !== undefined) return reader
  const candidates = [env('GEOIP_DB'), path.resolve('data/geoip/dbip-country-lite.mmdb'), path.resolve('current/data/geoip/dbip-country-lite.mmdb')].filter(Boolean) as string[]
  const file = candidates.find((f) => existsSync(f))
  reader = file ? new Reader<CountryResponse>(readFileSync(file)) : null
  return reader
}

// Cloudflare's published edge ranges (cloudflare.com/ips). Its headers are
// believed only when the request really came through one of these.
const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22']
const CF_V6 = ['2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32']
const v4 = (ip: string) => { const p = ip.split('.').map(Number); return p.length === 4 && p.every((n) => n >= 0 && n < 256) ? ((p[0]! << 24) | (p[1]! << 16) | (p[2]! << 8) | p[3]!) >>> 0 : null }
const v6 = (ip: string) => {
  if (!ip.includes(':')) return null
  const [h, t = ''] = ip.split('::')
  const a = h ? h.split(':') : [], b = ip.includes('::') && t ? t.split(':') : []
  const groups = ip.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a
  if (groups.length !== 8) return null
  return groups.reduce((acc, g) => (acc << 16n) | BigInt(parseInt(g || '0', 16)), 0n)
}
export function isCloudflare(ip: string) {
  const a = v4(ip.replace(/^::ffff:/, ''))
  if (a != null) return CF_V4.some((c) => { const [net, bits] = c.split('/'); const m = Number(bits) ? (~0 << (32 - Number(bits))) >>> 0 : 0; return ((a & m) >>> 0) === ((v4(net!)! & m) >>> 0) })
  const b = v6(ip)
  if (b == null) return false
  return CF_V6.some((c) => { const [net, bits] = c.split('/'); const sh = 128n - BigInt(bits!); return b >> sh === v6(net!)! >> sh })
}

/**
 * The address of the computer that connected to us. The hosting proxy appends
 * the address it saw to X-Forwarded-For, so the LAST entry is the one we can
 * trust (earlier entries are whatever the client sent). When that address is
 * a Cloudflare edge, the visitor is in CF-Connecting-IP.
 */
function peer(request: Request, fallback?: string) {
  const fwd = request.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean).at(-1)
  return fwd || request.headers.get('x-real-ip') || fallback || ''
}
export function viaCloudflare(request: Request, fallback?: string) {
  return !!request.headers.get('cf-connecting-ip') && isCloudflare(peer(request, fallback))
}
export function clientIp(request: Request, fallback?: string) {
  const p = peer(request, fallback)
  if (isCloudflare(p)) return request.headers.get('cf-connecting-ip')?.trim() || p
  return p
}

/** The visitor's country: Cloudflare's header when proxied, else our own GeoIP lookup. */
export function countryFor(request: Request, ip: string): string | null {
  const cf = viaCloudflare(request) ? request.headers.get('cf-ipcountry') : null
  if (cf && /^[A-Z]{2}$/.test(cf) && cf !== 'XX' && cf !== 'T1') return cf
  return countryOf(ip)
}

export function countryOf(ip: string): string | null {
  if (!ip || ip === '::1' || ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.')) return null
  try {
    return open()?.get(ip.replace(/^::ffff:/, ''))?.country?.iso_code ?? null
  } catch {
    return null
  }
}
