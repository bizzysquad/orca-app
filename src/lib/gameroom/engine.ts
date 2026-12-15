// The contract every two player turn based GameRoom game follows. Engines are
// pure (no browser, no database), so the same code runs on a phone for solo
// and pass & play, and on the server to check moves in multiplayer rooms.

export type Seat = 0 | 1
export type Level = 'easy' | 'medium' | 'hard'
export const LEVELS: Level[] = ['easy', 'medium', 'hard']

export interface Outcome {
  over: boolean
  /** null with over = true means a draw. */
  winner: Seat | null
  /** Cells that made the win, for highlighting. */
  line: number[]
}

export interface Engine<S, M> {
  create(first: Seat): S
  turn(s: S): Seat
  moves(s: S): M[]
  /** Throws on an illegal move; callers check moves() first. */
  play(s: S, m: M): S
  outcome(s: S): Outcome
  bot(s: S, level: Level, rand?: () => number): M
}

export const other = (s: Seat): Seat => (s === 0 ? 1 : 0)

export function pick<T>(list: T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length) % list.length]
}
