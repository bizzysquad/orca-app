import { NextRequest } from 'next/server'
import { db, isMissingTable, json } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Daily Vercel cron (see vercel.json). Vercel sends "Authorization: Bearer
// $CRON_SECRET" when CRON_SECRET is set, so require it then. Without it the
// call only deletes data that has already expired, so it is harmless.
//
// Deletes expired rooms, scores and reports and song request checkouts that
// were never paid (after a day), and clears the IP hashes kept for spam
// control on reviews, suggestions and requests once they are 30 days old.

const IP_HASH_DAYS = 30

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401)
  const now = new Date().toISOString()
  const oldHash = new Date(Date.now() - IP_HASH_DAYS * 86400000).toISOString()
  const supabase = db()
  const report: Record<string, string> = {}
  const steps: [string, () => PromiseLike<{ error: any }>][] = [
    ['rooms', () => supabase.from('gr_rooms').delete().lt('expires_at', now)],
    ['scores', () => supabase.from('gr_scores').delete().lt('expires_at', now)],
    ['reports', () => supabase.from('gr_reports').delete().lt('expires_at', now)],
    ['review ip hashes', () => supabase.from('dj_reviews').update({ ip_hash: null }).lt('created_at', oldHash).not('ip_hash', 'is', null)],
    ['suggestion ip hashes', () => supabase.from('gr_suggestions').update({ ip_hash: null }).lt('created_at', oldHash).not('ip_hash', 'is', null)],
    ['abandoned checkouts', () => supabase.from('gr_song_requests').delete().eq('status', 'unpaid').lt('created_at', new Date(Date.now() - 86400000).toISOString())],
    ['request ip hashes', () => supabase.from('gr_song_requests').update({ ip_hash: null }).lt('created_at', oldHash).not('ip_hash', 'is', null)],
  ]
  for (const [name, run] of steps) {
    const { error } = await run()
    report[name] = error ? (isMissingTable(error) ? 'not set up' : 'failed') : 'ok'
    if (error && !isMissingTable(error)) console.error('[gameroom cleanup]', name, error.message)
  }
  return json({ ok: true, report })
}
