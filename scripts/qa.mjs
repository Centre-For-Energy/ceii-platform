#!/usr/bin/env node
/**
 * Visual and responsive QA. Drives the local Chrome through every key page
 * at phone, tablet and desktop sizes (true device emulation: viewport,
 * pixel ratio, touch, mobile UA), scrolls to trigger lazy content and
 * animations, then reports horizontal overflow, console errors and failed
 * requests, and saves full-page screenshots.
 *
 *   node scripts/qa.mjs [baseUrl] [outDir]
 */
import puppeteer, { KnownDevices } from 'puppeteer-core'
import { mkdir } from 'node:fs/promises'

const BASE = process.argv[2] ?? 'http://localhost:4400'
const OUT = process.argv[3] ?? './.cache/qa'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PAGES = (process.env.QA_PAGES ?? '/,/terminal,/news,/transition,/transition/energy-transition-plan,/about,/about/team,/intelligence,/intelligence/power,/data,/data/indicators/electricity-access,/contact,/programmes').split(',')
const DEVICES = {
  phone: KnownDevices['iPhone 13'],
  small: KnownDevices['iPhone SE'],
  tablet: KnownDevices['iPad Mini'],
  desktop: { viewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, userAgent: '' },
}
const only = process.env.QA_DEVICES?.split(',')

await mkdir(OUT, { recursive: true })
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] })
let problems = 0
for (const [name, dev] of Object.entries(DEVICES)) {
  if (only && !only.includes(name)) continue
  for (const path of PAGES) {
    const page = await browser.newPage()
    if (dev.userAgent) await page.emulate(dev)
    else await page.setViewport(dev.viewport)
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('requestfailed', (r) => errors.push(`failed: ${r.url()}`))
    const t0 = Date.now()
    await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60_000 })
    const ttl = Date.now() - t0
    // Scroll through the page to trigger reveals and lazy images.
    await page.evaluate(async () => {
      const step = innerHeight * 0.8
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)) }
      scrollTo(0, 0)
      await new Promise((r) => setTimeout(r, 400))
    })
    const overflow = await page.evaluate(() => {
      const w = document.documentElement.clientWidth
      const wide = [...document.querySelectorAll('body *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.right > w + 1 && getComputedStyle(el).position !== 'fixed' && r.width > 0 })
        .filter((el) => !el.closest('.rail-wrap, .viewport, .table-wrap, .t-tabs, .t-grid, [data-overflow-ok]'))
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} → ${Math.round(el.getBoundingClientRect().right)}px`)
      return { scroll: document.documentElement.scrollWidth, client: w, wide }
    })
    const file = `${OUT}/${name}${path === '/' ? '_home' : path.replace(/\//g, '_')}.png`
    if (dev.userAgent) {
      // Full-page capture is unreliable under mobile emulation: take screen-by-screen shots instead.
      const h = await page.evaluate(() => document.documentElement.scrollHeight)
      const vh = dev.viewport.height
      for (let i = 0, y = 0; y < h && i < 14; i++, y += vh) {
        await page.evaluate((top) => scrollTo(0, top), y)
        await new Promise((r) => setTimeout(r, 450))
        await page.screenshot({ path: file.replace('.png', `.${String(i).padStart(2, '0')}.png`) })
      }
    } else {
      await page.screenshot({ path: file, fullPage: true })
    }
    const bad = overflow.scroll > overflow.client || errors.length
    if (bad) problems++
    console.log(`${bad ? '✗' : '✓'} ${name.padEnd(7)} ${path.padEnd(42)} ${String(ttl).padStart(5)}ms  ${overflow.scroll > overflow.client ? `OVERFLOW ${overflow.scroll}>${overflow.client} ${overflow.wide.join(' | ')}` : ''} ${errors.slice(0, 3).join(' ; ')}`)
    await page.close()
  }
}
await browser.close()
console.log(problems ? `\n${problems} page/device combinations need attention` : '\nAll pages clean')
process.exit(problems ? 1 : 0)
