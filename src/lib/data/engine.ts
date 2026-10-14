/**
 * The data engine: a small stale-while-revalidate cache that sits between
 * the website and every external provider.
 *
 * Guarantees
 *  - A page render never waits on a provider once any snapshot exists:
 *    the last good snapshot is served immediately and refreshed in the
 *    background.
 *  - A cold cache waits at most `coldTimeoutMs` before rendering an honest
 *    "unavailable" state.
 *  - Snapshots persist to disk (DATA_CACHE_DIR) so restarts and provider
 *    outages keep serving the last verified data — labelled with the time
 *    it was actually fetched, never relabelled as current.
 *  - A source without credentials reports `not-configured`; nothing is
 *    substituted for it.
 */
import { env } from '@/lib/env'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

export type SourceStatus = 'live' | 'stale' | 'unavailable' | 'not-configured'

export interface SourceMeta {
  id: string
  name: string
  publisher: string
  url: string
  licence: string
  /** Shown beside the data: what it is and what it is not. */
  caveat?: string
  /** Official (government/regulator) vs third-party vs open data. */
  kind: 'official' | 'open-data' | 'commercial' | 'press'
  /** Human description of the refresh cadence. */
  cadence: string
}

export interface SourceDefinition<T> extends SourceMeta {
  /** How long a snapshot counts as current. */
  ttlMs: number
  /** Upper bound for one load (default 15 s). */
  timeoutMs?: number
  configured?: () => boolean
  /**
   * Metered providers: never call more often than this, even when an operator
   * forces a refresh (free API plans allow only a few calls a month).
   */
  minIntervalMs?: number
  load: (signal: AbortSignal) => Promise<T>
  /**
   * Optional: extract a dated point from each successful load. Points are
   * appended to <id>-history.json, building a real time series from the
   * platform's own observations (never back-filled or interpolated).
   */
  history?: (data: T) => { t: string; v: Record<string, number> } | null
}

export interface Snapshot<T> {
  meta: SourceMeta
  status: SourceStatus
  data: T | null
  fetchedAt: string | null
  /** Most recent failure, if the last attempt failed. */
  error: string | null
}

interface Entry<T> {
  data: T
  fetchedAt: number
}

const COLD_TIMEOUT_MS = 4_000
const LOAD_TIMEOUT_MS = 15_000
const RETRY_AFTER_FAILURE_MS = 60_000

const CACHE_DIR = path.resolve(env('DATA_CACHE_DIR') ?? './var/cache')
const SEED_DIR = path.resolve(env('DATA_SEED_DIR') ?? './seed')

const memory = new Map<string, Entry<unknown>>()
const inflight = new Map<string, Promise<void>>()
const lastFailure = new Map<string, { at: number; message: string }>()

function strip<T>(def: SourceDefinition<T>): SourceMeta {
  const { id, name, publisher, url, licence, caveat, kind, cadence } = def
  return { id, name, publisher, url, licence, caveat, kind, cadence }
}

async function readDisk<T>(id: string): Promise<Entry<T> | null> {
  for (const dir of [CACHE_DIR, SEED_DIR]) {
    const file = path.join(dir, `${id}.json`)
    if (!existsSync(file)) continue
    try {
      return JSON.parse(await readFile(file, 'utf8')) as Entry<T>
    } catch {
      /* corrupt snapshot — fall through */
    }
  }
  return null
}

async function writeDisk<T>(id: string, entry: Entry<T>) {
  await mkdir(CACHE_DIR, { recursive: true })
  const file = path.join(CACHE_DIR, `${id}.json`)
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(entry))
  await rename(tmp, file) // atomic swap: readers never see a half-written file
}

export interface HistoryPoint { t: string; v: Record<string, number> }

async function appendHistory(id: string, point: HistoryPoint | null) {
  if (!point) return
  const file = path.join(CACHE_DIR, `${id}-history.json`)
  let points: HistoryPoint[] = []
  if (existsSync(file)) points = JSON.parse(await readFile(file, 'utf8'))
  else if (existsSync(path.join(SEED_DIR, `${id}-history.json`))) points = JSON.parse(await readFile(path.join(SEED_DIR, `${id}-history.json`), 'utf8'))
  if (points.at(-1)?.t === point.t) return
  points.push(point)
  const tmp = `${file}.${process.pid}.tmp`
  await mkdir(CACHE_DIR, { recursive: true })
  await writeFile(tmp, JSON.stringify(points.slice(-730)))
  await rename(tmp, file)
}

/** The platform's own observation history for a source, oldest first. */
export async function readHistory(id: string): Promise<HistoryPoint[]> {
  for (const dir of [CACHE_DIR, SEED_DIR]) {
    const file = path.join(dir, `${id}-history.json`)
    if (existsSync(file)) {
      try { return JSON.parse(await readFile(file, 'utf8')) } catch { /* fall through */ }
    }
  }
  return []
}

function refresh<T>(def: SourceDefinition<T>): Promise<void> {
  const running = inflight.get(def.id)
  if (running) return running
  const job = (async () => {
    try {
      const data = await def.load(AbortSignal.timeout(def.timeoutMs ?? LOAD_TIMEOUT_MS))
      const entry = { data, fetchedAt: Date.now() }
      memory.set(def.id, entry)
      lastFailure.delete(def.id)
      await writeDisk(def.id, entry).catch(() => {})
      if (def.history) await appendHistory(def.id, def.history(data)).catch(() => {})
    } catch (err) {
      // Status pages are public: never echo a credential that a provider put in an error message.
      const message = (err instanceof Error ? err.message : String(err)).replace(/((?:api[_-]?)?key|token|secret|password)=[^&\s]+/gi, '$1=[redacted]')
      lastFailure.set(def.id, { at: Date.now(), message })
    } finally {
      inflight.delete(def.id)
    }
  })()
  inflight.set(def.id, job)
  return job
}

export async function read<T>(def: SourceDefinition<T>): Promise<Snapshot<T>> {
  const meta = strip(def)
  if (def.configured && !def.configured()) {
    return { meta, status: 'not-configured', data: null, fetchedAt: null, error: null }
  }

  let entry = memory.get(def.id) as Entry<T> | undefined
  if (!entry) {
    const disk = await readDisk<T>(def.id)
    if (disk) memory.set(def.id, (entry = disk))
  }

  const failure = lastFailure.get(def.id)
  // Metered providers (minIntervalMs) are never retried faster than their quota allows,
  // even after a failure: page traffic must not burn a month's calls in an afternoon.
  const metered = throttled(def, entry?.fetchedAt, failure?.at)
  const coolingDown = metered || (failure && Date.now() - failure.at < RETRY_AFTER_FAILURE_MS)
  const isFresh = entry && Date.now() - entry.fetchedAt < def.ttlMs

  if (!isFresh && !coolingDown) {
    const job = refresh(def)
    if (!entry) {
      // Cold start: give the provider a short window, then render honestly.
      await Promise.race([job, new Promise((r) => setTimeout(r, COLD_TIMEOUT_MS))])
      entry = memory.get(def.id) as Entry<T> | undefined
    }
  }

  const err = lastFailure.get(def.id)?.message ?? null
  if (!entry) return { meta, status: 'unavailable', data: null, fetchedAt: null, error: err }
  const fresh = Date.now() - entry.fetchedAt < def.ttlMs
  return {
    meta,
    status: fresh ? 'live' : 'stale',
    data: entry.data,
    fetchedAt: new Date(entry.fetchedAt).toISOString(),
    error: err,
  }
}

/**
 * Whether a metered source must not be called yet: within minIntervalMs of its
 * last success, or within a shorter backoff (at most 6 h) of its last failure.
 */
function throttled(def: { minIntervalMs?: number }, okAt?: number, failedAt?: number) {
  if (!def.minIntervalMs) return false
  const now = Date.now()
  return (okAt != null && now - okAt < def.minIntervalMs) || (failedAt != null && now - failedAt < Math.min(def.minIntervalMs, 6 * 3_600_000))
}

/** Force a refresh and wait for it (operators, warm-up script). */
export async function forceRefresh<T>(def: SourceDefinition<T>) {
  if (def.minIntervalMs) {
    const entry = (memory.get(def.id) as Entry<T> | undefined) ?? (await readDisk<T>(def.id))
    if (throttled(def, entry?.fetchedAt, lastFailure.get(def.id)?.at)) return read(def)
  }
  lastFailure.delete(def.id)
  await refresh(def)
  return read(def)
}

/** fetch() with a descriptive User-Agent and status checking. */
export async function getJSON<T = unknown>(url: string, signal: AbortSignal, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal,
    headers: { 'User-Agent': 'CEII-Platform/1.0 (+https://centreforenergy.org)', Accept: 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`)
  return (await res.json()) as T
}

export async function getText(url: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(url, {
    signal,
    headers: { 'User-Agent': 'CEII-Platform/1.0 (+https://centreforenergy.org)' },
  })
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`)
  return res.text()
}
