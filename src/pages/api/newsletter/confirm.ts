import type { APIRoute } from 'astro'
import { confirm } from '@/lib/newsletter'

export const GET: APIRoute = async ({ url, redirect }) => {
  const s = await confirm(url.searchParams.get('token') ?? '')
  return redirect(`/newsletter?status=${s ? 'confirmed' : 'invalid-link'}`, 303)
}
