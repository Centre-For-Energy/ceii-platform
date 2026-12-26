/**
 * Small bounded in-memory cache for expensive public JSON payloads, so a
 * flood of requests for the same country or dashboard costs one build, not
 * one per request. The entry count is capped; the oldest is dropped first.
 */
type Hit = { at: number; body: string }
const store = new Map<string, Hit>()
const MAX = 128

export async function memo(key: string, ttlMs: number, build: () => Promise<string>): Promise<string> {
  const hit = store.get(key)
  if (hit && Date.now() - hit.at < ttlMs) return hit.body
  const body = await build()
  if (!store.has(key) && store.size >= MAX) store.delete(store.keys().next().value as string)
  store.set(key, { at: Date.now(), body })
  return body
}
