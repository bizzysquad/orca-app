// Tic Tac Throwdown: classic three in a row on a 3 by 3 board.

import { other, pick, type Engine, type Level, type Outcome, type Seat } from '../engine.ts'

export interface TicState {
  cells: (Seat | null)[]
  turn: Seat
}

export const TIC_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

function outcomeOf(cells: (Seat | null)[]): Outcome {
  for (const line of TIC_LINES) {
    const [a, b, c] = line
    const v = cells[a]
    if (v !== null && v === cells[b] && v === cells[c]) return { over: true, winner: v, line }
  }
  return { over: cells.every(c => c !== null), winner: null, line: [] }
}

function open(cells: (Seat | null)[]): number[] {
  const out: number[] = []
  cells.forEach((c, i) => { if (c === null) out.push(i) })
  return out
}

/** A cell that completes three in a row for `seat`, if any. */
function finisher(cells: (Seat | null)[], seat: Seat): number | null {
  for (const i of open(cells)) {
    const next = cells.slice()
    next[i] = seat
    if (outcomeOf(next).winner === seat) return i
  }
  return null
}

// Full search with alpha beta. The board is tiny, so this is perfect play.
function minimax(cells: (Seat | null)[], toMove: Seat, me: Seat, depth: number, alpha: number, beta: number): number {
  const o = outcomeOf(cells)
  if (o.over) return o.winner === null ? 0 : o.winner === me ? 10 - depth : depth - 10
  const maximizing = toMove === me
  let best = maximizing ? -Infinity : Infinity
  for (const i of open(cells)) {
    cells[i] = toMove
    const score = minimax(cells, other(toMove), me, depth + 1, alpha, beta)
    cells[i] = null
    if (maximizing) { best = Math.max(best, score); alpha = Math.max(alpha, score) }
    else { best = Math.min(best, score); beta = Math.min(beta, score) }
    if (beta <= alpha) break
  }
  return best
}

function bestMoves(cells: (Seat | null)[], me: Seat): number[] {
  let top = -Infinity
  let list: number[] = []
  for (const i of open(cells)) {
    const next = cells.slice()
    next[i] = me
    const score = minimax(next, other(me), me, 1, -Infinity, Infinity)
    if (score > top) { top = score; list = [i] } else if (score === top) list.push(i)
  }
  return list
}

export const tictac: Engine<TicState, number> = {
  create: (first) => ({ cells: Array(9).fill(null), turn: first }),
  turn: (s) => s.turn,
  moves: (s) => (outcomeOf(s.cells).over ? [] : open(s.cells)),
  play(s, m) {
    if (!Number.isInteger(m) || m < 0 || m > 8 || s.cells[m] !== null || outcomeOf(s.cells).over) throw new Error('Illegal move')
    const cells = s.cells.slice()
    cells[m] = s.turn
    return { cells, turn: other(s.turn) }
  },
  outcome: (s) => outcomeOf(s.cells),
  bot(s, level: Level, rand = Math.random) {
    const me = s.turn
    const cells = s.cells
    const moves = open(cells)
    if (moves.length === 0) throw new Error('No moves')
    const win = finisher(cells, me)
    const block = finisher(cells, other(me))
    if (level === 'easy') {
      if (win !== null && rand() < 0.5) return win
      return pick(moves, rand)
    }
    if (level === 'medium') {
      if (win !== null) return win
      if (block !== null && rand() < 0.85) return block
      if (rand() < 0.25) return pick(moves, rand)
      if (cells[4] === null) return 4
      return pick(moves, rand)
    }
    // hard: perfect play, with a random choice among equally good moves.
    if (moves.length === 9) return pick([0, 2, 4, 6, 8], rand)
    return pick(bestMoves(cells, me), rand)
  },
}
