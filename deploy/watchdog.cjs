#!/usr/bin/env node
/**
 * CEII website watchdog. Runs on the server from cron once a minute and checks
 * the public site every 15 seconds within that minute (cron cannot go finer).
 *
 *   * * * * *  ~/nodevenv/Production/24/bin/node ~/Production/watchdog.cjs
 *
 * Checks, all over the public HTTPS URL so DNS, Apache, SSL and Passenger are
 * exercised exactly as a visitor would:
 *   every tick   /api/health answers ok within 8 s, plus one rotating key page
 *   every 5 min  live data sources are current (/api/status)
 *   every hour   the SSL certificate has more than 14 days left
 *
 * Alerts go by SMTP (settings from ~/Production/.env) to ALERT_TO, or CONTACT_TO.
 * The site is reported down after two failed checks in a row (30 s), with a
 * reminder every 30 minutes and a recovery notice including the outage length.
 * It deliberately does not depend on the app: it must work when the app is broken.
 *
 * Note: a watchdog on the same server cannot report a total server outage.
 * Pair it with an external monitor (e.g. UptimeRobot) pointed at /api/health.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const tls = require('node:tls')

const ROOT = __dirname
const VAR = path.join(ROOT, 'var')
const STATE = path.join(VAR, 'watchdog.json')
const LOG = path.join(VAR, 'watchdog.log')
const LOCK = path.join(VAR, 'watchdog.lock')

const env = Object.fromEntries(
  (fs.existsSync(path.join(ROOT, '.env')) ? fs.readFileSync(path.join(ROOT, '.env'), 'utf8') : '')
    .split('\n').map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean)
    .map((m) => { const q = m[2].trim().match(/^(['"])(.*)\1$/); return [m[1], q ? q[2] : m[2].replace(/(^|\s+)#.*$/, '').trim()] }),
)
const cfg = (k, d) => process.env[k] ?? env[k] ?? d
const SITE = cfg('SITE_URL', 'https://centreforenergy.org').replace(/\/$/, '')
const HOST = new URL(SITE).hostname
const ALERT_TO = cfg('ALERT_TO', cfg('CONTACT_TO', ''))
const PAGES = ['/', '/terminal', '/news', '/countries/nigeria', '/data', '/about', '/insights']
const TICK_MS = 15_000
const TICKS = Number(process.argv[2] ?? 4)

const now = () => Date.now()
const fmtDur = (ms) => {
  const m = Math.round(ms / 60000)
  return m < 1 ? `${Math.round(ms / 1000)} seconds` : m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`
}
function log(line) {
  try {
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1_000_000) fs.renameSync(LOG, LOG + '.1')
    fs.appendFileSync(LOG, `${new Date().toISOString()} ${line}\n`)
  } catch {}
}
const loadState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return { tick: 0, fails: 0, down: null, lastAlert: 0, issues: {} } } }
const saveState = (s) => { try { fs.writeFileSync(STATE, JSON.stringify(s, null, 2)) } catch {} }

async function probe(p, { json = false, expect } = {}) {
  const t0 = now()
  try {
    const r = await fetch(SITE + p + (p.includes('?') ? '&' : '?') + 'wd=' + t0, {
      signal: AbortSignal.timeout(8000), redirect: 'manual', headers: { 'User-Agent': 'CEII-Watchdog/1.0', 'Cache-Control': 'no-cache' },
    })
    const ms = now() - t0
    if (r.status !== 200) return { ok: false, ms, why: `${p} answered HTTP ${r.status}` }
    const body = json ? await r.json() : await r.text()
    if (expect && !expect(body)) return { ok: false, ms, why: `${p} returned an unexpected page` }
    return { ok: true, ms, body }
  } catch (e) {
    return { ok: false, ms: now() - t0, why: `${p} ${e.name === 'TimeoutError' ? 'did not answer within 8 s' : 'failed: ' + (e.cause?.code ?? e.cause?.errors?.[0]?.code ?? e.cause?.message ?? e.message)}` }
  }
}

function certDaysLeft() {
  return new Promise((resolve) => {
    const s = tls.connect({ host: HOST, port: 443, servername: HOST, timeout: 8000 }, () => {
      const c = s.getPeerCertificate(); const ok = s.authorized; s.end()
      resolve({ ok, days: c?.valid_to ? Math.floor((new Date(c.valid_to) - now()) / 86400000) : -1, err: s.authorizationError })
    })
    s.on('error', (e) => resolve({ ok: false, days: -1, err: e.message }))
    s.on('timeout', () => { s.destroy(); resolve({ ok: false, days: -1, err: 'timeout' }) })
  })
}

/** Minimal SMTPS client (implicit TLS, AUTH LOGIN), so alerts never depend on the app. */
function sendMail(subject, text) {
  const host = cfg('SMTP_HOST'), user = cfg('SMTP_USER'), pass = cfg('SMTP_PASS'), port = Number(cfg('SMTP_PORT', 465))
  const from = cfg('MAIL_FROM_SYSTEM', 'no-reply@centreforenergy.org') // alerts come from no-reply@, sent through the SMTP login
  if (!host || !user || !pass || !ALERT_TO) { log(`ALERT (mail not configured): ${subject}`); return Promise.resolve(false) }
  const to = ALERT_TO.split(',').map((s) => s.trim()).filter(Boolean)
  const b64 = (s) => Buffer.from(s).toString('base64')
  const msg = [
    `From: CEII Watchdog <${from}>`, `To: ${to.join(', ')}`, `Subject: ${subject}`,
    `Date: ${new Date().toUTCString()}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '',
    b64(text).replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n')
  const steps = [`EHLO ${HOST}`, 'AUTH LOGIN', b64(user), b64(pass), `MAIL FROM:<${from}>`, ...to.map((r) => `RCPT TO:<${r}>`), 'DATA', msg + '\r\n.', 'QUIT']
  return new Promise((resolve) => {
    const s = tls.connect({ host, port, servername: host, timeout: 20000 })
    let buf = '', i = -1
    const done = (ok, why) => { s.destroy(); if (!ok) log(`mail failed: ${why}`); resolve(ok) }
    s.on('data', (d) => {
      buf += d.toString()
      if (!/(^|\r\n)\d{3} [^\r\n]*\r\n$/.test(buf)) return
      const code = Number(buf.match(/(\d{3}) [^\r\n]*\r\n$/)[1]); buf = ''
      if (code >= 400) return done(false, `${code} at step ${i}`)
      if (++i >= steps.length) return done(true)
      s.write(steps[i] + '\r\n')
      if (i === steps.length - 1) setTimeout(() => done(true), 500)
    })
    s.on('error', (e) => done(false, e.message))
    s.on('timeout', () => done(false, 'timeout'))
  })
}

async function alert(subject, lines) {
  log(`ALERT ${subject}`)
  await sendMail(`[CEII] ${subject}`, [...lines, '', `Checked from the server at ${new Date().toUTCString()}.`, `Live site: ${SITE}`, `Recent log: ~/Production/var/watchdog.log`].join('\n'))
}

/** Raise a non-outage issue at most once per 6 hours, and note when it clears. */
async function issue(state, key, problem, detail) {
  const cur = state.issues[key]
  if (problem) {
    if (!cur || now() - cur.alerted > 6 * 3600_000) { await alert(problem, [detail]); state.issues[key] = { since: cur?.since ?? now(), alerted: now(), problem } }
  } else if (cur) {
    await alert(`Resolved: ${cur.problem}`, [`This cleared after ${fmtDur(now() - cur.since)}.`]); delete state.issues[key]
  }
}

async function tick(state) {
  state.tick = (state.tick + 1) % 1_000_000
  const page = PAGES[state.tick % PAGES.length]
  const [health, pg] = await Promise.all([
    probe('/api/health', { json: true, expect: (b) => b && b.ok === true }),
    probe(page, { expect: (b) => b.includes('</html>') && /Centre for Energy|CEII/.test(b) }),
  ])
  const failures = [health, pg].filter((r) => !r.ok).map((r) => r.why)
  state.last = { at: new Date().toISOString(), ok: failures.length === 0, healthMs: health.ms, page, pageMs: pg.ms, failures }
  log(`${failures.length ? 'FAIL' : 'ok  '} health ${health.ms}ms ${page} ${pg.ms}ms${failures.length ? ' :: ' + failures.join('; ') : ''}`)

  if (failures.length) {
    state.fails++
    if (state.fails === 2 && !state.down) {
      state.down = now(); state.lastAlert = now()
      await alert('Website problem detected', ['The CEII website failed two checks in a row:', '', ...failures.map((f) => `  • ${f}`)])
    } else if (state.down && now() - state.lastAlert > 30 * 60_000) {
      state.lastAlert = now()
      await alert(`Website still failing (${fmtDur(now() - state.down)})`, failures.map((f) => `  • ${f}`))
    }
  } else {
    if (state.down) await alert('Website recovered', [`The site is answering normally again after ${fmtDur(now() - state.down)}.`])
    state.fails = 0; state.down = null
  }

  // Slow responses that are not failures yet.
  await issue(state, 'slow', health.ok && health.ms > 5000 ? 'Website responding slowly' : null, `The health check took ${health.ms} ms.`)

  if (state.tick % 20 === 0) {
    const st = await probe('/api/status', { json: true })
    if (st.ok) {
      const bad = st.body.sources.filter((s) => s.status === 'unavailable' || (s.status === 'stale' && s.fetchedAt && now() - Date.parse(s.fetchedAt) > 6 * 3600_000))
      await issue(state, 'data', bad.length ? `${bad.length} data source${bad.length > 1 ? 's' : ''} not updating` : null,
        bad.map((s) => `  • ${s.name}: ${s.status}${s.fetchedAt ? `, last updated ${s.fetchedAt}` : ''}${s.error ? ` (${s.error})` : ''}`).join('\n'))
    }
  }
  if (state.tick % 240 === 0) {
    const c = await certDaysLeft()
    state.cert = c
    await issue(state, 'cert', !c.ok ? 'SSL certificate is not trusted' : c.days < 14 ? `SSL certificate expires in ${c.days} days` : null,
      !c.ok ? `Browsers will warn visitors: ${c.err}` : 'Automatic renewal should have run by now. Check ~/.acme.sh and the acme.sh cron entry.')
  }
}

async function main() {
  fs.mkdirSync(VAR, { recursive: true })
  try {
    const st = fs.existsSync(LOCK) && fs.statSync(LOCK)
    if (st && now() - st.mtimeMs < 90_000) return // a previous run is still going
    fs.writeFileSync(LOCK, String(process.pid))
  } catch {}
  try {
    const start = now()
    for (let i = 0; i < TICKS; i++) {
      const state = loadState()
      await tick(state)
      saveState(state)
      const wait = start + (i + 1) * TICK_MS - now()
      if (i < TICKS - 1 && wait > 0) await new Promise((r) => setTimeout(r, wait))
    }
  } finally {
    try { fs.unlinkSync(LOCK) } catch {}
  }
}

if (process.argv[2] === 'test-mail') {
  sendMail('[CEII] Watchdog test alert', `This is a test from the CEII website watchdog.\nAlerts for ${SITE} will arrive at this address.`).then((ok) => { console.log(ok ? 'sent' : 'failed, see var/watchdog.log'); process.exit(ok ? 0 : 1) })
} else {
  main().catch((e) => { log(`watchdog crashed: ${e.stack}`); process.exit(1) })
}
