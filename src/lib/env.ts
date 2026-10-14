/**
 * Server-side configuration. In production the host (cPanel's Node.js app
 * environment variables, or systemd) sets process.env; in development Astro
 * loads .env into import.meta.env. Read both, process.env first.
 */
export function env(key: string): string | undefined {
  const v = process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key]
  return v === '' ? undefined : v
}
