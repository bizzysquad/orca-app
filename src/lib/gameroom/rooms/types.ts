// Online rooms: the contract every game that can be played on separate phones
// follows. Modules are pure (no database, no browser). The server owns the
// state, runs every action through the module, and sends each phone only what
// that seat is allowed to see (hidden hands, unrevealed votes, answers).

export type Rand = () => number

export interface Ctx {
  now: number
  rand: Rand
  /** Seat names, in seat order. */
  names: string[]
  /** Seats that left or were removed mid game. */
  gone: boolean[]
}

/** A mistake the player can fix (bad move, not your turn). Shown as is. */
export class RoomError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export interface RoomGame<S = any, Set = any> {
  /** Fewest and most seats. */
  min: number
  max: number
  /** Strangers can join from the open tables list. Party decks never do. */
  openOk: boolean
  /** Clean up whatever settings the host sent. Never throws. */
  settings(raw: unknown): Set
  /** Settings the guests may see in the lobby (short labels). */
  describe(set: Set): string[]
  start(seats: number, set: Set, ctx: Ctx): S
  /** One player's action. Throws RoomError when it is not allowed. */
  act(s: S, seat: number, action: unknown, ctx: Ctx): S
  /** Time or bot driven change, or null when nothing is due. */
  tick(s: S, ctx: Ctx): S | null
  /** When the next tick is due (ms epoch), so phones can ask right then. */
  dueAt(s: S): number | null
  /** A seat left mid game. */
  leave(s: S, seat: number, ctx: Ctx): S
  over(s: S): boolean
  /** What `seat` may see. seat is null for someone watching. */
  view(s: S, seat: number | null, ctx: Ctx): unknown
}

export function obj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
}

export function int(raw: unknown, allowed: readonly number[], fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  return allowed.includes(n) ? n : fallback
}

export function index(raw: unknown, length: number): number {
  const n = typeof raw === 'number' ? raw : NaN
  if (!Number.isInteger(n) || n < 0 || n >= length) throw new RoomError('That is not a choice')
  return n
}
