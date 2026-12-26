import type { APIRoute } from 'astro'
import { confirmWatchlist } from '@/lib/watchlist'

/** Confirms a watchlist from the double opt-in link. */
export const GET: APIRoute = async ({ url, redirect }) => {
  const r = await confirmWatchlist(url.searchParams.get('token') ?? '')
  return redirect(`/watchlist?status=${r ? 'confirmed' : 'invalid-link'}`, 303)
}
