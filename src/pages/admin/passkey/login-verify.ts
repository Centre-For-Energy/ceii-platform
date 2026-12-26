import type { APIRoute } from 'astro'
import { sameOrigin, startSession } from '@/lib/cms/auth'
import { authenticate, relyingParty } from '@/lib/cms/passkeys'
import { getDb } from '@/lib/cms/db'
import { audit } from '@/lib/cms/audit'
import { clientIp } from '@/lib/geoip'

export const POST: APIRoute = async ({ request, url, cookies, clientAddress }) => {
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 })
  try {
    const userId = await authenticate((await request.json()) as Parameters<typeof authenticate>[0], url, request, cookies)
    startSession(userId, cookies, relyingParty(url, request).secure)
    const email = (getDb().prepare('SELECT email FROM users WHERE id = ?').get(userId) as { email?: string } | undefined)?.email ?? ''
    audit(userId, email, 'sign in', 'passkey', clientIp(request, clientAddress))
    return Response.json({ ok: true })
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 400 })
  }
}
