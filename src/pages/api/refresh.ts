import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { forceRefresh } from '@/lib/data/engine'
import { ALL_SOURCES } from '@/lib/data/sources'
import { purgeExpired } from '@/lib/cms/content'

/**
 * Operator endpoint: refresh every source now (or ?source=id).
 * Called by the cPanel cron job to keep the cache warm, and by the
 * deploy script after a release. Requires REFRESH_TOKEN as a bearer token.
 */
const authorised = operatorAuthorised

export const POST: APIRoute = async ({ request, url }) => {
  if (!authorised(request)) return new Response('Unauthorised', { status: 401 })
  const only = url.searchParams.get('source')
  const targets = ALL_SOURCES.filter((s) => !only || s.id === only)
  if (!targets.length) return new Response('Unknown source', { status: 404 })
  // Housekeeping rides on the same schedule: enforce the published retention periods.
  if (!only) { try { purgeExpired() } catch { /* never block a data refresh */ } }
  const results = []
  for (const def of targets) {
    const snap = await forceRefresh(def as Parameters<typeof forceRefresh>[0])
    results.push({ id: def.id, status: snap.status, fetchedAt: snap.fetchedAt, error: snap.error })
  }
  return new Response(JSON.stringify({ results }, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
