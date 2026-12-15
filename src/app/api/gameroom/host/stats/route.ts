import { NextRequest } from 'next/server'
import { requireHost } from '@/lib/gameroom/hostAuth'
import { db, json, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Host only: anonymous play counts for the last N days (default 30).

export async function GET(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get('days')) || 30))
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
  try {
    const { data, error } = await db().from('gr_stats').select('day, event_key, game_id, plays, finishes').gte('day', since).order('day', { ascending: false }).limit(5000)
    if (error) throw error
    return json({ days, rows: data || [] })
  } catch (err) {
    return serverError('gameroom host stats', err)
  }
}
