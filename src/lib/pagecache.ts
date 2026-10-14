/** In-memory rendered-page cache shared by the middleware and the admin (cleared on publish). */
export type Bytes = Uint8Array<ArrayBuffer>
export type Entry = { at: number; ttl: number; status: number; headers: [string, string][]; br: Bytes; gz: Bytes; raw: Bytes }
export const pages = new Map<string, Entry>()
let bytes = 0
const size = (e: Entry) => e.raw.byteLength + e.br.byteLength + e.gz.byteLength
/** Memory budget for the cache; shared hosting kills processes that grow too large. */
const MAX_BYTES = 48 * 1024 * 1024

/** Stores a page, evicting expired entries first and then the oldest, to stay within the budget. */
export function cachePage(key: string, e: Entry) {
  const old = pages.get(key)
  if (old) { bytes -= size(old); pages.delete(key) }
  if (bytes + size(e) > MAX_BYTES) {
    const now = Date.now()
    for (const [k, v] of pages) if (now - v.at > v.ttl) { bytes -= size(v); pages.delete(k) }
    for (const [k, v] of pages) { if (bytes + size(e) <= MAX_BYTES) break; bytes -= size(v); pages.delete(k) }
  }
  pages.set(key, e)
  bytes += size(e)
}
export const clearPageCache = () => { pages.clear(); bytes = 0 }
