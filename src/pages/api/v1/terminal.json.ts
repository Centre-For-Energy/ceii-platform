import type { APIRoute } from 'astro'
import { terminalSnapshot } from '@/lib/terminal'
import { memo } from '@/lib/respcache'

/** Live payload for the CEII Energy Terminal (polled every 60 s). */
export const GET: APIRoute = async ({ url }) => {
  const iso = (url.searchParams.get('country') ?? 'WLD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'WLD'
  const body = await memo(`terminal:${iso}`, 30_000, async () => JSON.stringify(await terminalSnapshot(iso)))
  return new Response(body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=30, s-maxage=30' },
  })
}
