/**
 * Staff mailboxes on the domain, read from the mail server's own folders
 * (cPanel keeps one per mailbox under ~/mail/<domain>/). A mailbox counts as
 * activated once its owner has signed in: the mail server (Dovecot) writes
 * its folder-list files on the first IMAP or webmail login, never on delivery.
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { env } from './env'
import { ORG } from './site'
import { getDb, now } from './cms/db'

/** Mailboxes that are not people. dg@ stays out while the post is vacant (October 2026). */
const NOT_STAFF = new Set(['info', 'newsletter', 'no-reply', 'noreply', 'dg'])

/**
 * Names and titles where known; everyone else is greeted by their mailbox name.
 * `founder` changes the welcome from "Welcome to the Centre" to "Your mailbox is ready";
 * role mailboxes (shared by a team, not one person) use it too.
 */
const PEOPLE: Record<string, { name: string; first: string; title: string; founder?: boolean }> = {
  chairman: { name: 'Grema Sulaiman', first: 'Chairman', title: 'Chairman', founder: true },
  socials: { name: 'CEII Social Media', first: 'Social media team', title: 'Social media', founder: true },
}

export interface StaffMember { mailbox: string; email: string; first: string; name: string | null; title: string | null; founder: boolean; activated: boolean; activatedAt: string | null }

const root = () => env('MAIL_ROOT') ?? path.join(homedir(), 'mail', ORG.domain)
const LOGIN_MARKERS = ['dovecot-acl-list', 'dovecot.list.index']

export function staff(): StaffMember[] {
  let names: string[] = []
  try { names = readdirSync(root(), { withFileTypes: true }).filter((d) => d.isDirectory() && /^[a-z0-9][a-z0-9._-]*$/.test(d.name)).map((d) => d.name) } catch { return [] }
  return names.filter((n) => !NOT_STAFF.has(n)).sort().map((mailbox) => {
    const marker = LOGIN_MARKERS.map((f) => path.join(root(), mailbox, f)).find((f) => existsSync(f))
    const p = PEOPLE[mailbox]
    return {
      mailbox, email: `${mailbox}@${ORG.domain}`,
      first: p?.first ?? mailbox.charAt(0).toUpperCase() + mailbox.slice(1),
      name: p?.name ?? null, title: p?.title ?? null, founder: Boolean(p?.founder),
      activated: Boolean(marker), activatedAt: marker ? statSync(marker).mtime.toISOString() : null,
    }
  })
}

function table() {
  const db = getDb()
  db.exec('CREATE TABLE IF NOT EXISTS staff_mail (mailbox TEXT PRIMARY KEY, welcomed_at TEXT, brief_issue INTEGER)')
  return db
}
export const welcomedAt = (mailbox: string) => (table().prepare('SELECT welcomed_at FROM staff_mail WHERE mailbox = ?').get(mailbox) as { welcomed_at: string | null } | undefined)?.welcomed_at ?? null
export const markWelcomed = (mailbox: string) => table().prepare('INSERT INTO staff_mail (mailbox, welcomed_at) VALUES (?, ?) ON CONFLICT(mailbox) DO UPDATE SET welcomed_at = excluded.welcomed_at').run(mailbox, now())
export const briefIssueSent = (mailbox: string) => (table().prepare('SELECT brief_issue FROM staff_mail WHERE mailbox = ?').get(mailbox) as { brief_issue: number | null } | undefined)?.brief_issue ?? null
export const markBriefSent = (mailbox: string, issue: number) => table().prepare('INSERT INTO staff_mail (mailbox, brief_issue) VALUES (?, ?) ON CONFLICT(mailbox) DO UPDATE SET brief_issue = excluded.brief_issue').run(mailbox, issue)
