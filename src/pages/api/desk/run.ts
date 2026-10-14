import type { APIRoute } from 'astro'
import { operatorAuthorised } from '@/lib/token'
import { deskBusy, listDesk, runDesk } from '@/lib/desk'
import { clearPageCache } from '@/lib/pagecache'
import { submitIndexNow } from '@/lib/indexnow'
import { newsSlug } from '@/lib/data/newsroom'

/**
 * Operator endpoint, called by cron every 5 minutes: write new CEII Desk articles.
 * Replies at once and works in the background, because the hosting proxy cuts
 * off requests that run longer than a couple of minutes. The outcome appears
 * on /admin/desk.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!operatorAuthorised(request)) return new Response('Unauthorised', { status: 401 })
  const busy = deskBusy()
  if (!busy) runDesk().then((r) => {
    if (!r.written) return
    clearPageCache()
    // Tell search engines about the new articles straight away.
    const fresh = listDesk(r.written).map((d) => `/news/${newsSlug({ title: d.sources[0]?.title ?? d.title, link: d.sources[0]?.url ?? '' })}`)
    submitIndexNow([...fresh, '/news']).catch(() => {})
  }).catch((e) => console.error('[desk] run failed', e))
  return new Response(JSON.stringify({ status: busy ? 'busy' : 'started' }), { status: 202, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
