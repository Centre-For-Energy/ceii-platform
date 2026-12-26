/** Admin audit trail: sign-ins and admin changes, kept in the same SQLite database. */
import { getDb, now } from './db'

export function audit(userId: number | null, actor: string, action: string, detail = '', ip = '') {
  try {
    getDb()
      .prepare('INSERT INTO audit (at, user_id, actor, action, detail, ip) VALUES (?, ?, ?, ?, ?, ?)')
      .run(now(), userId, actor.slice(0, 120), action.slice(0, 80), detail.slice(0, 300), ip.slice(0, 64))
  } catch { /* logging must never block an action */ }
}

export const listAudit = (limit = 300) =>
  getDb().prepare('SELECT * FROM audit ORDER BY id DESC LIMIT ?').all(limit) as unknown as {
    id: number; at: string; actor: string; action: string; detail: string; ip: string
  }[]
