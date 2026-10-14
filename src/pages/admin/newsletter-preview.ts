import type { APIRoute } from 'astro'
import { buildBrief } from '@/lib/brief'
export const GET: APIRoute = async ({ locals }) => {
  if (!locals.user) return new Response('Unauthorised', { status: 401 })
  const b = await buildBrief()
  return new Response(b.html('#unsubscribe-preview'), { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
