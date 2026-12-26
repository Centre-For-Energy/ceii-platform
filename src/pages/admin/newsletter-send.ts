import type { APIRoute } from 'astro'
import { sameOrigin } from '@/lib/cms/auth'
import { sendBrief } from '@/lib/brief-send'
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  if (!locals.user || !sameOrigin(request)) return new Response('Unauthorised', { status: 401 })
  if (locals.user.role !== 'admin') return new Response('Forbidden', { status: 403 })
  const r = await sendBrief()
  return redirect(`/admin/subscribers?sent=${r.sent}`, 303)
}
