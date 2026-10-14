import type { APIRoute } from 'astro'
import { sameOrigin, startSession } from '@/lib/cms/auth'
import { authenticate, relyingParty } from '@/lib/cms/passkeys'

export const POST: APIRoute = async ({ request, url, cookies }) => {
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 })
  try {
    const userId = await authenticate((await request.json()) as Parameters<typeof authenticate>[0], url, request, cookies)
    startSession(userId, cookies, relyingParty(url, request).secure)
    return Response.json({ ok: true })
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 400 })
  }
}
