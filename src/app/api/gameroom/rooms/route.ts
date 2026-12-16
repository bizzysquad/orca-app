import { NextRequest } from 'next/server'
import { createRoom, newCode, openListing, ROOM_TTL_MS, RoomError, roomGame } from '@/lib/gameroom/rooms/core'
import { keyOf, newToken, ping, roomStore } from '@/lib/gameroom/rooms/store'
import { gameById } from '@/lib/gameroom/registry'
import { checkWrite, ipHash, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Online rooms. POST opens a table (the caller becomes the host and gets a
// seat token back). GET lists open tables strangers can join.

const CREATE_LIMIT = 15
/** Open tables drop off the list when nothing has happened for this long. */
const FRESH_MS = 20 * 60 * 1000
const CREATE_WINDOW_MS = 60 * 60 * 1000

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)
  const game = String(body.game || '')
  if (!roomGame(game) || !gameById(game)?.modes.includes('online')) return json({ error: 'That game cannot be played online' }, 404)

  try {
    const store = roomStore()
    const ip = ipHash(req)
    const now = Date.now()
    if ((await store.createdSince(ip, now - CREATE_WINDOW_MS)) >= CREATE_LIMIT) {
      return json({ error: 'You opened a lot of tables. Try again in a bit.' }, 429)
    }
    const token = newToken()
    for (let tries = 0; tries < 6; tries++) {
      const room = createRoom({ code: newCode(Math.random), game, name: body.name, key: keyOf(token), settings: body.settings, open: body.open === true, now })
      if (await store.insert(room, ip)) {
        await ping(room.code, room.version)
        return json({ code: room.code, token })
      }
    }
    return json({ error: 'Could not open a table. Try again.' }, 503)
  } catch (err) {
    if (err instanceof RoomError) return json({ error: err.message }, err.status)
    return serverError('gameroom rooms create', err)
  }
}

export async function GET() {
  try {
    const now = Date.now()
    const rooms = await roomStore().open(now)
    // expiresAt is the last change plus the room lifetime.
    const tables = rooms
      .filter(r => r.expiresAt - ROOM_TTL_MS > now - FRESH_MS)
      .map(openListing)
      .filter(t => t.players < t.max)
      .map(t => ({ ...t, name: gameById(t.game)?.name ?? t.game }))
    // Local testing marker, so a test run can prove it is not writing to the real table.
    return json({ tables, ...(process.env.GAMEROOM_ROOMS_STORE === 'memory' ? { store: 'memory' } : {}) })
  } catch (err) {
    return serverError('gameroom rooms list', err)
  }
}
