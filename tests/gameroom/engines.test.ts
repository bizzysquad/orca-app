import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tictac, type TicState } from '../../src/lib/gameroom/games/tictac.ts'
import { fourRow, COLS, ROWS, type RowState } from '../../src/lib/gameroom/games/fourrow.ts'
import { LEVELS, type Engine, type Level, type Seat } from '../../src/lib/gameroom/engine.ts'

// Small seeded random so bot games are repeatable.
function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}

function playOut<S, M>(engine: Engine<S, M>, levels: [Level, Level], seed: number, first: Seat = 0) {
  const rand = seeded(seed)
  let s = engine.create(first)
  let guard = 0
  while (!engine.outcome(s).over) {
    const m = engine.bot(s, levels[engine.turn(s)], rand)
    assert.ok((engine.moves(s) as M[]).includes(m), 'bot picked a legal move')
    s = engine.play(s, m)
    assert.ok(++guard < 100)
  }
  return engine.outcome(s)
}

// ─── Tic Tac Throwdown ──────────────────────────────────────────────────────

test('tic tac: three across wins and highlights the line', () => {
  let s: TicState = tictac.create(0)
  for (const m of [0, 3, 1, 4, 2]) s = tictac.play(s, m)
  assert.deepEqual(tictac.outcome(s), { over: true, winner: 0, line: [0, 1, 2] })
  assert.deepEqual(tictac.moves(s), [])
})

test('tic tac: full board with no line is a draw', () => {
  let s = tictac.create(0)
  for (const m of [0, 1, 2, 4, 3, 5, 7, 6, 8]) s = tictac.play(s, m)
  assert.deepEqual(tictac.outcome(s), { over: true, winner: null, line: [] })
})

test('tic tac: rejects taken squares, bad input and moves after the end', () => {
  let s = tictac.play(tictac.create(1), 4)
  assert.equal(s.cells[4], 1)
  assert.throws(() => tictac.play(s, 4))
  assert.throws(() => tictac.play(s, 9))
  assert.throws(() => tictac.play(s, 1.5))
  for (const m of [0, 1, 8, 7]) s = tictac.play(s, m) // seat 1 wins 4,1,7
  assert.equal(tictac.outcome(s).winner, 1)
  assert.throws(() => tictac.play(s, 2))
})

test('tic tac: hard never loses, whoever starts', () => {
  for (let seed = 1; seed <= 40; seed++) {
    for (const level of LEVELS) {
      const first = (seed % 2) as Seat
      const o = playOut(tictac, ['hard', level], seed, first)
      assert.notEqual(o.winner, 1, `hard lost to ${level} (seed ${seed})`)
    }
  }
})

test('tic tac: hard against hard is always a draw', () => {
  for (let seed = 1; seed <= 10; seed++) assert.equal(playOut(tictac, ['hard', 'hard'], seed).winner, null)
})

test('tic tac: medium takes a win and blocks one', () => {
  // Seat 0 has 0 and 1; seat 1 to move with 3 and 4: seat 1 should win at 5.
  const s: TicState = { cells: [0, 0, null, 1, 1, null, null, null, 0], turn: 1 }
  assert.equal(tictac.bot(s, 'medium', seeded(3)), 5)
  // Seat 1 cannot win, must block 2.
  const b: TicState = { cells: [0, 0, null, 1, null, null, null, null, null], turn: 1 }
  let blocked = 0
  const rand = seeded(9)
  for (let i = 0; i < 50; i++) if (tictac.bot(b, 'medium', rand) === 2) blocked++
  assert.ok(blocked >= 35, `blocked ${blocked}/50`)
})

// ─── Four in a Row ──────────────────────────────────────────────────────────

function dropAll(cols: number[], first: Seat = 0): RowState {
  let s = fourRow.create(first)
  for (const c of cols) s = fourRow.play(s, c)
  return s
}

test('four in a row: pieces stack from the bottom', () => {
  const s = dropAll([3, 3])
  assert.equal(s.cells[(ROWS - 1) * COLS + 3], 0)
  assert.equal(s.cells[(ROWS - 2) * COLS + 3], 1)
  assert.equal(s.last, (ROWS - 2) * COLS + 3)
})

test('four in a row: horizontal, vertical and both diagonals win', () => {
  assert.equal(fourRow.outcome(dropAll([0, 0, 1, 1, 2, 2, 3])).winner, 0)
  assert.equal(fourRow.outcome(dropAll([0, 1, 0, 1, 0, 1, 0])).winner, 0)
  // rising diagonal for seat 0: (5,0) (4,1) (3,2) (2,3)
  const rising = dropAll([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])
  assert.deepEqual(fourRow.outcome(rising), { over: true, winner: 0, line: [3 + 2 * COLS, 2 + 3 * COLS, 1 + 4 * COLS, 0 + 5 * COLS].sort((a, b) => a - b) })
  // falling diagonal for seat 0: (2,3) (3,4) (4,5) (5,6)
  const falling = dropAll([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3])
  assert.equal(fourRow.outcome(falling).winner, 0)
  assert.equal(fourRow.outcome(falling).line.length, 4)
})

test('four in a row: full column and finished games reject moves', () => {
  let s = fourRow.create(0)
  for (let i = 0; i < ROWS; i++) s = fourRow.play(s, 0)
  assert.ok(!fourRow.moves(s).includes(0))
  assert.throws(() => fourRow.play(s, 0))
  assert.throws(() => fourRow.play(s, 7))
  const won = dropAll([0, 1, 0, 1, 0, 1, 0])
  assert.deepEqual(fourRow.moves(won), [])
  assert.throws(() => fourRow.play(won, 2))
})

test('four in a row: a full board with no line is a draw', () => {
  // Columns filled in pairs so no four line up anywhere.
  const order = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5, 6, 6, 6, 6, 6, 6]
  const s = dropAll(order)
  assert.deepEqual(fourRow.outcome(s), { over: true, winner: null, line: [] })
})

test('four in a row: every level takes a winning drop and hard blocks', () => {
  const s = dropAll([0, 6, 1, 6, 2]) // seat 1 to move; seat 0 threatens column 3
  assert.equal(fourRow.bot(s, 'hard', seeded(1)), 3)
  const t = dropAll([0, 6, 1, 6, 2, 6]) // seat 0 to move and can win at 3
  assert.equal(fourRow.bot(t, 'hard', seeded(1)), 3)
  assert.equal(fourRow.bot(t, 'medium', seeded(1)), 3)
})

test('four in a row: bots finish games with legal moves at every level', () => {
  for (const a of LEVELS) for (const b of LEVELS) playOut(fourRow, [a, b], 7)
})

test('four in a row: hard beats easy nearly every time and is quick', () => {
  let wins = 0
  const started = Date.now()
  for (let seed = 1; seed <= 12; seed++) if (playOut(fourRow, ['hard', 'easy'], seed, (seed % 2) as Seat).winner === 0) wins++
  assert.ok(wins >= 11, `hard won ${wins}/12`)
  const perGame = (Date.now() - started) / 12
  assert.ok(perGame < 3000, `hard took ${perGame}ms a game`)
})

test('four in a row: hard thinks fast enough for a phone on an open board', () => {
  const s = dropAll([3, 2])
  const t0 = Date.now()
  fourRow.bot(s, 'hard', seeded(5))
  assert.ok(Date.now() - t0 < 400, `took ${Date.now() - t0}ms`)
})
