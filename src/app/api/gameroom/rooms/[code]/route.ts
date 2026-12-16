import { NextRequest } from 'next/server'
import {
  act, cleanCode, join, kick, leave, publicRoom, rematch, RoomError, seatOf, start, tick, updateSettings, type Room,
} from '@/lib/gameroom/rooms/core'
import { keyOf, newToken, ping, roomStore } from '@/lib/gameroom/rooms/store'
import { checkWrite, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// One room. GET returns the room as this seat may see it (send ?v=<version>
// to get a tiny "same" answer when nothing changed). POST runs one operation:
// join, leave, kick, settings, start, act, rematch. The seat token travels in
// the x-gr-token header and is only ever stored hashed.

const GONE = 'That table is closed or the code is wrong'

function tokenOf(req: NextRequest): string | null {
  const t = req.headers.get('x-gr-token')
  return t && /^[A-Za-z0-9_-]{20,64}$/.test(t) ? t : null
}

async function load(code: string, now: number): Promise<Room | null> {
  const room = await roomStore().get(code)
  return room && room.expiresAt > now ? room : null
}

/** Save with the version check, retrying the operation on a clash. */
async function change(code: string, op: (room: Room, now: number) => Room): Promise<Room> {
  const store = roomStore()
  for (let tries = 0; tries < 4; tries++) {
    const now = Date.now()
    const room = await load(code, now)
    if (!room) throw new RoomError(GONE, 404)
    const caught = tick(room, now, Math.random) ?? room
    const next = op(caught, now)
    if (next === room) return room
    if (await store.update(next, room.version)) {
      await ping(code, next.version)
      return next
    }
  }
  throw new RoomError('The table is busy. Try that again.', 409)
}

export async function GET(req: NextRequest, { params }: { params: { code: string } }) {
  const code = cleanCode(params.code)
  if (!code) return json({ error: GONE }, 404)
  try {
    const token = tokenOf(req)
    const key = token ? keyOf(token) : null
    let room = await load(code, Date.now())
    if (!room) return json({ error: GONE }, 404)
    // Timers and computer players move on whenever anyone looks.
    if (tick(room, Date.now(), Math.random)) room = await change(code, r => r)
    const now = Date.now()
    const v = Number(req.nextUrl.searchParams.get('v'))
    if (v && v === room.version) return json({ same: true, version: room.version, now })
    return json({ room: publicRoom(room, key, now) })
  } catch (err) {
    if (err instanceof RoomError) return json({ error: err.message }, err.status)
    return serverError('gameroom room get', err)
  }
}

export async function POST(req: NextRequest, { params }: { params: { code: string } }) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const code = cleanCode(params.code)
  if (!code) return json({ error: GONE }, 404)
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)

  let token = tokenOf(req)
  let issued: string | null = null
  try {
    const op = String(body.op || '')
    if (op === 'join') {
      // Reuse the phone's token if it already has a seat here; otherwise issue one.
      const current = token ? await load(code, Date.now()) : null
      if (!token || !current || seatOf(current, keyOf(token)) < 0) { token = newToken(); issued = token }
    }
    if (!token) return json({ error: 'Join the table first' }, 403)
    const key = keyOf(token)

    const room = await change(code, (r, now) => {
      const seat = seatOf(r, key)
      switch (op) {
        case 'join': return join(r, body.name, key, now)
        case 'leave': return leave(r, seat, now, Math.random)
        case 'kick': return kick(r, seat, Number(body.seat), now, Math.random)
        case 'settings': return updateSettings(r, seat, body.settings, body.open, now)
        case 'start': return start(r, seat, now, Math.random)
        case 'act': return act(r, seat, body.action, now, Math.random)
        case 'rematch': return rematch(r, seat, now)
        default: throw new RoomError('Unknown request')
      }
    })
    return json({ room: publicRoom(room, key, Date.now()), ...(issued ? { token: issued } : {}) })
  } catch (err) {
    if (err instanceof RoomError) return json({ error: err.message }, err.status)
    return serverError('gameroom room post', err)
  }
}
