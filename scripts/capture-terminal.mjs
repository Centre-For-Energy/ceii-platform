#!/usr/bin/env node
/**
 * Captures the live CEII Energy Terminal for the homepage and writes
 * responsive AVIF/WebP/JPEG versions plus the capture date.
 *
 *   node scripts/capture-terminal.mjs [url]
 *
 * Output: public/images/terminal/terminal-{800,1200,1600,2400}.{avif,webp,jpg}
 *         public/images/terminal/terminal-phone-{430,860,1290}.{avif,webp,jpg} (phone layout)
 *         src/data/terminal-capture.json  ({ capturedAt, url, width, height })
 * Re-run after changing the terminal, then deploy.
 */
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'

const URL_ = process.argv[2] ?? 'https://centreforenergy.org/terminal'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT = 'public/images/terminal'
const VIEW = { width: 1600, height: 1100 }

// What a capture must never contain: the visitor welcome, the back-to-top control, the privacy banner,
// or a chart caught halfway through its draw-in animation.
const CLEAN_CSS = '.geo, .to-top, .consent, .nav-progress { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; }'
async function prepare(page) {
  await page.evaluateOnNewDocument(() => { try { sessionStorage.setItem('ceii-geo-shown', '1') } catch {} })
}
async function settle(page) {
  await page.addStyleTag({ content: CLEAN_CSS })
  await new Promise((r) => setTimeout(r, 600))
  const overlays = await page.evaluate(() => [...document.querySelectorAll('.geo, .to-top, .consent')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0).length)
  if (overlays) throw new Error(`${overlays} overlay(s) still visible; refusing to save a capture with them`)
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] })
const page = await browser.newPage()
await prepare(page)
await page.setViewport({ ...VIEW, deviceScaleFactor: 2 })
// A visitor who has made a privacy choice: no banner over the capture.
await page.setCookie({ name: 'ceii_consent', value: 'v1.0.0.2026-10-13', domain: new URL(URL_).hostname, path: '/' })
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
await page.goto(URL_, { waitUntil: 'networkidle2', timeout: 90_000 })
// Let the boot sequence, the country pane and chart draw finish.
await page.waitForFunction(() => document.querySelectorAll('[data-watch] tr').length > 5 && !document.querySelector('[data-country] .dim:only-child'), { timeout: 30_000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 2500))
await settle(page)
const clip = await page.evaluate(() => {
  const tp = document.querySelector('.tp').getBoundingClientRect()
  const row = document.querySelector('.p-watch').getBoundingClientRect()
  scrollTo(0, 0)
  return { x: tp.left, y: tp.top + scrollY, width: tp.width, height: row.bottom - tp.top }
})
const png = await page.screenshot({ clip, type: 'png' })

// The phone layout, for small screens: header, brief and the benchmark chart.
const phone = await browser.newPage()
await prepare(phone)
await phone.setViewport({ width: 430, height: 932, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
await phone.setCookie({ name: 'ceii_consent', value: 'v1.0.0.2026-10-13', domain: new URL(URL_).hostname, path: '/' })
await phone.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
await phone.goto(URL_, { waitUntil: 'networkidle2', timeout: 90_000 })
await new Promise((r) => setTimeout(r, 3000))
await settle(phone)
const pclip = await phone.evaluate(() => {
  const tp = document.querySelector('.tp').getBoundingClientRect()
  const bench = document.querySelector('.p-bench').getBoundingClientRect()
  return { x: tp.left, y: tp.top + scrollY, width: tp.width, height: bench.bottom - tp.top }
})
const phonePng = await phone.screenshot({ clip: pclip, type: 'png' })
await browser.close()

await mkdir(OUT, { recursive: true })
const meta = await sharp(png).metadata()
for (const w of [800, 1200, 1600, 2400]) {
  const img = sharp(png).resize({ width: w })
  await img.clone().avif({ quality: 55 }).toFile(`${OUT}/terminal-${w}.avif`)
  await img.clone().webp({ quality: 80 }).toFile(`${OUT}/terminal-${w}.webp`)
  await img.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/terminal-${w}.jpg`)
}
const pmeta = await sharp(phonePng).metadata()
for (const w of [430, 860, 1290]) {
  const img = sharp(phonePng).resize({ width: w })
  await img.clone().avif({ quality: 55 }).toFile(`${OUT}/terminal-phone-${w}.avif`)
  await img.clone().webp({ quality: 80 }).toFile(`${OUT}/terminal-phone-${w}.webp`)
  await img.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(`${OUT}/terminal-phone-${w}.jpg`)
}
const capture = { capturedAt: new Date().toISOString(), url: URL_, width: meta.width, height: meta.height, phone: { width: pmeta.width, height: pmeta.height } }
await writeFile('src/data/terminal-capture.json', JSON.stringify(capture, null, 2) + '\n')
console.log('captured', capture)
