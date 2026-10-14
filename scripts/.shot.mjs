import puppeteer from 'puppeteer-core'
const [url, out, w = '1280', h = '900', full = '1'] = process.argv.slice(2)
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 })
await p.goto(url, { waitUntil: 'networkidle0', timeout: 90000 })
await p.evaluate(async () => { document.querySelectorAll('[data-reveal],[data-stagger]').forEach((e) => e.classList.add('in', 'is-in', 'revealed')); for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } scrollTo(0, 0) })
await new Promise((r) => setTimeout(r, 800))
await p.screenshot({ path: out, fullPage: full === '1' })
await b.close()
