// @ts-check
import { defineConfig } from 'astro/config'
import node from '@astrojs/node'

const SITE = process.env.PUBLIC_SITE_URL ?? 'https://centreforenergy.org'

export default defineConfig({
  site: SITE,
  // Pages are server-rendered on demand so intelligence panels always read
  // from the live data cache; institutional pages opt into prerendering.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Origin checking is off: behind Passenger the app cannot see its public origin,
  // and no endpoint relies on cookies (forms use honeypots and rate limits;
  // operator endpoints use bearer tokens).
  security: { checkOrigin: false },
  compressHTML: true,
  build: { inlineStylesheets: 'always' },
  server: { port: Number(process.env.PORT ?? 4321), host: true },
  vite: {
    // Bundle every dependency into the server build. The release is then a
    // self-contained folder: shared hosting never runs `npm install`.
    // Production only: the dev server loads CommonJS packages natively.
    ssr: { noExternal: process.argv.includes('build') ? true : [] },
  },
})
