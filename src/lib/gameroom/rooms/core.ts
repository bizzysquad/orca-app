// Room rules, pure: who can join, who hosts, starting, leaving, rematches,
// and running actions and timers through the game's module. The API route
// loads a room, calls one of these, and saves the result with a version check.

import { checkNickname } from '../filter.ts'
import { TIC_ROOM, ROW_ROOM } from './duel.ts'
import { PITTY_ROOM } from './pitty.ts'
import { quizRoom } from './quiz.ts'
import { voteRoom } from './vote.ts'
import { RoomError, type Ctx, type RoomGame } from './types.ts'

export { RoomError } from './types.ts'

const MODULES: Record<string, RoomGame> = {
  'tic-tac-throwdown': TIC_ROOM,
  'four-in-a-row': ROW_ROOM,
  'pitty-pat': PITTY_ROOM,
  'culture-check': quizRoom('culture-check'),
  'who-am-i': quizRoom('who-am-i'),
  'before-or-after': quizRoom('before-or-after'),
  'one-doesnt-belong': quizRoom('one-doesnt-belong'),
  'finish-the-phrase': quizRoom('finish-the-phrase'),
  'cap-or-facts': quizRoom('cap-or-facts'),
  'pick-your-poison': voteRoom('pick-your-poison'),
  'most-likely-to': voteRoom('most-likely-to'),
  'red-flag-green-flag': voteRoom('red-flag-green-flag'),
  'this-or-that': voteRoom('this-or-that'),
}

export const ONLINE_GAMES = Object.keys(MODULES)
export const roomGame = (id: string): RoomGame | null => MODULES[id] ?? null

/** Rooms live this long after the last change. */
export const ROOM_TTL_MS = 6 * 60 * 60 * 1000
/** No look alike letters or digits (0/O, 1/I/L). */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5

export function newCode(rand: () => number): string {
  let out = ''
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)]
  return out
}

export function cleanCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return c.length === CODE_LENGTH && c.split('').every(ch => CODE_CHARS.includes(ch)) ? c : null
}

export interface SeatRec {
  name: string
  /** Hash of the seat's secret token. The token itself never touches the database. */
  key: string
  host: boolean
  /** Left or removed mid game. */
  gone?: boolean
}

export type RoomStatus = 'lobby' | 'playing' | 'finished'

export interface Room {
  code: string
  game: string
  visibility: 'private' | 'open'
  status: RoomStatus
  version: number
  seats: SeatRec[]
  state: unknown
  settings: Record<string, unknown>
  expiresAt: number
}

function mod(room: Room): RoomGame {
  const m = roomGame(room.game)
  if (!m) throw new RoomError('That game cannot be played online', 404)
  return m
}

export function ctxFor(room: Room, now: number, rand: () => number): Ctx {
  return { now, rand, names: room.seats.map(s => s.name), gone: room.seats.map(s => !!s.gone) }
}

function bump(room: Room, now: number, patch: Partial<Room>): Room {
  return { ...room, ...patch, version: room.version + 1, expiresAt: now + ROOM_TTL_MS }
}

function cleanName(raw: unknown, room: Room | null): string {
  const check = checkNickname(typeof raw === 'string' ? raw : '')
  if (!check.ok) throw new RoomError(check.error)
  if (room && room.seats.some(s => !s.gone && s.name.toLowerCase() === check.nick.toLowerCase())) throw new RoomError('Someone at this table already has that name')
  return check.nick
}

export function seatOf(room: Room, key: string | null): number {
  if (!key) return -1
  return room.seats.findIndex(s => s.key === key)
}

function hostOf(room: Room): number {
  return room.seats.findIndex(s => s.host)
}

function requireHost(room: Room, seat: number) {
  if (seat < 0 || !room.seats[seat]?.host) throw new RoomError('Only the host can do that', 403)
}

function present(room: Room): number[] {
  return room.seats.flatMap((s, i) => (s.gone ? [] : [i]))
}

/** Hand hosting to the first player still here. */
function rehost(seats: SeatRec[]): SeatRec[] {
  if (seats.some(s => s.host && !s.gone)) return seats
  const next = seats.findIndex(s => !s.gone)
  return seats.map((s, i) => ({ ...s, host: i === next }))
}

export function createRoom(o: { code: string; game: string; name: unknown; key: string; settings: unknown; open: boolean; now: number }): Room {
  const m = roomGame(o.game)
  if (!m) throw new RoomError('That game cannot be played online', 404)
  return {
    code: o.code, game: o.game, visibility: o.open && m.openOk ? 'open' : 'private', status: 'lobby', version: 1,
    seats: [{ name: cleanName(o.name, null), key: o.key, host: true }],
    state: null, settings: m.settings(o.settings) as Record<string, unknown>, expiresAt: o.now + ROOM_TTL_MS,
  }
}

export function join(room: Room, name: unknown, key: string, now: number): Room {
  if (seatOf(room, key) >= 0) return room
  if (room.status !== 'lobby') throw new RoomError('This game already started. Ask the host to run it back, then join.', 409)
  const m = mod(room)
  if (room.seats.length >= m.max) throw new RoomError('This table is full', 409)
  return bump(room, now, { seats: [...room.seats, { name: cleanName(name, room), key, host: false }] })
}

export function leave(room: Room, seat: number, now: number, rand: () => number): Room {
  if (seat < 0) return room
  if (room.status === 'lobby') {
    const seats = rehost(room.seats.filter((_, i) => i !== seat))
    return bump(room, now, { seats, expiresAt: seats.length ? now + ROOM_TTL_MS : now })
  }
  if (room.seats[seat].gone) return room
  const seats = rehost(room.seats.map((s, i) => (i === seat ? { ...s, gone: true, host: false } : s)))
  const next = { ...room, seats }
  const m = mod(room)
  let state = room.state
  if (room.status === 'playing') state = m.leave(room.state, seat, ctxFor(next, now, rand))
  const status: RoomStatus = room.status === 'playing' && m.over(state) ? 'finished' : room.status
  const empty = !seats.some(s => !s.gone)
  return { ...bump(next, now, { state, status }), expiresAt: empty ? now : now + ROOM_TTL_MS }
}

export function kick(room: Room, by: number, seat: number, now: number, rand: () => number): Room {
  requireHost(room, by)
  if (seat === by) throw new RoomError('Use Leave to step away')
  if (!room.seats[seat]) throw new RoomError('No one in that seat')
  return leave(room, seat, now, rand)
}

export function updateSettings(room: Room, by: number, raw: unknown, open: unknown, now: number): Room {
  requireHost(room, by)
  if (room.status !== 'lobby') throw new RoomError('Change settings between games')
  const m = mod(room)
  const visibility = typeof open === 'boolean' ? (open && m.openOk ? 'open' : 'private') : room.visibility
  // _ip (hashed, for the create limit) is private and survives setting changes.
  return bump(room, now, { settings: { ...(m.settings(raw) as Record<string, unknown>), _ip: room.settings._ip }, visibility })
}

export function start(room: Room, by: number, now: number, rand: () => number): Room {
  requireHost(room, by)
  if (room.status !== 'lobby') throw new RoomError('Already playing')
  const m = mod(room)
  if (room.seats.length < m.min) throw new RoomError(`Need at least ${m.min} players`)
  const state = m.start(room.seats.length, m.settings(room.settings), ctxFor(room, now, rand))
  return bump(room, now, { state, status: 'playing' })
}

export function act(room: Room, seat: number, action: unknown, now: number, rand: () => number): Room {
  if (seat < 0) throw new RoomError('Join the table first', 403)
  if (room.seats[seat].gone) throw new RoomError('You left this game')
  if (room.status === 'lobby') throw new RoomError('The game has not started')
  const m = mod(room)
  const ctx = ctxFor(room, now, rand)
  // Let timers catch up first, so a late answer is judged on the real clock.
  const caught = m.tick(room.state, ctx) ?? room.state
  const state = m.act(caught, seat, action, ctx)
  return bump(room, now, { state, status: m.over(state) ? 'finished' : 'playing' })
}

/** Timers and computer players. Null when nothing changed. */
export function tick(room: Room, now: number, rand: () => number): Room | null {
  if (room.status !== 'playing') return null
  const m = mod(room)
  const state = m.tick(room.state, ctxFor(room, now, rand))
  if (!state) return null
  return bump(room, now, { state, status: m.over(state) ? 'finished' : 'playing' })
}

/** Back to the lobby with the same table (minus anyone who left). */
export function rematch(room: Room, by: number, now: number): Room {
  requireHost(room, by)
  if (room.status === 'lobby') return room
  const seats = rehost(room.seats.filter(s => !s.gone))
  return bump(room, now, { seats, state: null, status: 'lobby' })
}

/** Everything a phone needs, with the game state cut down for that seat. */
export function publicRoom(room: Room, key: string | null, now: number) {
  const m = mod(room)
  const seat = seatOf(room, key)
  const set = m.settings(room.settings)
  const ctx = ctxFor(room, now, Math.random)
  return {
    code: room.code,
    game: room.game,
    visibility: room.visibility,
    status: room.status,
    version: room.version,
    min: m.min,
    max: m.max,
    openOk: m.openOk,
    settings: set,
    describe: m.describe(set),
    seats: room.seats.map((s, i) => ({ name: s.name, host: s.host, gone: !!s.gone, you: i === seat })),
    you: seat,
    host: seat >= 0 && room.seats[seat].host,
    view: room.status === 'lobby' ? null : m.view(room.state, seat >= 0 ? seat : null, ctx),
    dueAt: room.status === 'playing' ? m.dueAt(room.state) : null,
    now,
  }
}

export type PublicRoom = ReturnType<typeof publicRoom>

/** Waiting tables strangers can join, for the open tables list. */
export function openListing(room: Room) {
  const m = roomGame(room.game)
  return { code: room.code, game: room.game, players: room.seats.length, max: m?.max ?? 0, host: room.seats.find(s => s.host)?.name ?? '' }
}

export { hostOf, present }
