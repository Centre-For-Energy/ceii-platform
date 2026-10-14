import type { APIRoute } from 'astro'
import { COUNTRIES, countryHref } from '@/lib/countries'
import { clientIp, countryFor, countryOf } from '@/lib/geoip'
import { regimeFor } from '@/lib/privacy'

/** The visitor's country (by IP, resolved on this server). `?ip=` overrides it in development only. */
export const GET: APIRoute = ({ request, clientAddress, url }) => {
  const forced = import.meta.env.DEV ? url.searchParams.get('ip') : null
  const ip = forced || clientIp(request, clientAddress)
  const iso2 = forced ? countryOf(ip) : countryFor(request, ip)
  const c = iso2 ? COUNTRIES.find((x) => x.iso2 === iso2) : null
  const privacy = { ...regimeFor(iso2), gpc: request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1' }
  const body = c ? { iso2, iso3: c.iso3, name: c.common, flag: c.flag, href: countryHref(c), privacy } : { iso2: null, privacy }
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', Vary: 'X-Forwarded-For' } })
}
