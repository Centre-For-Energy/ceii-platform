import type { APIRoute } from 'astro'

/** Liveness probe for deploy validation and uptime monitors. Never touches providers. */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({ ok: true, service: 'ceii-platform', version: import.meta.env.PUBLIC_RELEASE ?? 'dev', time: new Date().toISOString() }),
    { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
  )
