/**
 * Cloudflare Turnstile: a privacy-friendly "I am human" check for the public
 * forms. It is off until both keys are set in the server environment:
 *
 *   PUBLIC_TURNSTILE_SITE_KEY  (shown in the page; create a widget at
 *                               https://dash.cloudflare.com → Turnstile)
 *   TURNSTILE_SECRET_KEY       (private; checks the answer with Cloudflare)
 *
 * With no keys the site behaves exactly as before (signed form token,
 * honeypot, rate limit, content score).
 */
import { env } from './env'

const siteKey = () => env('PUBLIC_TURNSTILE_SITE_KEY')

export const turnstileSiteKey = () => siteKey()
export const turnstileOn = () => Boolean(siteKey() && env('TURNSTILE_SECRET_KEY'))

/** True when the check is off, or when Cloudflare confirms the token. */
export async function humanVerified(token: string | null | undefined, ip?: string): Promise<boolean> {
  if (!turnstileOn()) return true
  if (!token) return false
  try {
    const body = new URLSearchParams({ secret: env('TURNSTILE_SECRET_KEY')!, response: token.slice(0, 2048) })
    if (ip) body.set('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    })
    const out = (await res.json()) as { success?: boolean }
    return out.success === true
  } catch (err) {
    console.error('[turnstile] check failed', err)
    return false
  }
}
