/**
 * Constant-time secret comparison for operator endpoints. Both sides are
 * hashed first, so inputs of any length or encoding compare safely (a raw
 * timingSafeEqual throws when byte lengths differ, e.g. on non-ASCII input).
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { env } from './env'

const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest()

export function secretMatches(given: string | null | undefined, expected: string | null | undefined) {
  if (!expected || !given) return false
  return timingSafeEqual(digest(given), digest(expected))
}

/** `Authorization: Bearer <REFRESH_TOKEN>`, the cron and deploy credential. */
export const operatorAuthorised = (request: Request) =>
  secretMatches(request.headers.get('authorization')?.replace(/^Bearer\s+/i, ''), env('REFRESH_TOKEN'))
