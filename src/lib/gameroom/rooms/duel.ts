// Online duels: Tic Tac Throwdown and Four in a Row. Two seats, the shared
// engine checks every move, and "Run it back" starts the next board with the
// other player going first. The series score carries over.

import type { Engine, Outcome, Seat } from '../engine.ts'
import { tictac } from '../games/tictac.ts'
import { fourRow } from '../games/fourrow.ts'
import { obj, RoomError, type RoomGame } from './types.ts'

export interface DuelRoom {
  board: any
  first: Seat
  /** Boards won by each seat this session. */
  series: [number, number]
  draws: number
  /** Seat that left, which hands the board to the other. */
  forfeit: Seat | null
}

function duel(engine: Engine<any, number>): RoomGame<DuelRoom, Record<string, never>> {
  const outcome = (s: DuelRoom): Outcome => {
    if (s.forfeit !== null) return { over: true, winner: s.forfeit === 0 ? 1 : 0, line: [] }
    return engine.outcome(s.board)
  }
  const settle = (s: DuelRoom, before: DuelRoom): DuelRoom => {
    const was = outcome(before).over
    const out = outcome(s)
    if (was || !out.over) return s
    const series: [number, number] = [...s.series]
    if (out.winner === null) return { ...s, draws: s.draws + 1 }
    series[out.winner]++
    return { ...s, series }
  }
  return {
    min: 2, max: 2, openOk: true,
    settings: () => ({}),
    describe: () => [],
    start: () => ({ board: engine.create(0), first: 0, series: [0, 0], draws: 0, forfeit: null }),
    act(s, seat, raw) {
      const a = obj(raw)
      if (a.type === 'again') {
        if (!outcome(s).over) throw new RoomError('Finish this board first')
        if (s.forfeit !== null) throw new RoomError('Your opponent left the table')
        const first: Seat = s.first === 0 ? 1 : 0
        return { ...s, board: engine.create(first), first }
      }
      if (a.type !== 'move') throw new RoomError('Unknown move')
      if (outcome(s).over) throw new RoomError('This board is over')
      if (engine.turn(s.board) !== seat) throw new RoomError('Not your turn')
      const m = a.at
      if (typeof m !== 'number' || !engine.moves(s.board).includes(m)) throw new RoomError('You cannot go there')
      return settle({ ...s, board: engine.play(s.board, m) }, s)
    },
    tick: () => null,
    dueAt: () => null,
    leave(s, seat) {
      if (outcome(s).over) return { ...s, forfeit: seat as Seat }
      return settle({ ...s, forfeit: seat as Seat }, s)
    },
    // The table stays open for "Run it back", so a duel is never finished.
    over: s => s.forfeit !== null,
    view(s, seat) {
      const out = outcome(s)
      return { board: s.board, turn: engine.turn(s.board), you: seat, outcome: out, series: s.series, draws: s.draws, forfeit: s.forfeit, first: s.first }
    },
  }
}

export const TIC_ROOM = duel(tictac)
export const ROW_ROOM = duel(fourRow)
