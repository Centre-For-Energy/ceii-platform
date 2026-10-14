/**
 * IndexNow: tells Bing, Yandex, Seznam, Naver and other participating search
 * engines which URLs changed, so they recrawl them at once. (Google does not
 * take part; it reads the sitemaps submitted in Search Console.) The key is
 * public by design and is served from /<key>.txt.
 */
import { SITE } from './seo'

export const INDEXNOW_KEY = '8f41c11d9c56de45f81ab1c855c286c2'

export async function submitIndexNow(paths: string[]) {
  const urlList = [...new Set(paths)].map((p) => new URL(p, SITE).href).slice(0, 10_000)
  if (!urlList.length || import.meta.env.DEV) return { submitted: 0, status: 0 }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(20_000),
  })
  return { submitted: urlList.length, status: res.status }
}
