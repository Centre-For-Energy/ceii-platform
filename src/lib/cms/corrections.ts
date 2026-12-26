/** Public corrections log: confirmed errors on CEII pages, what changed, and when. */
import { getDb, now } from './db'

export interface Correction {
  id: number
  url: string
  title: string
  summary: string
  correction: string
  status: 'corrected' | 'withdrawn'
  created_at: string
  updated_at: string
}

export const listCorrections = (limit = 200) =>
  getDb().prepare('SELECT * FROM corrections ORDER BY id DESC LIMIT ?').all(limit) as unknown as Correction[]

export function addCorrection(d: { url: string; title: string; summary: string; correction: string; status: 'corrected' | 'withdrawn' }): number {
  const t = now()
  const r = getDb()
    .prepare('INSERT INTO corrections (url, title, summary, correction, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(d.url.slice(0, 300), d.title.slice(0, 200), d.summary.slice(0, 500), d.correction.slice(0, 4000), d.status, t, t)
  return Number(r.lastInsertRowid)
}

export const removeCorrection = (id: number) => getDb().prepare('DELETE FROM corrections WHERE id = ?').run(id)
