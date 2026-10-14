import type { APIRoute } from 'astro'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'
import { read } from '@/lib/data/engine'
import { ALL_SOURCES } from '@/lib/data/sources'

/**
 * Open data API: the same snapshots the website renders, with provenance.
 * /api/v1/news.json, /api/v1/fx.json, /api/v1/solar.json, /api/v1/worldbank.json …
 *
 * Some snapshots are several megabytes, so each is serialised and compressed
 * once per data update and served from memory after that.
 */
type Bytes = Uint8Array<ArrayBuffer>
const built = new Map<string, { stamp: string; raw: Bytes; br: Bytes; gz: Bytes }>()

export const GET: APIRoute = async ({ params, request }) => {
  const def = ALL_SOURCES.find((s) => s.id === params.source)
  if (!def) return new Response(JSON.stringify({ error: 'Unknown dataset' }), { status: 404, headers: { 'Content-Type': 'application/json' } })
  const snap = await read(def as Parameters<typeof read>[0])
  const stamp = `${snap.status}|${snap.fetchedAt}`
  let b = built.get(def.id)
  if (!b || b.stamp !== stamp) {
    const raw = new TextEncoder().encode(JSON.stringify({ source: snap.meta, status: snap.status, retrievedAt: snap.fetchedAt, data: snap.data }))
    b = { stamp, raw: raw as Bytes, br: new Uint8Array(brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })), gz: new Uint8Array(gzipSync(raw, { level: 6 })) }
    built.set(def.id, b)
  }
  const accept = request.headers.get('accept-encoding') ?? ''
  const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null
  return new Response(enc === 'br' ? b.br : enc === 'gzip' ? b.gz : b.raw, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300',
      'Access-Control-Allow-Origin': '*',
      Vary: 'Accept-Encoding',
      ...(enc ? { 'Content-Encoding': enc } : {}),
    },
  })
}
