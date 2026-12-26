/**
 * Site-wide search: one index over the Centre's pages, datasets, countries,
 * glossary, articles, events, publications and the newsroom. Runs on the
 * server from the same cached data the pages use; no third party is called.
 */
import { NAV, FOOTER_EXTRA } from './site'
import { COUNTRIES } from './countries'
import { INDICATORS, THEMES } from './data/indicators'
import { TERMS } from './glossary'
import { TYPE_LABEL, listPublished, type ContentType } from './cms/content'
import { listDesk } from './desk'
import { getNews } from './data'
import { readArchive, newsSlug } from './data/newsroom'

export type Kind = 'Page' | 'Dataset' | 'Country' | 'News' | 'Insight' | 'Event' | 'Publication' | 'Glossary'
export interface Hit { kind: Kind; title: string; detail: string; href: string; meta: string }
export interface Results { hits: Hit[]; total: number }

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
const queryTerms = (q: string) => fold(q).split(/[^a-z0-9]+/).filter((w) => w.length >= 2).slice(0, 6)

/** Every word in the query must appear; titles score above descriptions. */
function rank(title: string, text: string, words: string[]): number {
  const t = fold(title), x = fold(text)
  let score = 0
  for (const w of words) {
    if (!t.includes(w) && !x.includes(w)) return 0
    const word = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)
    score += t === w ? 12 : t.startsWith(w) ? 8 : word ? 5 : t.includes(w) ? 3 : 1
  }
  return score
}

interface Entry extends Hit { text: string }

const PAGES: { href: string; label: string; note: string }[] = (() => {
  const all = [
    ...NAV.map((g) => ({ href: g.href, label: g.label, note: g.summary })),
    ...NAV.flatMap((g) => g.links.map((l) => ({ href: l.href, label: l.label, note: g.summary }))),
    ...FOOTER_EXTRA.help.map((l) => ({ href: l.href, label: l.label, note: 'Help and legal' })),
    { href: '/sources', label: 'Sources and methodology', note: 'Where every figure comes from, and how fresh it is.' },
    { href: '/news/standards', label: 'Newsroom standards', note: 'How the CEII Desk reports and attributes.' },
    { href: '/security', label: 'Security and disclosure', note: 'How to report a security problem to the Centre.' },
    { href: '/search', label: 'Search', note: 'Search the whole site.' },
  ]
  const seen = new Set<string>()
  return all.filter((p) => { const k = `${p.href}|${p.label}`; if (seen.has(k)) return false; seen.add(k); return true })
})()

async function corpus(): Promise<Entry[]> {
  const out: Entry[] = []
  for (const p of PAGES) out.push({ kind: 'Page', title: p.label, detail: p.note, href: p.href, meta: 'Centre website', text: p.note })
  for (const i of INDICATORS) {
    out.push({ kind: 'Dataset', title: i.title, detail: `${i.short} — ${i.unit}`, href: `/data/indicators/${i.slug}`, meta: THEMES[i.theme].title, text: `${i.why} ${i.short} ${i.unit}` })
  }
  for (const c of COUNTRIES) {
    out.push({ kind: 'Country', title: c.common, detail: `${c.region}${c.capital ? ` · ${c.capital}` : ''}`, href: `/countries/${c.slug}`, meta: c.iso3, text: `${c.iso3} ${c.region} ${c.capital ?? ''}` })
  }
  for (const t of TERMS) {
    out.push({ kind: 'Glossary', title: t.term, detail: t.def, href: `/glossary#${t.id}`, meta: t.also ? `Also: ${t.also}` : 'Glossary', text: `${t.also ?? ''} ${t.def}` })
  }
  try {
    for (const type of ['post', 'event', 'publication'] as ContentType[]) {
      for (const it of listPublished(type, 200)) {
        out.push({
          kind: type === 'post' ? 'Insight' : type === 'event' ? 'Event' : 'Publication',
          title: it.title, detail: it.summary || it.category || TYPE_LABEL[type].one,
          href: `${TYPE_LABEL[type].path}/${it.slug}`, meta: it.category || TYPE_LABEL[type].one, text: `${it.summary} ${it.body.slice(0, 400)}`,
        })
      }
    }
  } catch { /* database not ready */ }

  // Newsroom: CEII Desk articles first (same address as the wire story), then the wire and its archive.
  const used = new Set<string>()
  try {
    for (const d of listDesk(400)) {
      const first = d.sources[0]
      if (!first) continue
      used.add(first.url)
      out.push({
        kind: 'News', title: d.title, detail: d.standfirst,
        href: `/news/${newsSlug({ title: first.title, link: first.url })}`,
        meta: `CEII Desk${d.topic ? ` · ${d.topic}` : ''}`, text: `${d.standfirst} ${d.key_points.join(' ')} ${d.countries.join(' ')}`,
      })
    }
  } catch { /* database not ready */ }
  try {
    const live = (await getNews()).data?.items ?? []
    const archive = await readArchive().catch(() => [])
    const seen = new Set<string>()
    for (const it of [...live, ...archive]) {
      if (seen.has(it.link) || used.has(it.link)) continue
      seen.add(it.link)
      out.push({ kind: 'News', title: it.title, detail: it.excerpt ?? `Reported by ${it.source}`, href: `/news/${newsSlug(it)}`, meta: it.source, text: `${it.source} ${it.topics.join(' ')}` })
    }
  } catch { /* data not ready */ }
  return out
}

export async function searchAll(q: string, limit = 60): Promise<Results> {
  const words = queryTerms(q)
  if (!words.length) return { hits: [], total: 0 }
  const scored: { score: number; hit: Hit }[] = []
  for (const e of await corpus()) {
    const score = rank(e.title, e.text, words)
    if (score > 0) scored.push({ score, hit: { kind: e.kind, title: e.title, detail: e.detail, href: e.href, meta: e.meta } })
  }
  scored.sort((a, b) => b.score - a.score || a.hit.title.length - b.hit.title.length || a.hit.title.localeCompare(b.hit.title))
  return { hits: scored.slice(0, limit).map((s) => s.hit), total: scored.length }
}
