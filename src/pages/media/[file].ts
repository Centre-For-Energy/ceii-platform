import type { APIRoute } from 'astro'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { uploadsDir } from '@/lib/cms/media'

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' }

/** Serves uploaded media. Names are generated server-side; anything else is rejected. */
export const GET: APIRoute = ({ params }) => {
  const name = params.file ?? ''
  if (!/^[a-z0-9-]+\.(jpg|png|webp|pdf)$/.test(name)) return new Response('Not found', { status: 404 })
  const file = path.join(uploadsDir(), name)
  if (!existsSync(file)) return new Response('Not found', { status: 404 })
  const ext = name.split('.').pop()!
  return new Response(new Uint8Array(readFileSync(file)), {
    headers: {
      'Content-Type': MIME[ext]!, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
      ...(ext === 'pdf' ? { 'Content-Disposition': `inline; filename="${name}"` } : {}),
    },
  })
}
