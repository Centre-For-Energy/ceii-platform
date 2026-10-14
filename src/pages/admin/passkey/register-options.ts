import type { APIRoute } from 'astro'
import { sameOrigin } from '@/lib/cms/auth'
import { registrationOptions } from '@/lib/cms/passkeys'

export const POST: APIRoute = async ({ request, url, cookies, locals }) => {
  if (!locals.user || !sameOrigin(request)) return new Response('Forbidden', { status: 403 })
  return Response.json(await registrationOptions(locals.user, url, request, cookies))
}
