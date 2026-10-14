import type { APIRoute } from 'astro'
import { unsubscribe } from '@/lib/newsletter'

/** One-click unsubscribe (GET from the email link, POST from mail clients per RFC 8058). */
const handle: APIRoute = async ({ url, redirect }) => {
  const ok = await unsubscribe(url.searchParams.get('token') ?? '')
  return redirect(`/newsletter?status=${ok ? 'unsubscribed' : 'invalid-link'}`, 303)
}
export const GET = handle
export const POST = handle
