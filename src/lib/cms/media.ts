/** Uploads: images and PDFs only, verified by content signature, stored outside releases. */
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { dataDir, getDb, now } from './db'

export const uploadsDir = () => path.join(dataDir(), 'uploads')
const TYPES: { mime: string; ext: string; sig: (b: Buffer) => boolean; max: number }[] = [
  { mime: 'image/jpeg', ext: 'jpg', sig: (b) => b[0] === 0xff && b[1] === 0xd8, max: 10 << 20 },
  { mime: 'image/png', ext: 'png', sig: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), max: 10 << 20 },
  { mime: 'image/webp', ext: 'webp', sig: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP', max: 10 << 20 },
  { mime: 'application/pdf', ext: 'pdf', sig: (b) => b.subarray(0, 5).toString() === '%PDF-', max: 40 << 20 },
]

export async function saveUpload(file: File, kind: 'image' | 'pdf' | 'any' = 'any') {
  const buf = Buffer.from(await file.arrayBuffer())
  const t = TYPES.find((x) => x.sig(buf))
  if (!t) throw new Error('Only JPEG, PNG, WebP images and PDF documents can be uploaded.')
  if (kind === 'image' && !t.mime.startsWith('image/')) throw new Error('Please choose an image (JPEG, PNG or WebP).')
  if (kind === 'pdf' && t.mime !== 'application/pdf') throw new Error('Please choose a PDF document.')
  if (buf.length > t.max) throw new Error(`File is too large (max ${t.max >> 20} MB).`)
  mkdirSync(uploadsDir(), { recursive: true })
  const base = path.basename(file.name).replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) || 'file'
  const stored = `${base}-${randomBytes(4).toString('hex')}.${t.ext}`
  writeFileSync(path.join(uploadsDir(), stored), buf)
  getDb().prepare('INSERT INTO media (name, stored, mime, bytes, created_at) VALUES (?,?,?,?,?)').run(file.name.slice(0, 200), stored, t.mime, buf.length, now())
  return `/media/${stored}`
}
export const listMedia = () => getDb().prepare('SELECT * FROM media ORDER BY created_at DESC LIMIT 300').all() as unknown as { id: number; name: string; stored: string; mime: string; bytes: number; created_at: string }[]
