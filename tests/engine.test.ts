import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { SourceDefinition } from '../src/lib/data/engine'

const dir = mkdtempSync(path.join(tmpdir(), 'ceii-engine-'))
let engine: typeof import('../src/lib/data/engine')

beforeAll(async () => {
  process.env.DATA_CACHE_DIR = path.join(dir, 'cache')
  process.env.DATA_SEED_DIR = path.join(dir, 'seed')
  engine = await import('../src/lib/data/engine')
})

const def = <T>(id: string, load: () => Promise<T>, extra: Partial<SourceDefinition<T>> = {}): SourceDefinition<T> => ({
  id, name: id, publisher: 'Test', url: 'https://example.com', licence: 'CC0', kind: 'open-data', cadence: 'test', ttlMs: 60_000, load, ...extra,
})

describe('data engine', () => {
  it('reports not-configured without calling the provider', async () => {
    let called = false
    const snap = await engine.read(def('nokey', async () => { called = true; return 1 }, { configured: () => false }))
    expect(snap.status).toBe('not-configured')
    expect(snap.data).toBeNull()
    expect(called).toBe(false)
  })

  it('returns live data on a successful cold fetch', async () => {
    const snap = await engine.read(def('ok', async () => ({ v: 42 })))
    expect(snap.status).toBe('live')
    expect(snap.data).toEqual({ v: 42 })
    expect(snap.fetchedAt).not.toBeNull()
  })

  it('never retries a failing metered source faster than its quota allows', async () => {
    let calls = 0
    const metered = def('metered', async () => { calls++; throw new Error('429') }, { minIntervalMs: 86_400_000 })
    await engine.read(metered)
    await engine.read(metered)
    await engine.forceRefresh(metered)
    expect(calls).toBe(1)
  })

  it('never invents data when a cold provider fails', async () => {
    const snap = await engine.read(def('down', async () => { throw new Error('boom') }))
    expect(snap.status).toBe('unavailable')
    expect(snap.data).toBeNull()
    expect(snap.error).toBe('boom')
  })

  it('serves an old snapshot as stale with its original retrieval time', async () => {
    const fetchedAt = Date.parse('2026-01-01T00:00:00Z')
    mkdirSync(path.join(dir, 'seed'), { recursive: true })
    writeFileSync(path.join(dir, 'seed', 'old.json'), JSON.stringify({ data: { v: 7 }, fetchedAt }))
    const snap = await engine.read(def('old', async () => { throw new Error('still down') }))
    expect(snap.status).toBe('stale')
    expect(snap.data).toEqual({ v: 7 })
    expect(snap.fetchedAt).toBe('2026-01-01T00:00:00.000Z')
  })
})
