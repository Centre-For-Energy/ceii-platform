/**
 * Reads the main text of a news article so the CEII Desk can work from the
 * full reporting rather than a feed excerpt. Respects robots.txt, identifies
 * itself, and never stores or republishes what it reads.
 */
import { safeFetch } from '../net'

const UA = 'CEII-Desk/1.0 (+https://centreforenergy.org/sources)'
const robotsCache = new Map<string, { rules: string[]; at: number }>()

async function allowed(url: URL) {
  const hit = robotsCache.get(url.host)
  let rules = hit && Date.now() - hit.at < 86_400_000 ? hit.rules : null
  if (!rules) {
    rules = []
    try {
      const { res: r, text: body } = await safeFetch(`${url.protocol}//${url.host}/robots.txt`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000), maxBytes: 500_000 })
      if (r.ok) {
        let applies = false
        for (const raw of body.split('\n')) {
          const line = raw.replace(/#.*/, '').trim()
          const [k, ...rest] = line.split(':')
          const v = rest.join(':').trim()
          if (/^user-agent$/i.test(k ?? '')) applies = v === '*' || /ceii/i.test(v)
          else if (applies && /^disallow$/i.test(k ?? '') && v) rules.push(v)
        }
      }
    } catch { /* unreachable robots.txt: treat as no rules */ }
    robotsCache.set(url.host, { rules, at: Date.now() })
  }
  const target = url.pathname + url.search
  return !rules.some((r) => robotsPattern(r).test(target))
}

/** robots.txt path pattern: prefix match, `*` matches anything, a trailing `$` anchors the end. */
export function robotsPattern(rule: string) {
  const end = rule.endsWith('$')
  const body = (end ? rule.slice(0, -1) : rule).split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')
  return new RegExp('^' + body + (end ? '$' : ''))
}

const decode = (s: string) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#8217;|&rsquo;/g, '’')
  .replace(/&#8216;|&lsquo;/g, '‘').replace(/&#8220;|&ldquo;/g, '“').replace(/&#8221;|&rdquo;/g, '”').replace(/&#8211;|&ndash;/g, '–')
  .replace(/&#8212;|&mdash;/g, '—').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

/** Paragraph text of the article body, or null if blocked or unreadable. */
export async function extractArticle(link: string): Promise<string | null> {
  const url = new URL(link)
  if (!(await allowed(url))) return null
  let fetched
  try { fetched = await safeFetch(link, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(12_000), maxBytes: 2_000_000 }) } catch { return null }
  const { res } = fetched
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) return null
  // A redirect may land on another site: its robots.txt applies too.
  if (fetched.url.host !== url.host && !(await allowed(fetched.url))) return null
  let html = fetched.text
  html = html.replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside|figure)\b[\s\S]*?<\/\1>/gi, ' ')
  const paras = (chunk: string) => [...chunk.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => decode(m[1]!.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 60 && !/^(subscribe|sign up|advertisement|read more|related:|copyright|©|all rights reserved|news update)/i.test(p) && !/all rights reserved|without (prior )?(express )?written permission/i.test(p))
  // Pages often hold several <article> blocks (teasers, related stories): keep the one with the most text.
  const candidates = [...html.matchAll(/<(article|main)\b[\s\S]*?<\/\1>/gi)].map((m) => paras(m[0]))
  const best = candidates.sort((a, b) => b.join('').length - a.join('').length)[0] ?? []
  const chosen = best.join('').length > 500 ? best : paras(html)
  const text = [...new Set(chosen)].join('\n\n')
  return text.length > 300 ? text.slice(0, 15_000) : null
}
