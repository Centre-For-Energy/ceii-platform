/**
 * Newsletter subscriptions: double opt-in, one-click unsubscribe.
 * Stored as JSON in DATA_DIR (outside releases, so it survives deploys).
 */
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { env } from './env'

export interface Subscriber {
  email: string
  token: string
  status: 'pending' | 'confirmed'
  createdAt: string
  confirmedAt: string | null
  lastSentAt: string | null
  source: string
}

const dir = () => path.resolve(env('DATA_DIR') ?? path.join(env('DATA_CACHE_DIR') ?? './var/cache', '..', 'data'))
const file = () => path.join(dir(), 'subscribers.json')
let lock: Promise<unknown> = Promise.resolve()

async function load(): Promise<Subscriber[]> {
  if (!existsSync(file())) return []
  return JSON.parse(await readFile(file(), 'utf8'))
}
async function save(list: Subscriber[]) {
  await mkdir(dir(), { recursive: true })
  const tmp = `${file()}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(list, null, 1))
  await rename(tmp, file())
}
/** Serialise read-modify-write cycles so concurrent requests never lose updates. */
function mutate<T>(fn: (list: Subscriber[]) => T | Promise<T>): Promise<T> {
  const run = lock.then(async () => {
    const list = await load()
    const out = await fn(list)
    await save(list)
    return out
  })
  lock = run.catch(() => {})
  return run
}

export const isEmail = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,255}\.[a-z]{2,24}$/i.test(e)

export function subscribe(email: string, source = 'footer') {
  const e = email.trim().toLowerCase()
  return mutate((list) => {
    const existing = list.find((s) => s.email === e)
    if (existing) return { sub: existing, created: false }
    const sub: Subscriber = { email: e, token: randomBytes(24).toString('base64url'), status: 'pending', createdAt: new Date().toISOString(), confirmedAt: null, lastSentAt: null, source }
    list.push(sub)
    return { sub, created: true }
  })
}

export function confirm(token: string) {
  return mutate((list) => {
    const s = list.find((x) => x.token === token)
    if (!s) return null
    const fresh = s.status !== 'confirmed'
    if (fresh) { s.status = 'confirmed'; s.confirmedAt = new Date().toISOString() }
    return { sub: s, fresh }
  })
}

export function unsubscribe(token: string) {
  return mutate((list) => {
    const i = list.findIndex((x) => x.token === token)
    if (i < 0) return false
    list.splice(i, 1)
    return true
  })
}

export async function confirmedSubscribers() {
  return (await load()).filter((s) => s.status === 'confirmed')
}

export function markSent(emails: string[]) {
  const set = new Set(emails)
  const now = new Date().toISOString()
  return mutate((list) => { for (const s of list) if (set.has(s.email)) s.lastSentAt = now })
}

export async function stats() {
  const list = await load()
  return { total: list.length, confirmed: list.filter((s) => s.status === 'confirmed').length, pending: list.filter((s) => s.status === 'pending').length }
}

export async function allSubscribers() { return load() }
export function removeEmail(email: string) {
  return mutate((list) => { const i = list.findIndex((s) => s.email === email); if (i >= 0) list.splice(i, 1); return i >= 0 })
}
