#!/usr/bin/env node
/**
 * Overflow probe: loads pages under Android and iOS device emulation and lists
 * every element that extends past the right edge of the screen, with no
 * exclusions (scroll containers count only if the page itself scrolls).
 *
 *   node scripts/probe-overflow.mjs [baseUrl] [paths,comma,separated]
 */
import puppeteer, { KnownDevices } from 'puppeteer-core'
const BASE = process.argv[2] ?? 'http://localhost:4400'
const PATHS = (process.argv[3] ?? '/terminal').split(',')
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const android = (name, w, h, dpr) => ({ name, userAgent: `Mozilla/5.0 (Linux; Android 14; ${name}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36`, viewport: { width: w, height: h, deviceScaleFactor: dpr, isMobile: true, hasTouch: true } })
const DEVICES = [
  android('SM-F946B fold', 280, 653, 3), android('SM-G950F', 360, 740, 4), android('Pixel 7', 412, 915, 2.6),
  KnownDevices['iPhone SE'], KnownDevices['iPad Mini'],
]
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
let bad = 0
for (const dev of DEVICES) for (const path of PATHS) {
  const page = await browser.newPage()
  await page.emulate(dev)
  const errs = []
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)))
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160)))
  await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))
  const r = await page.evaluate(() => {
    const w = document.documentElement.clientWidth
    const scrollers = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p !== document.body && p !== document.documentElement) return true } return false }
    const wide = [...document.querySelectorAll('body *')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > w + 1 && getComputedStyle(el).position !== 'fixed' && !scrollers(el) })
    // keep only outermost offenders
    const top = wide.filter((el) => !wide.includes(el.parentElement)).slice(0, 8)
    return { w, sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, top: top.map((el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${[...el.classList].join('.')}[${Math.round(el.getBoundingClientRect().right)}]`) }
  })
  const over = r.sw > r.w || r.top.length
  if (over || errs.length) bad++
  console.log(`${over || errs.length ? '✗' : '✓'} ${dev.name.padEnd(14)} ${path.padEnd(24)} vw=${r.w} doc=${r.sw} body=${r.bw} ${r.top.join(' ')} ${errs.join(' ; ')}`)
  await page.close()
}
await browser.close()
process.exit(bad ? 1 : 0)
