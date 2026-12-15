import { NextRequest } from 'next/server'
import { GAMES } from '@/lib/gameroom/registry'
import { checkWrite, db, json, readBody } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Anonymous counters: +1 play when a game starts, +1 finish when it ends.
// Nothing about the guest is stored, only the daily total per game.

const PLAYABLE = new Set(GAMES.filter(g => g.status === 'ready').map(g => g.id))

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const game = String(body?.game || '')
  const field = body?.field === 'finishes' ? 'finishes' : body?.field === 'plays' ? 'plays' : null
  if (!PLAYABLE.has(game) || !field) return json({ error: 'Invalid request' }, 400)
  // Counting is best effort; a failure never reaches the player.
  const { error } = await db().rpc('gr_bump_stat', { p_event_key: '', p_game_id: game, p_field: field })
  if (error && !/does not exist|Could not find/i.test(error.message)) console.error('[gameroom stats]', error.message)
  return json({ ok: true })
}
