// Four in a Row: drop pieces into a 7 column, 6 row grid; four in a line wins.
// Cell index = row * COLS + col, row 0 at the top.

import { other, pick, type Engine, type Level, type Outcome, type Seat } from '../engine.ts'

export const COLS = 7
export const ROWS = 6

export interface RowState {
  cells: (Seat | null)[]
  turn: Seat
  /** Index of the last piece dropped, for the animation and fast win checks. */
  last: number | null
  winner: Seat | null
  line: number[]
}

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]]

/** The four (or more) cells through `idx` that make a win, or []. */
function winLine(cells: (Seat | null)[], idx: number): number[] {
  const v = cells[idx]
  if (v === null) return []
  const r0 = Math.floor(idx / COLS)
  const c0 = idx % COLS
  for (const [dr, dc] of DIRS) {
    const line = [idx]
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign
      let c = c0 + dc * sign
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && cells[r * COLS + c] === v) {
        line.push(r * COLS + c)
        r += dr * sign
        c += dc * sign
      }
    }
    if (line.length >= 4) return line.sort((a, b) => a - b)
  }
  return []
}

/** Row a piece would land in, or -1 when the column is full. */
export function landingRow(cells: (Seat | null)[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (cells[r * COLS + col] === null) return r
  return -1
}

function openCols(cells: (Seat | null)[]): number[] {
  const out: number[] = []
  for (let c = 0; c < COLS; c++) if (cells[c] === null) out.push(c)
  return out
}

function drop(cells: (Seat | null)[], col: number, seat: Seat): number {
  const r = landingRow(cells, col)
  const idx = r * COLS + col
  cells[idx] = seat
  return idx
}

function winsWith(cells: (Seat | null)[], col: number, seat: Seat): boolean {
  const r = landingRow(cells, col)
  if (r < 0) return false
  const idx = r * COLS + col
  cells[idx] = seat
  const won = winLine(cells, idx).length > 0
  cells[idx] = null
  return won
}

// ─── computer opponent ─────────────────────────────────────────────────────

const CENTER_FIRST = [3, 2, 4, 1, 5, 0, 6]

// Score every window of four for `me`: open threes and twos count, and the
// opponent's count against. Center column pieces get a small bonus.
function evaluate(cells: (Seat | null)[], me: Seat): number {
  const them = other(me)
  let score = 0
  for (let r = 0; r < ROWS; r++) if (cells[r * COLS + 3] === me) score += 3
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of DIRS) {
        const rEnd = r + dr * 3
        const cEnd = c + dc * 3
        if (rEnd < 0 || rEnd >= ROWS || cEnd < 0 || cEnd >= COLS) continue
        let mine = 0
        let theirs = 0
        for (let k = 0; k < 4; k++) {
          const v = cells[(r + dr * k) * COLS + (c + dc * k)]
          if (v === me) mine++
          else if (v === them) theirs++
        }
        if (mine && theirs) continue
        if (mine === 3) score += 8
        else if (mine === 2) score += 2
        if (theirs === 3) score -= 10
        else if (theirs === 2) score -= 2
      }
    }
  }
  return score
}

const WIN = 100000

function negamax(cells: (Seat | null)[], toMove: Seat, depth: number, alpha: number, beta: number, ply: number): number {
  const cols = openCols(cells)
  if (cols.length === 0) return 0
  for (const c of cols) if (winsWith(cells, c, toMove)) return WIN - ply
  if (depth === 0) return evaluate(cells, toMove)
  let best = -Infinity
  for (const c of CENTER_FIRST) {
    if (cells[c] !== null) continue
    const idx = drop(cells, c, toMove)
    const score = -negamax(cells, other(toMove), depth - 1, -beta, -alpha, ply + 1)
    cells[idx] = null
    if (score > best) best = score
    if (score > alpha) alpha = score
    if (alpha >= beta) break
  }
  return best
}

function searchBest(cells: (Seat | null)[], me: Seat, depth: number, rand: () => number): number {
  let top = -Infinity
  let list: number[] = []
  const work = cells.slice()
  for (const c of CENTER_FIRST) {
    if (work[c] !== null) continue
    const idx = drop(work, c, me)
    const score = winLine(work, idx).length ? WIN : -negamax(work, other(me), depth - 1, -Infinity, Infinity, 1)
    work[idx] = null
    if (score > top) { top = score; list = [c] } else if (score === top) list.push(c)
  }
  return pick(list, rand)
}

/** Columns that do not hand the opponent a win right on top of our piece. */
function safeCols(cells: (Seat | null)[], me: Seat, cols: number[]): number[] {
  const work = cells.slice()
  return cols.filter(c => {
    const idx = drop(work, c, me)
    const givesWin = winsWith(work, c, other(me))
    work[idx] = null
    return !givesWin
  })
}

export const HARD_DEPTH = 6

export const fourRow: Engine<RowState, number> = {
  create: (first) => ({ cells: Array(ROWS * COLS).fill(null), turn: first, last: null, winner: null, line: [] }),
  turn: (s) => s.turn,
  moves: (s) => (fourRow.outcome(s).over ? [] : openCols(s.cells)),
  play(s, col) {
    if (!Number.isInteger(col) || col < 0 || col >= COLS || s.cells[col] !== null || fourRow.outcome(s).over) throw new Error('Illegal move')
    const cells = s.cells.slice()
    const idx = drop(cells, col, s.turn)
    const line = winLine(cells, idx)
    return { cells, turn: other(s.turn), last: idx, winner: line.length ? s.turn : null, line }
  },
  outcome(s) {
    if (s.winner !== null) return { over: true, winner: s.winner, line: s.line }
    return { over: s.cells.every(c => c !== null), winner: null, line: [] }
  },
  bot(s, level: Level, rand = Math.random) {
    const me = s.turn
    const cells = s.cells
    const cols = openCols(cells)
    if (cols.length === 0) throw new Error('No moves')
    const win = cols.find(c => winsWith(cells, c, me))
    const block = cols.find(c => winsWith(cells, c, other(me)))
    if (level === 'easy') {
      if (win !== undefined && rand() < 0.6) return win
      if (block !== undefined && rand() < 0.3) return block
      // Lean toward the middle so it still looks like it is trying.
      const weighted = cols.flatMap(c => Array(4 - Math.abs(3 - c)).fill(c))
      return pick(weighted, rand)
    }
    if (level === 'medium') {
      if (win !== undefined) return win
      if (block !== undefined && rand() < 0.9) return block
      const safe = safeCols(cells, me, cols)
      const options = safe.length ? safe : cols
      if (rand() < 0.2) return pick(options, rand)
      return searchBest(cells, me, 2, rand)
    }
    if (win !== undefined) return win
    if (block !== undefined) return block
    return searchBest(cells, me, HARD_DEPTH, rand)
  },
}
