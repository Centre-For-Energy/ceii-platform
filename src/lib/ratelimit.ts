/**
 * In-memory sliding-window rate limits for public forms and sign-in.
 *
 * Keys must identify the visitor (see clientIp in geoip.ts), never the
 * socket address: behind the hosting proxy every request arrives from the
 * same local address, which would make one spammer lock everyone out.
 */
const buckets = new Map<string, number[]>()

/** Records an attempt and reports whether `key` is over `limit` attempts within `windowMs`. */
export function limited(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs)
  recent.push(now)
  buckets.set(key, recent)
  if (buckets.size > 50_000) for (const [k, v] of buckets) if (now - v.at(-1)! > windowMs) buckets.delete(k)
  return recent.length > limit
}

/** Clears a key (for example after a successful sign-in). */
export const reset = (key: string) => void buckets.delete(key)

/**
 * A plain mailbox address. Stricter than RFC 5322 on purpose: no quotes,
 * angle brackets, commas or semicolons, so a value can never smuggle extra
 * recipients into a Reply-To header.
 */
export const isEmail = (s: string) => s.length <= 200 && /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s)
