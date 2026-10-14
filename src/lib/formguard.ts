/**
 * Spam defence for the public forms (contact, privacy request, newsletter,
 * event registration).
 *
 * 1. A signed form token: the page asks /api/form-token for it when a person
 *    starts using a form. Bots that post straight to the endpoint (the bulk
 *    of form spam) never have one. A token must be at least 2 s and at most
 *    3 h old.
 * 2. A content score: dotted Gmail addresses (one inbox posing as endless
 *    "different" senders), link-stuffed messages and known spam templates.
 *
 * Spam is never emailed to staff. Contact and privacy messages flagged as
 * spam are still stored, marked as spam, so a real person caught by mistake
 * (for example without JavaScript) is never lost.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { env } from './env'

const secret = () => createHash('sha256').update(`ceii-forms:${env('FORM_SECRET') ?? env('REFRESH_TOKEN') ?? 'dev'}`).digest()
const sign = (ts: string) => createHmac('sha256', secret()).update(ts).digest('base64url')

export function issueToken(now = Date.now()) {
  const ts = String(now)
  return `${ts}.${sign(ts)}`
}

export function tokenValid(token: string | null | undefined, now = Date.now()) {
  if (!token) return false
  const [ts, sig] = token.split('.')
  if (!ts || !sig || !/^\d{13}$/.test(ts)) return false
  const a = Buffer.from(sig), b = Buffer.from(sign(ts))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  const age = now - Number(ts)
  return age >= 2000 && age <= 3 * 3_600_000
}

const PHRASES = [
  'i don\'t usually jump into discussions', 'i don’t usually jump into discussions', 'hi everyone!', 'seo services', 'backlinks', 'rank your website',
  'guest post', 'casino', 'viagra', 'cialis', 'crypto investment', 'bitcoin investment', 'forex signals', 'loan offer', 'web design services',
  'increase your traffic', 'first page of google', 'whatsapp me', 'telegram me', 'adult', 'escort',
]

export interface FormInput { token?: string | null; name?: string; email?: string; organisation?: string; body?: string }

/** A spam score and the reasons behind it; 3 or more is treated as spam. */
export function spamScore(f: FormInput, now = Date.now()) {
  const reasons: string[] = []
  let score = 0
  if (!tokenValid(f.token, now)) { score += 3; reasons.push('no valid form token') }
  const [local = '', domain = ''] = (f.email ?? '').toLowerCase().split('@')
  if ((domain === 'gmail.com' || domain === 'googlemail.com') && (local.match(/\./g)?.length ?? 0) >= 3) { score += 3; reasons.push('dotted Gmail address') }
  const body = (f.body ?? '').toLowerCase()
  const links = body.match(/https?:\/\/|www\./g)?.length ?? 0
  if (links >= 2) { score += 3; reasons.push(`${links} links`) } else if (links === 1) { score += 1; reasons.push('a link') }
  const phrase = PHRASES.find((p) => body.includes(p) || (f.organisation ?? '').toLowerCase().includes(p))
  if (phrase) { score += 3; reasons.push(`spam phrase "${phrase}"`) }
  if (/^[A-Z][a-z]+[A-Z][a-z]+$/.test(f.name ?? '')) { score += 1; reasons.push('run-together name') }
  return { score, spam: score >= 3, reasons }
}
