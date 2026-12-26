import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { sendWatchAlerts } from '@/lib/watchlist-send'

/**
 * Operator endpoint: send due watchlist alerts now. Called daily by cron
 * with the REFRESH_TOKEN as a bearer token; pass ?email= to test one address.
 */
export const POST: APIRoute = async ({ request, url }) => {
  if (!operatorAuthorised(request)) return new Response('Unauthorised', { status: 401 })
  const only = url.searchParams.getAll('email').filter(Boolean)
  const result = await sendWatchAlerts(new Date(), only.length ? only : undefined)
  return new Response(JSON.stringify(result, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
