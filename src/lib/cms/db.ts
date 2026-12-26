/**
 * CEII content database: SQLite built into Node.js (node:sqlite), so the
 * shared host needs no extra software. The file lives in DATA_DIR, outside
 * releases, so content survives every deploy.
 */
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { env } from '@/lib/env'

export const dataDir = () => path.resolve(env('DATA_DIR') ?? path.join(env('DATA_CACHE_DIR') ?? './var/cache', '..', 'data'))
let db: DatabaseSync | null = null

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'editor',
  password_hash TEXT NOT NULL, created_at TEXT NOT NULL, last_login_at TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS content (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('post','event','publication')),
  slug TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '', cover TEXT, file TEXT, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_at TEXT, starts_at TEXT, ends_at TEXT, location TEXT, online_url TEXT, registration INTEGER NOT NULL DEFAULT 0,
  author_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (type, slug)
);
CREATE INDEX IF NOT EXISTS content_type_status ON content (type, status, published_at DESC);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, organisation TEXT, topic TEXT, body TEXT NOT NULL,
  created_at TEXT NOT NULL, read_at TEXT
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY, content_id INTEGER NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  name TEXT NOT NULL, email TEXT NOT NULL, organisation TEXT, role TEXT, created_at TEXT NOT NULL, UNIQUE (content_id, email)
);
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, stored TEXT UNIQUE NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS desk (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, standfirst TEXT NOT NULL, body TEXT NOT NULL,
  topic TEXT, countries TEXT NOT NULL DEFAULT '[]', sources TEXT NOT NULL DEFAULT '[]', key_points TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','withdrawn')), model TEXT, words INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS desk_published ON desk (status, published_at DESC);
CREATE TABLE IF NOT EXISTS desk_links (
  link TEXT PRIMARY KEY, desk_id INTEGER REFERENCES desk(id) ON DELETE CASCADE, state TEXT NOT NULL DEFAULT 'done', attempts INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS desk_usage (day TEXT PRIMARY KEY, articles INTEGER NOT NULL DEFAULT 0, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, public_key BLOB NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0, transports TEXT, name TEXT, created_at TEXT NOT NULL, last_used_at TEXT
);
CREATE TABLE IF NOT EXISTS pageviews (
  day TEXT NOT NULL, path TEXT NOT NULL, country TEXT NOT NULL DEFAULT '', views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path, country)
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id INTEGER, actor TEXT NOT NULL DEFAULT '', action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS corrections (
  id INTEGER PRIMARY KEY, url TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, correction TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'corrected' CHECK (status IN ('corrected','withdrawn')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS watchlists (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed')),
  countries TEXT NOT NULL DEFAULT '[]', fuels TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL, confirmed_at TEXT, last_sent_at TEXT
);
CREATE INDEX IF NOT EXISTS watchlists_status ON watchlists (status);
`

export function getDb() {
  if (db) return db
  mkdirSync(dataDir(), { recursive: true })
  db = new DatabaseSync(path.join(dataDir(), 'ceii.db'))
  db.exec(SCHEMA)
  // Columns added after first release (ALTER fails harmlessly when they already exist).
  try { db.exec('ALTER TABLE messages ADD COLUMN spam INTEGER NOT NULL DEFAULT 0') } catch { /* present */ }
  return db
}

export const now = () => new Date().toISOString()
export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item'
