// Where rooms live. Production: the gr_rooms table (service role only; the
// browser never reads it). Every save is conditional on the version it read,
// so two phones acting at once can never overwrite each other.
// GAMEROOM_ROOMS_STORE=memory keeps rooms in this process instead, for local
// testing without touching the real database.
//
// After a save the server pings the room's Supabase Realtime channel with the
// new version number (nothing else), so phones refetch right away.

import { createHash, randomBytes } from 'node:crypto'
import { db } from '../server'
import type { Room } from './core'

export interface RoomStore {
  get(code: string): Promise<Room | null>
  insert(room: Room, ip: string): Promise<boolean>
  update(room: Room, prevVersion: number): Promise<boolean>
  open(now: number): Promise<Room[]>
  createdSince(ip: string, since: number): Promise<number>
}

export const newToken = () => randomBytes(24).toString('base64url')
export const keyOf = (token: string) => createHash('sha256').update(`gr-seat:${token}`).digest('hex')

// ─── Supabase ───────────────────────────────────────────────────────────────

interface Row {
  code: string; game_id: string; visibility: 'private' | 'open'; status: Room['status']; version: number
  seats: Room['seats']; state: unknown; settings: Record<string, unknown>; expires_at: string
}

const fromRow = (r: Row): Room => ({
  code: r.code, game: r.game_id, visibility: r.visibility, status: r.status, version: r.version,
  seats: r.seats || [], state: r.state, settings: r.settings || {}, expiresAt: Date.parse(r.expires_at),
})

const toRow = (room: Room) => ({
  game_id: room.game, visibility: room.visibility, status: room.status, version: room.version,
  seats: room.seats, state: room.state, settings: room.settings,
  expires_at: new Date(room.expiresAt).toISOString(), updated_at: new Date().toISOString(),
})

const COLS = 'code, game_id, visibility, status, version, seats, state, settings, expires_at'

const supabaseStore: RoomStore = {
  async get(code) {
    const { data, error } = await db().from('gr_rooms').select(COLS).eq('code', code).maybeSingle()
    if (error) throw error
    return data ? fromRow(data as Row) : null
  },
  async insert(room, ip) {
    const settings = { ...room.settings, _ip: ip }
    const { error } = await db().from('gr_rooms').insert({ code: room.code, ...toRow({ ...room, settings }) })
    if (error) {
      if ((error as any).code === '23505') return false
      throw error
    }
    return true
  },
  async update(room, prevVersion) {
    const { data, error } = await db().from('gr_rooms').update(toRow(room)).eq('code', room.code).eq('version', prevVersion).select('code')
    if (error) throw error
    return (data || []).length === 1
  },
  async open(now) {
    const { data, error } = await db().from('gr_rooms').select(COLS)
      .eq('visibility', 'open').eq('status', 'lobby').gt('expires_at', new Date(now).toISOString())
      .order('updated_at', { ascending: false }).limit(30)
    if (error) throw error
    return (data || []).map(r => fromRow(r as Row))
  },
  async createdSince(ip, since) {
    const { count, error } = await db().from('gr_rooms').select('code', { count: 'exact', head: true })
      .eq('settings->>_ip', ip).gte('created_at', new Date(since).toISOString())
    if (error) throw error
    return count || 0
  },
}

// ─── memory (local testing only) ────────────────────────────────────────────

const mem = ((globalThis as any).__grRooms ??= new Map<string, { room: Room; ip: string; created: number }>()) as Map<string, { room: Room; ip: string; created: number }>

const memoryStore: RoomStore = {
  async get(code) { return mem.get(code)?.room ?? null },
  async insert(room, ip) {
    if (mem.has(room.code)) return false
    mem.set(room.code, { room: { ...room, settings: { ...room.settings, _ip: ip } }, ip, created: Date.now() })
    return true
  },
  async update(room, prev) {
    const cur = mem.get(room.code)
    if (!cur || cur.room.version !== prev) return false
    mem.set(room.code, { ...cur, room })
    return true
  },
  async open(now) {
    return Array.from(mem.values()).map(x => x.room).filter(r => r.visibility === 'open' && r.status === 'lobby' && r.expiresAt > now)
  },
  async createdSince(ip, since) {
    return Array.from(mem.values()).filter(x => x.ip === ip && x.created >= since).length
  },
}

export function roomStore(): RoomStore {
  return process.env.GAMEROOM_ROOMS_STORE === 'memory' ? memoryStore : supabaseStore
}

// ─── realtime ping ──────────────────────────────────────────────────────────

export const channelFor = (code: string) => `gr-room-${code}`

/** Best effort: phones also poll, so a missed ping only costs a second or two. */
export async function ping(code: string, version: number): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ messages: [{ topic: channelFor(code), event: 'v', payload: { v: version } }] }),
      signal: AbortSignal.timeout(1500),
      cache: 'no-store',
    })
  } catch { /* polling covers it */ }
}
