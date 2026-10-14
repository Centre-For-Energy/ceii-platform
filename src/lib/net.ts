/**
 * Outbound fetches to addresses that came from third parties (feed links,
 * redirects). Guards against server-side request forgery: only http(s) on
 * standard ports, only hosts that resolve to public addresses, every redirect
 * re-checked, and the body read with a hard size cap.
 */
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const PRIVATE_V4 = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const
const n4 = (ip: string) => ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0

/** Expands an IPv6 address to its eight 16-bit groups, or null. */
function groups6(ip: string): number[] | null {
  let s = ip.toLowerCase().split('%')[0]!
  // A trailing dotted IPv4 part (::ffff:1.2.3.4, ::1.2.3.4) becomes two groups.
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (v4) { if (isIP(v4[1]!) !== 4) return null; const n = n4(v4[1]!); s = s.slice(0, -v4[1]!.length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}` }
  const [head, tail] = s.split('::')
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : []
  const all = s.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a
  if (all.length !== 8) return null
  const g = all.map((x) => parseInt(x || '0', 16))
  return g.every((x) => Number.isInteger(x) && x >= 0 && x <= 0xffff) ? g : null
}

export function isPublicAddress(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) return !PRIVATE_V4.some(([net, bits]) => { const m = (~0 << (32 - bits)) >>> 0; return ((n4(ip) & m) >>> 0) === ((n4(net) & m) >>> 0) })
  if (v !== 6) return false
  const g = groups6(ip)
  if (!g) return false
  const embedded = (hi: number, lo: number) => isPublicAddress(`${hi >>> 8}.${hi & 0xff}.${lo >>> 8}.${lo & 0xff}`)
  // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d): judge the IPv4 address inside.
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) return g[5] === 0 && g[6] === 0 && g[7]! <= 1 ? false : embedded(g[6]!, g[7]!)
  // NAT64 (64:ff9b::/96) and 6to4 (2002::/16) also carry an IPv4 address.
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return embedded(g[6]!, g[7]!)
  if (g[0] === 0x2002) return embedded(g[1]!, g[2]!)
  const first = g[0]!
  if ((first & 0xfe00) === 0xfc00) return false // unique local fc00::/7
  if ((first & 0xffc0) === 0xfe80 || (first & 0xffc0) === 0xfec0) return false // link-local, site-local
  if ((first & 0xff00) === 0xff00) return false // multicast
  if (first === 0x2001 && g[1] === 0x0db8) return false // documentation
  if (g.every((x) => x === 0)) return false
  return true
}

async function check(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('blocked scheme')
  if (url.port && url.port !== '80' && url.port !== '443') throw new Error('blocked port')
  if (url.username || url.password) throw new Error('blocked credentials')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  if (!addrs.length || !addrs.every(isPublicAddress)) throw new Error('blocked address')
}

/** fetch() for untrusted URLs. Returns the final response and its body text (at most `maxBytes`). */
export async function safeFetch(link: string, init: RequestInit & { maxBytes?: number } = {}) {
  let url = new URL(link)
  for (let hop = 0; hop < 5; hop++) {
    await check(url)
    const res = await fetch(url, { ...init, redirect: 'manual' })
    const loc = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && loc) { await res.body?.cancel(); url = new URL(loc, url); continue }
    const max = init.maxBytes ?? 2_000_000
    let text = ''
    if (res.body) {
      const reader = res.body.getReader(), dec = new TextDecoder()
      let size = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        text += dec.decode(value, { stream: true })
        if (size >= max) { await reader.cancel(); break }
      }
    }
    return { res, url, text }
  }
  throw new Error('too many redirects')
}
