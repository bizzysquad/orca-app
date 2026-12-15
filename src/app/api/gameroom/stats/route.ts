import { NextRequest, NextResponse } from 'next/server'
import { GAMES } from '@/lib/gameroom/registry'
import { checkWrite, db, json, readBody } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Anonymous counters: +1 play when a game starts, +1 finish when it ends.
// Nothing about the guest is stored, only the daily total per game.

const PLAYABLE = new Set(GAMES.filter(g => g.status === 'ready').map(g => g.id))
const KNOWN = new Set(GAMES.map(g => g.id))

/** Most played games over the last 30 days, for the home page. Counts only. */
export async function GET() {
  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const { data, error } = await db().from('gr_stats').select('game_id, plays').gte('day', since).limit(5000)
    if (error) throw error
    const totals = new Map<string, number>()
    for (const r of data || []) if (KNOWN.has(r.game_id)) totals.set(r.game_id, (totals.get(r.game_id) || 0) + (r.plays || 0))
    const popular = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]).map(([id]) => id)
    return NextResponse.json({ popular }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } })
  } catch {
    return json({ popular: [] })
  }
}

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const game = String(body?.game || '')
  const field = body?.field === 'finishes' ? 'finishes' : body?.field === 'plays' ? 'plays' : null
  if (!PLAYABLE.has(game) || !field) return json({ error: 'Invalid request' }, 400)
  // Counting is best effort; a failure never reaches the player.
  try {
    const { error } = await db().rpc('gr_bump_stat', { p_event_key: '', p_game_id: game, p_field: field })
    if (error && !/does not exist|Could not find/i.test(error.message)) console.error('[gameroom stats]', error.message)
  } catch (err) {
    console.error('[gameroom stats]', err)
  }
  return json({ ok: true })
}
