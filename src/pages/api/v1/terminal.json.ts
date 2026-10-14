import type { APIRoute } from 'astro'
import { terminalSnapshot } from '@/lib/terminal'

/** Live payload for the CEII Energy Terminal (polled every 60 s). */
export const GET: APIRoute = async ({ url }) =>
  new Response(JSON.stringify(await terminalSnapshot((url.searchParams.get('country') ?? 'WLD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'WLD')), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=30, s-maxage=30' },
  })
