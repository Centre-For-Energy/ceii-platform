import { extractArticle } from '../src/lib/desk/extract.ts'
for (const u of process.argv.slice(2)) {
  const t = await extractArticle(u).catch((e) => 'ERR ' + e.message)
  console.log(u.slice(0, 60), '=>', t ? t.length + ' chars: ' + t.slice(0, 200).replace(/\n/g, ' ') : null)
}
