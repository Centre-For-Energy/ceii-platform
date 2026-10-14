import type { APIRoute } from 'astro'
import { issueToken } from '@/lib/formguard'

/** A fresh signed token for the public forms (see lib/formguard.ts). Never cached. */
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ token: issueToken() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
