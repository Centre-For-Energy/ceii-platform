import type { APIRoute } from 'astro'

/** Lets Chrome's private prefetch proxy preload pages from search results. */
export const GET: APIRoute = () =>
  new Response('[{"user_agent":"prefetch-proxy","fraction":1.0}]\n', { headers: { 'Content-Type': 'application/trafficadvice+json', 'Cache-Control': 'public, max-age=86400' } })
