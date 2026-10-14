/**
 * Phusion Passenger startup file for Namecheap cPanel "Setup Node.js App".
 *
 * Lives in the application root and never changes between releases. It
 * loads settings from ./.env (optional; cPanel environment variables take
 * precedence), points the data cache at a folder that survives deploys, and
 * starts whichever release ./current links to. Passenger binds the HTTP
 * server to its own socket, so the port setting is irrelevant here.
 */
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const root = __dirname
const envFile = path.join(root, '.env')
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!m || process.env[m[1]] !== undefined) continue
    // Quoted values are taken literally; unquoted ones end at an inline " # comment".
    const q = m[2].match(/^(['"])(.*)\1$/)
    process.env[m[1]] = q ? q[2] : m[2].replace(/(^|\s+)#.*$/, '').trim()
  }
}
process.env.DATA_CACHE_DIR ??= path.join(root, 'var', 'cache')
// Release layout: ./current (scripted deploys) or files directly in the app root (manual upload).
const release = fs.existsSync(path.join(root, 'current', 'dist')) ? path.join(root, 'current') : root
process.env.DATA_SEED_DIR ??= path.join(release, 'seed')
process.env.GEOIP_DB ??= path.join(release, 'data', 'geoip', 'dbip-country-lite.mmdb')
process.env.HOST ??= '127.0.0.1'

// The adapter serves files from public/ with "max-age=0", so browsers re-check every image on every page.
// Static media is cached for a year (PageSpeed's "efficient cache policy"); when a file changes, its URL
// gets a ?v= suffix. Hashed /_astro files already carry "immutable".
const http = require('node:http')
const setHeader = http.ServerResponse.prototype.setHeader
const YEAR = /^\/(images|team|og|fonts|brand|icons?)\/|^\/(favicon[^/]*|apple-touch-icon[^/]*)$/
const DAY = /^\/(site\.webmanifest|\.well-known\/)/
http.ServerResponse.prototype.setHeader = function (name, value) {
  if (typeof name === 'string' && name.toLowerCase() === 'cache-control' && value === 'public, max-age=0' && this.req) {
    const url = (this.req.url || '').split('?')[0]
    if (YEAR.test(url)) value = 'public, max-age=31536000, stale-while-revalidate=604800'
    else if (DAY.test(url)) value = 'public, max-age=86400'
  }
  return setHeader.call(this, name, value)
}

import(pathToFileURL(path.join(release, 'dist', 'server', 'entry.mjs')).href).catch((err) => {
  console.error('[ceii] failed to start release', err)
  process.exit(1)
})
