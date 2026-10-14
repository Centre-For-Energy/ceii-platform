import type { APIRoute } from 'astro'
import { sameOrigin } from '@/lib/cms/auth'
import { buildBrief } from '@/lib/brief'
import { sendMail, smtpConfigured } from '@/lib/mail'

/** Sends this week's brief to the signed-in admin only, marked as a test. */
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  if (!locals.user || !sameOrigin(request)) return new Response('Unauthorised', { status: 401 })
  if (!smtpConfigured()) return redirect('/admin/subscribers?test=nosmtp', 303)
  const b = await buildBrief()
  try {
    await sendMail({ sender: 'newsletter', to: locals.user.email, subject: `[Test] ${b.subject}`, html: b.html('#test-issue'), text: b.text('#test-issue') })
    return redirect(`/admin/subscribers?test=${encodeURIComponent(locals.user.email)}`, 303)
  } catch {
    return redirect('/admin/subscribers?test=failed', 303)
  }
}
