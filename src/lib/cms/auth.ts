/** Admin authentication: scrypt password hashes, server-side sessions, same-origin checks. */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { AstroCookies } from 'astro'
import { getDb, now } from './db'
import { audit } from './audit'

export type Role = 'admin' | 'editor'
export interface User { id: number; email: string; name: string; role: Role }
const COOKIE = 'ceii_session'
const DAYS = 14
/** Sessions are stored as SHA-256 digests: a copied database or backup cannot be replayed as a login. */
const digest = (token: string) => createHash('sha256').update(token).digest('base64url')

export function hashPassword(pw: string) {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('base64')}$${scryptSync(pw, salt, 64).toString('base64')}`
}
function verify(pw: string, stored: string) {
  const [, salt, hash] = stored.split('$')
  if (!salt || !hash) return false
  const a = scryptSync(pw, Buffer.from(salt, 'base64'), 64)
  const b = Buffer.from(hash, 'base64')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function createUser(email: string, name: string, password: string, role: Role = 'editor') {
  getDb().prepare('INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(email.toLowerCase().trim(), name.trim(), role, hashPassword(password), now())
}
export const userCount = () => (getDb().prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n

// Failed sign-ins, per visitor (8 per 15 minutes) and per account (20 per hour,
// which stops guessing spread across many addresses).
const attempts = new Map<string, number[]>()
const failures = (key: string, windowMs: number) => (attempts.get(key) ?? []).filter((t) => Date.now() - t < windowMs)
// Forget failures older than the longest window so the map cannot grow without bound.
const prune = () => { if (attempts.size < 5000) return; const now = Date.now(); for (const [k, v] of attempts) if (!v.some((t) => now - t < 3_600_000)) attempts.delete(k) }
export function login(email: string, password: string, ip: string, cookies: AstroCookies, secure: boolean): User | 'locked' | null {
  prune()
  const account = `acct:${email.toLowerCase().trim()}`
  const byIp = failures(ip, 15 * 60_000), byAccount = failures(account, 60 * 60_000)
  if (byIp.length >= 8 || byAccount.length >= 20) return 'locked'
  const row = getDb().prepare('SELECT id, email, name, role, password_hash FROM users WHERE email = ?').get(email.toLowerCase().trim()) as (User & { password_hash: string }) | undefined
  if (!row || !verify(password, row.password_hash)) {
    attempts.set(ip, [...byIp, Date.now()]); attempts.set(account, [...byAccount, Date.now()])
    return null
  }
  attempts.delete(ip); attempts.delete(account)
  startSession(row.id, cookies, secure)
  audit(row.id, row.email, 'sign in', 'password', ip)
  return { id: row.id, email: row.email, name: row.name, role: row.role }
}

/** Signs a user in: a random token in an HttpOnly cookie, stored only as its digest. Used by password and passkey sign-in. */
export function startSession(userId: number, cookies: AstroCookies, secure: boolean) {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + DAYS * 86_400_000)
  const db = getDb()
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(digest(token), userId, now(), expires.toISOString())
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), userId)
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now())
  cookies.set(COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', expires })
}

export function currentUser(cookies: AstroCookies): User | null {
  const token = cookies.get(COOKIE)?.value
  if (!token) return null
  const row = getDb().prepare('SELECT u.id, u.email, u.name, u.role, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(digest(token)) as (User & { expires_at: string }) | undefined
  if (!row || row.expires_at < now()) return null
  return { id: row.id, email: row.email, name: row.name, role: row.role }
}

export function logout(cookies: AstroCookies) {
  const token = cookies.get(COOKIE)?.value
  if (token) getDb().prepare('DELETE FROM sessions WHERE token = ?').run(digest(token))
  cookies.delete(COOKIE, { path: '/' })
}

/** Reject cross-site form posts to admin endpoints (CSRF): Origin/Referer must match Host. */
export function sameOrigin(request: Request) {
  // The Host header is set by the web server from the request line; X-Forwarded-Host is only a fallback.
  const host = request.headers.get('host') ?? request.headers.get('x-forwarded-host')
  const src = request.headers.get('origin') ?? request.headers.get('referer')
  if (!host || !src) return false
  try { return new URL(src).host === host } catch { return false }
}
