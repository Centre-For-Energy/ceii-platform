import type { APIRoute } from 'astro'
import { sameOrigin } from '@/lib/cms/auth'
import { registerPasskey } from '@/lib/cms/passkeys'

export const POST: APIRoute = async ({ request, url, cookies, locals }) => {
  if (!locals.user || !sameOrigin(request)) return new Response('Forbidden', { status: 403 })
  try {
    const body = (await request.json()) as { response: Parameters<typeof registerPasskey>[1]; name?: string }
    await registerPasskey(locals.user, body.response, String(body.name ?? ''), url, request, cookies)
    return Response.json({ ok: true })
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 400 })
  }
}
