import nodemailer from 'nodemailer'
import { env } from './env'

export const smtpConfigured = () => Boolean(env('SMTP_HOST') && env('SMTP_USER') && env('SMTP_PASS'))

let transport: ReturnType<typeof nodemailer.createTransport> | null = null
function getTransport() {
  if (transport) return transport
  const port = Number(env('SMTP_PORT') ?? 465)
  transport = nodemailer.createTransport({
    host: env('SMTP_HOST'),
    port,
    secure: port === 465,
    auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') },
    pool: true,
    maxConnections: 2,
    maxMessages: 50,
  })
  return transport
}

/**
 * Sender addresses. Automatic messages (form notifications, confirmations,
 * alerts) come from no-reply@; the weekly Energy Brief from newsletter@.
 * Both are sent through the authenticated SMTP account and signed with the
 * domain's DKIM key.
 */
const SENDERS = {
  system: () => env('MAIL_FROM_SYSTEM') ?? 'no-reply@centreforenergy.org',
  newsletter: () => env('MAIL_FROM_NEWSLETTER') ?? env('SMTP_USER') ?? 'newsletter@centreforenergy.org',
}

export async function sendMail(msg: { to: string; subject: string; html: string; text: string; headers?: Record<string, string>; replyTo?: string; sender?: keyof typeof SENDERS }) {
  if (!smtpConfigured()) throw new Error('SMTP is not configured')
  const { sender = 'system', ...rest } = msg
  await getTransport().sendMail({ from: `"Centre for Energy Investment and Innovation" <${SENDERS[sender]()}>`, ...rest })
}
