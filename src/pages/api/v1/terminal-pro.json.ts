import type { APIRoute } from 'astro'
import { terminalPro } from '@/lib/terminal-pro'

/** Live payload for the full CEII Energy Terminal (polled every 60 s). */
export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await terminalPro()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=30' },
  })
