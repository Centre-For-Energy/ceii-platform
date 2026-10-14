import type { APIRoute } from 'astro'
import { sameOrigin } from '@/lib/cms/auth'
import { authenticationOptions } from '@/lib/cms/passkeys'
import { clientIp } from '@/lib/geoip'
import { limited } from '@/lib/ratelimit'

export const POST: APIRoute = async ({ request, url, cookies, clientAddress }) => {
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 })
  if (limited(`pk:${clientIp(request, clientAddress)}`, 30, 15 * 60_000)) return new Response('Too many attempts', { status: 429 })
  return Response.json(await authenticationOptions(url, request, cookies))
}
