/** Content repository: posts (insights), events and publications. */
import { Marked } from 'marked'
import { getDb, now, slugify } from './db'

export type ContentType = 'post' | 'event' | 'publication'
export interface Item {
  id: number; type: ContentType; slug: string; title: string; summary: string; body: string; category: string
  cover: string | null; file: string | null; status: 'draft' | 'published'; published_at: string | null
  starts_at: string | null; ends_at: string | null; location: string | null; online_url: string | null; registration: number
  author_id: number | null; created_at: string; updated_at: string; author_name?: string | null
}

export const TYPE_LABEL: Record<ContentType, { one: string; many: string; path: string }> = {
  post: { one: 'Insight', many: 'Insights', path: '/insights' },
  event: { one: 'Event', many: 'Events', path: '/events' },
  publication: { one: 'Publication', many: 'Publications', path: '/publications' },
}
export const CATEGORIES: Record<ContentType, string[]> = {
  post: ['Analysis', 'Commentary', 'Press release', 'Announcement', 'Interview'],
  event: ['Conference', 'Roundtable', 'Webinar', 'Workshop', 'Training'],
  publication: ['Report', 'Policy brief', 'Bulletin', 'Roadmap', 'Working paper'],
}

/** Markdown with raw HTML disabled: authors write Markdown, never script. */
const md = new Marked({ gfm: true, breaks: false })
// Raw HTML is dropped, and links or images can only use web, mail and on-site addresses.
const SAFE_URL = /^(https?:|mailto:|tel:|\/(?!\/)|#|\.{0,2}\/)/i
md.use({ renderer: { html: () => '' }, walkTokens(t) { if ((t.type === 'link' || t.type === 'image') && !SAFE_URL.test(t.href.trim())) t.href = '#' } })
export const renderMarkdown = (src: string) => md.parse(src, { async: false }) as string

const SELECT = 'SELECT c.*, u.name AS author_name FROM content c LEFT JOIN users u ON u.id = c.author_id'

export function listPublished(type: ContentType, limit = 100) {
  const order = type === 'event' ? 'c.starts_at DESC' : 'c.published_at DESC'
  return getDb().prepare(`${SELECT} WHERE c.type = ? AND c.status = 'published' AND (c.published_at IS NULL OR c.published_at <= ?) ORDER BY ${order} LIMIT ?`).all(type, now(), limit) as unknown as Item[]
}
export function upcomingEvents(limit = 6) {
  return getDb().prepare(`${SELECT} WHERE c.type = 'event' AND c.status = 'published' AND COALESCE(c.ends_at, c.starts_at) >= ? ORDER BY c.starts_at ASC LIMIT ?`).all(now(), limit) as unknown as Item[]
}
export function getPublished(type: ContentType, slug: string) {
  return getDb().prepare(`${SELECT} WHERE c.type = ? AND c.slug = ? AND c.status = 'published'`).get(type, slug) as unknown as Item | undefined
}
export function listAll(type: ContentType) {
  return getDb().prepare(`${SELECT} WHERE c.type = ? ORDER BY c.updated_at DESC`).all(type) as unknown as Item[]
}
export function getById(id: number) {
  return getDb().prepare(`${SELECT} WHERE c.id = ?`).get(id) as unknown as Item | undefined
}

export interface Draft {
  title: string; slug?: string; summary?: string; body?: string; category?: string; cover?: string | null; file?: string | null
  status?: 'draft' | 'published'; published_at?: string | null; starts_at?: string | null; ends_at?: string | null
  location?: string | null; online_url?: string | null; registration?: boolean
}

function uniqueSlug(type: ContentType, base: string, id?: number) {
  let slug = slugify(base), n = 1
  const q = getDb().prepare('SELECT id FROM content WHERE type = ? AND slug = ?')
  for (;;) {
    const hit = q.get(type, slug) as { id: number } | undefined
    if (!hit || hit.id === id) return slug
    slug = `${slugify(base)}-${++n}`
  }
}

export function save(type: ContentType, d: Draft, authorId: number, id?: number) {
  const db = getDb()
  const slug = uniqueSlug(type, d.slug || d.title, id)
  const status = d.status ?? 'draft'
  const published_at = status === 'published' ? d.published_at || (id ? (getById(id)?.published_at ?? now()) : now()) : d.published_at || null
  const vals = [slug, d.title.trim(), d.summary ?? '', d.body ?? '', d.category ?? '', d.cover ?? null, d.file ?? null, status, published_at,
    d.starts_at || null, d.ends_at || null, d.location || null, d.online_url || null, d.registration ? 1 : 0]
  if (id) {
    db.prepare(`UPDATE content SET slug=?, title=?, summary=?, body=?, category=?, cover=?, file=?, status=?, published_at=?, starts_at=?, ends_at=?, location=?, online_url=?, registration=?, updated_at=? WHERE id=?`).run(...vals, now(), id)
    return id
  }
  const r = db.prepare(`INSERT INTO content (slug, title, summary, body, category, cover, file, status, published_at, starts_at, ends_at, location, online_url, registration, author_id, type, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...vals, authorId, type, now(), now())
  return Number(r.lastInsertRowid)
}
export const remove = (id: number) => getDb().prepare('DELETE FROM content WHERE id = ?').run(id)

export function counts() {
  const db = getDb()
  const n = (sql: string, ...a: (string | number)[]) => (db.prepare(sql).get(...a) as { n: number }).n
  return {
    posts: n("SELECT COUNT(*) n FROM content WHERE type='post'"),
    events: n("SELECT COUNT(*) n FROM content WHERE type='event'"),
    publications: n("SELECT COUNT(*) n FROM content WHERE type='publication'"),
    drafts: n("SELECT COUNT(*) n FROM content WHERE status='draft'"),
    unread: n('SELECT COUNT(*) n FROM messages WHERE read_at IS NULL AND spam = 0'),
    messages: n('SELECT COUNT(*) n FROM messages'),
    registrations: n('SELECT COUNT(*) n FROM registrations'),
  }
}

/* Messages and registrations */
export function saveMessage(m: { name: string; email: string; organisation?: string; topic?: string; body: string; spam?: boolean }) {
  getDb().prepare('INSERT INTO messages (name, email, organisation, topic, body, created_at, spam) VALUES (?,?,?,?,?,?,?)').run(m.name, m.email, m.organisation ?? null, m.topic ?? null, m.body, now(), m.spam ? 1 : 0)
}
export const listMessages = () => getDb().prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 500').all() as unknown as { id: number; name: string; email: string; organisation: string | null; topic: string | null; body: string; created_at: string; read_at: string | null; spam: number }[]
export const markRead = (id: number) => getDb().prepare('UPDATE messages SET read_at = COALESCE(read_at, ?) WHERE id = ?').run(now(), id)
export const deleteMessage = (id: number) => getDb().prepare('DELETE FROM messages WHERE id = ?').run(id)

export function register(contentId: number, r: { name: string; email: string; organisation?: string; role?: string }) {
  try {
    getDb().prepare('INSERT INTO registrations (content_id, name, email, organisation, role, created_at) VALUES (?,?,?,?,?,?)').run(contentId, r.name, r.email.toLowerCase(), r.organisation ?? null, r.role ?? null, now())
    return 'ok'
  } catch { return 'already' }
}
export const registrationsFor = (contentId: number) => getDb().prepare('SELECT * FROM registrations WHERE content_id = ? ORDER BY created_at DESC').all(contentId) as unknown as { name: string; email: string; organisation: string | null; role: string | null; created_at: string }[]

/* First-party analytics: daily page views by path and country, no cookies, no IPs stored. */
export function recordView(path: string, country: string) {
  getDb().prepare('INSERT INTO pageviews (day, path, country, views) VALUES (?, ?, ?, 1) ON CONFLICT(day, path, country) DO UPDATE SET views = views + 1').run(now().slice(0, 10), path.slice(0, 200), country)
}
export function analytics(days = 30) {
  const db = getDb()
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
  return {
    daily: db.prepare('SELECT day, SUM(views) v FROM pageviews WHERE day >= ? GROUP BY day ORDER BY day').all(since) as unknown as { day: string; v: number }[],
    pages: db.prepare('SELECT path, SUM(views) v FROM pageviews WHERE day >= ? GROUP BY path ORDER BY v DESC LIMIT 15').all(since) as unknown as { path: string; v: number }[],
    countries: db.prepare("SELECT country, SUM(views) v FROM pageviews WHERE day >= ? AND country != '' GROUP BY country ORDER BY v DESC LIMIT 15").all(since) as unknown as { country: string; v: number }[],
    total: (db.prepare('SELECT COALESCE(SUM(views),0) v FROM pageviews WHERE day >= ?').get(since) as { v: number }).v,
  }
}

/** Retention, as stated in the privacy notice: messages 24 months, event registrations 12 months after the event. */
export function purgeExpired() {
  const db = getDb()
  const msgCut = new Date(Date.now() - 730 * 86_400_000).toISOString()
  const regCut = new Date(Date.now() - 365 * 86_400_000).toISOString()
  const m = db.prepare('DELETE FROM messages WHERE created_at < ?').run(msgCut).changes
  const r = db.prepare(`DELETE FROM registrations WHERE content_id IN (SELECT id FROM content WHERE type = 'event' AND COALESCE(ends_at, starts_at) < ?)`).run(regCut).changes
  return { messages: Number(m), registrations: Number(r) }
}
