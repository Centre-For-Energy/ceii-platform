import type { APIRoute } from 'astro'
import { logout, sameOrigin } from '@/lib/cms/auth'
export const POST: APIRoute = ({ request, cookies, redirect }) => {
  if (sameOrigin(request)) logout(cookies)
  return redirect('/admin/login', 303)
}
