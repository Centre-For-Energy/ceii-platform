#!/usr/bin/env node
/**
 * Interaction simulation. Drives the terminal and site chrome the way a phone
 * user would (tapping every tab, searching long country names, opening the
 * menu, help and consent dialogs) and checks for horizontal overflow and
 * script errors after each step. Saves a screenshot per step.
 *
 *   node scripts/simulate.mjs [baseUrl] [outDir]
 */
import puppeteer from 'puppeteer-core'
import { mkdir } from 'node:fs/promises'
const BASE = process.argv[2] ?? 'http://localhost:4400'
const OUT = process.argv[3] ?? './.cache/sim'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
const DEVICES = [
  { name: 'fold', viewport: { width: 280, height: 653, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  { name: 'android', viewport: { width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  { name: 'desktop', viewport: { width: 1440, height: 900, deviceScaleFactor: 1 } },
]
await mkdir(OUT, { recursive: true })
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0

for (const dev of DEVICES) {
  const page = await browser.newPage()
  await page.setViewport(dev.viewport)
  if (dev.viewport.isMobile) await page.setUserAgent(UA)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 200)))
  let n = 0
  const check = async (label) => {
    await pause(350)
    const r = await page.evaluate(() => ({ w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }))
    const bad = r.sw > r.w || errors.length
    if (bad) failures++
    console.log(`${bad ? '✗' : '✓'} ${dev.name.padEnd(8)} ${label.padEnd(46)} ${r.sw > r.w ? `OVERFLOW ${r.sw}>${r.w}` : ''} ${errors.splice(0).join(' ; ')}`)
    await page.screenshot({ path: `${OUT}/${dev.name}-${String(n++).padStart(2, '0')}.png` })
  }
  const tapAll = async (sel, label) => {
    const count = await page.$$eval(sel, (b) => b.length)
    for (let i = 0; i < count; i++) {
      await page.evaluate((s, k) => { const b = document.querySelectorAll(s)[k]; b.scrollIntoView({ block: 'center' }); b.click() }, sel, i)
      await pause(120)
    }
    await check(`${label} (${count} tabs)`)
  }

  // ── Home: consent, menu
  await page.goto(BASE + '/', { waitUntil: 'networkidle2' })
  await check('home load')
  if (await page.$('[data-consent]:not([hidden])')) { await page.click('[data-c-choose]'); await check('consent → choose dialog'); await page.click('[data-c-save]'); await check('consent saved') }
  // Expanding "How to verify this site" must never widen the page.
  await page.evaluate(() => document.querySelector('.verify > summary')?.click())
  await check('verify panel open')
  await page.evaluate(() => document.querySelector('.verify > summary')?.click())
  const menu = await page.$('[data-menu-toggle], .menu-btn, button[aria-controls]')
  if (menu && dev.viewport.isMobile) { await menu.click(); await check('mobile menu open'); await page.keyboard.press('Escape'); await pause(200) }

  // ── Terminal
  await page.goto(BASE + '/terminal', { waitUntil: 'networkidle2' })
  await check('terminal load')
  await tapAll('[data-bench-tabs] button', 'benchmark tabs')
  await tapAll('[data-range]', 'range buttons')
  await tapAll('[data-metric-tabs] button', 'map metric tabs')
  await tapAll('[data-prod-tabs] button', 'producer tabs')
  await tapAll('[data-wire-tabs] button', 'wire tabs')
  for (const q of ['Democratic Republic of the Congo', 'Saint Vincent and the Grenadines', 'United States', 'World', 'Nigeria']) {
    await page.evaluate(() => { const i = document.querySelector('#tp-cmd-in'); i.scrollIntoView(); i.focus(); i.value = '' })
    await page.type('#tp-cmd-in', q, { delay: 5 })
    await pause(250)
    await check(`suggestions "${q.slice(0, 22)}"`)
    await page.keyboard.press('Enter')
    await pause(1200)
    await check(`country pane "${q.slice(0, 22)}"`)
  }
  await page.evaluate(() => document.querySelector('[data-help]').click())
  await check('help dialog')
  await page.keyboard.press('Escape')
  // Tap a map country
  await page.evaluate(() => { const p = document.querySelector('.wmap path[data-iso="BRA"]'); p.scrollIntoView({ block: 'center' }); p.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  await pause(1200)
  await check('map tap Brazil')

  // ── Other interactive pages
  for (const path of ['/countries/nigeria', '/news', '/contact', '/legal/privacy']) {
    await page.goto(BASE + path, { waitUntil: 'networkidle2' }).catch(() => {})
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } })
    await check(`scroll ${path}`)
  }
  await page.close()
}
await browser.close()
console.log(failures ? `\n${failures} step(s) need attention` : '\nAll steps clean')
process.exit(failures ? 1 : 0)
