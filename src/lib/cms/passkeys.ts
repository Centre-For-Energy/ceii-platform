/**
 * Passkey (WebAuthn) sign-in for the admin area, built on SimpleWebAuthn.
 * A signed-in user adds passkeys on /admin/account; anyone can then sign in
 * with one on /admin/login. Challenges are single-use and expire after five
 * minutes; each is bound to the browser by an HttpOnly cookie.
 */
import { randomBytes } from 'node:crypto'
import type { AstroCookies } from 'astro'
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type AuthenticatorTransportFuture, type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { getDb, now } from './db'
import type { User } from './auth'

const RP_NAME = 'CEII Admin'
const COOKIE = 'ceii_pk'
const TTL = 5 * 60_000
const challenges = new Map<string, { challenge: string; userId?: number; at: number }>()

/** The relying party is the site's own host; the origin must match exactly. */
export function relyingParty(url: URL, request: Request) {
  const https = url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https'
  // The Host header keeps any port (the parsed URL may not); the passkey's origin must match exactly.
  const host = request.headers.get('host') ?? request.headers.get('x-forwarded-host') ?? url.host
  return { rpID: host.replace(/:\d+$/, ''), origin: `${https ? 'https' : 'http'}://${host}`, secure: https }
}

function remember(cookies: AstroCookies, challenge: string, secure: boolean, userId?: number) {
  const now = Date.now()
  for (const [k, v] of challenges) if (now - v.at > TTL) challenges.delete(k)
  const key = randomBytes(18).toString('base64url')
  challenges.set(key, { challenge, userId, at: now })
  cookies.set(COOKIE, key, { httpOnly: true, secure, sameSite: 'strict', path: '/admin', maxAge: TTL / 1000 })
}
/** Takes the pending challenge for this browser (single use). */
function take(cookies: AstroCookies) {
  const key = cookies.get(COOKIE)?.value
  cookies.delete(COOKIE, { path: '/admin' })
  const c = key ? challenges.get(key) : undefined
  if (key) challenges.delete(key)
  return c && Date.now() - c.at <= TTL ? c : null
}

type Row = { id: string; user_id: number; public_key: Uint8Array; counter: number; transports: string | null; name: string | null; created_at: string; last_used_at: string | null }
export const listPasskeys = (userId: number) =>
  getDb().prepare('SELECT id, name, created_at, last_used_at FROM passkeys WHERE user_id = ? ORDER BY created_at').all(userId) as unknown as Pick<Row, 'id' | 'name' | 'created_at' | 'last_used_at'>[]
export const deletePasskey = (userId: number, id: string) => getDb().prepare('DELETE FROM passkeys WHERE user_id = ? AND id = ?').run(userId, id)

export async function registrationOptions(user: User, url: URL, request: Request, cookies: AstroCookies) {
  const { rpID, secure } = relyingParty(url, request)
  const existing = getDb().prepare('SELECT id, transports FROM passkeys WHERE user_id = ?').all(user.id) as unknown as Pick<Row, 'id' | 'transports'>[]
  const options = await generateRegistrationOptions({
    rpName: RP_NAME, rpID, userName: user.email, userDisplayName: user.name,
    userID: new TextEncoder().encode(`ceii-user-${user.id}`),
    attestationType: 'none',
    excludeCredentials: existing.map((c) => ({ id: c.id, transports: c.transports ? (JSON.parse(c.transports) as AuthenticatorTransportFuture[]) : undefined })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  })
  remember(cookies, options.challenge, secure, user.id)
  return options
}

export async function registerPasskey(user: User, response: RegistrationResponseJSON, name: string, url: URL, request: Request, cookies: AstroCookies) {
  const pending = take(cookies)
  if (!pending || pending.userId !== user.id) throw new Error('This request has expired. Try again.')
  const { rpID, origin } = relyingParty(url, request)
  const v = await verifyRegistrationResponse({ response, expectedChallenge: pending.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true })
  if (!v.verified || !v.registrationInfo) throw new Error('The passkey could not be verified.')
  const { credential } = v.registrationInfo
  getDb().prepare('INSERT INTO passkeys (id, user_id, public_key, counter, transports, name, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(credential.id, user.id, credential.publicKey, credential.counter, JSON.stringify(credential.transports ?? []), name.slice(0, 60) || 'Passkey', now())
}

export async function authenticationOptions(url: URL, request: Request, cookies: AstroCookies) {
  const { rpID, secure } = relyingParty(url, request)
  // No allow-list: the browser offers the passkeys it holds for this site.
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' })
  remember(cookies, options.challenge, secure)
  return options
}

/** Verifies a passkey sign-in and returns the user it belongs to. */
export async function authenticate(response: AuthenticationResponseJSON, url: URL, request: Request, cookies: AstroCookies) {
  const pending = take(cookies)
  if (!pending) throw new Error('This sign-in request has expired. Try again.')
  const row = getDb().prepare('SELECT * FROM passkeys WHERE id = ?').get(response.id) as Row | undefined
  if (!row) throw new Error('This passkey is not registered for CEII Admin.')
  const { rpID, origin } = relyingParty(url, request)
  const v = await verifyAuthenticationResponse({
    response, expectedChallenge: pending.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: row.id, publicKey: new Uint8Array(row.public_key), counter: row.counter, transports: row.transports ? (JSON.parse(row.transports) as AuthenticatorTransportFuture[]) : undefined },
  })
  if (!v.verified) throw new Error('The passkey could not be verified.')
  getDb().prepare('UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?').run(v.authenticationInfo.newCounter, now(), row.id)
  return row.user_id
}
