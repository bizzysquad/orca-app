import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildMaze, distances, levelRules, MAZE_H, MAZE_W, multiplier, newLevel, nextLevel, open, steer, tick, type MazeState,
} from '../../src/lib/gameroom/games/mazerush.ts'
import {
  BLOCK_H, BLOCK_W, cellsOf, down, dropMs, fits, landing, lock, newBlocks, rotate, shapeCells, shift, slam, SHAPE_IDS,
  tick as blockTick, type BlockState,
} from '../../src/lib/gameroom/games/blocks.ts'

// ─── maze rush ──────────────────────────────────────────────────────────────

test('maze rush: mazes are mirrored, walled in, fully connected and have no dead ends', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = buildMaze(MAZE_W, MAZE_H, seed * 977)
    for (let y = 0; y < MAZE_H; y++) {
      assert.equal(g[y][0], 1); assert.equal(g[y][MAZE_W - 1], 1)
      for (let x = 0; x < MAZE_W; x++) assert.equal(g[y][x], g[y][MAZE_W - 1 - x], `mirror at ${x},${y} seed ${seed}`)
    }
    for (let x = 0; x < MAZE_W; x++) { assert.equal(g[0][x], 1); assert.equal(g[MAZE_H - 1][x], 1) }
    const d = distances(g, 1, 1)
    for (let y = 0; y < MAZE_H; y++) for (let x = 0; x < MAZE_W; x++) {
      if (!open(g, x, y)) continue
      assert.ok(d[y][x] < Infinity, `unreachable ${x},${y} seed ${seed}`)
      const exits = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dx, dy]) => open(g, x + dx, y + dy)).length
      if (x % 2 && y % 2) assert.ok(exits >= 2, `dead end ${x},${y} seed ${seed}`)
    }
  }
  assert.notDeepEqual(buildMaze(MAZE_W, MAZE_H, 1), buildMaze(MAZE_W, MAZE_H, 2), 'different seeds, different mazes')
})

test('maze rush: a level starts with notes everywhere, four pads and bots in the booth', () => {
  const s = newLevel(1, 42)
  assert.ok(open(s.grid, s.home.x, s.home.y))
  assert.ok(open(s.grid, s.start.x, s.start.y))
  assert.equal(s.items.flat().filter(i => i === 'drop').length, 4)
  assert.ok(s.notesLeft > 100)
  assert.equal(s.bots.length, levelRules(1).bots.length)
  assert.ok(levelRules(6).bots.length > levelRules(1).bots.length)
  assert.ok(levelRules(6).botMs < levelRules(1).botMs)
  assert.equal(multiplier(0), 1); assert.equal(multiplier(25), 3); assert.equal(multiplier(99), 4)
})

function drive(s: MazeState, ms: number, steerTo?: () => void) {
  for (let t = 0; t < ms; t += 16) { steerTo?.(); s = tick(s, 16) }
  return s
}

test('maze rush: the record moves where it is steered and eats notes', () => {
  let s = newLevel(1, 7)
  s = { ...s, bots: [] }
  const before = s.notesLeft
  const dirs = (['left', 'right', 'up'] as const).filter(d => {
    const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0, dy = d === 'up' ? -1 : 0
    return open(s.grid, s.start.x + dx, s.start.y + dy)
  })
  s = steer(s, dirs[0])
  s = drive(s, 600)
  assert.ok(s.player.x !== s.start.x || s.player.y !== s.start.y)
  assert.ok(s.notesLeft < before)
  assert.ok(s.score >= 10)
})

test('maze rush: bots catch a parked player, lives run out to game over', () => {
  let s = newLevel(3, 11)
  let guard = 0
  while (s.mode !== 'over' && guard++ < 20000) s = tick(s, 16)
  assert.equal(s.mode, 'over')
  assert.equal(s.lives, 0)
})

test('maze rush: a bass drop stuns the bots and running into one busts it', () => {
  let s = newLevel(1, 5)
  const b = s.bots[0]
  // Put a stunned bot right next to the player and walk into it.
  const p = s.player
  const side = open(s.grid, p.x - 1, p.y) ? -1 : 1
  s = { ...s, stun: 5000, bots: [{ ...b, x: p.x + side, y: p.y, px: p.x + side, py: p.y, wait: 0 }] }
  s = steer(s, side < 0 ? 'left' : 'right')
  s = tick(tick(s, 80), 80)
  assert.equal(s.mode, 'play')
  assert.ok(s.score >= 200, `score ${s.score}`)
  assert.equal(s.bots[0].x, s.home.x)
})

test('maze rush: clearing every note ends the level and the next one is new', () => {
  let s = newLevel(1, 3)
  s = { ...s, bots: [], notesLeft: 1, items: s.items.map(r => r.map(() => '')) }
  const nx = open(s.grid, s.start.x - 1, s.start.y) ? s.start.x - 1 : s.start.x + 1
  s.items[s.start.y][nx] = 'note'
  s = steer(s, nx < s.start.x ? 'left' : 'right')
  s = tick(tick(s, 80), 80)
  assert.equal(s.mode, 'clear')
  assert.ok(s.score >= 510)
  const n = nextLevel(s)
  assert.equal(n.level, 2)
  assert.equal(n.score, s.score)
  assert.notDeepEqual(n.grid, s.grid)
})

// ─── block district ─────────────────────────────────────────────────────────

test('block district: eight original shapes of 3 to 5 blocks, four turns each', () => {
  assert.equal(SHAPE_IDS.length, 8)
  const sizes = SHAPE_IDS.map(id => shapeCells(id, 0).length)
  assert.ok(sizes.every(n => n >= 3 && n <= 5))
  assert.ok(sizes.includes(3) && sizes.includes(5), 'mixes small and big pieces')
  for (const id of SHAPE_IDS) {
    assert.deepEqual(shapeCells(id, 4), shapeCells(id, 0))
    for (let r = 0; r < 4; r++) assert.ok(shapeCells(id, r).every(([x, y]) => x >= 0 && y >= 0))
  }
})

test('block district: a new game has a piece on a clear 9 by 16 lot', () => {
  const s = newBlocks(5)
  assert.equal(s.board.length, BLOCK_H)
  assert.equal(s.board[0].length, BLOCK_W)
  assert.ok(s.piece && fits(s, s.piece))
  assert.equal(s.over, false)
})

test('block district: moves stay inside the walls, rotate nudges off walls', () => {
  let s = newBlocks(9)
  for (let i = 0; i < 12; i++) s = shift(s, -1)
  assert.ok(cellsOf(s.piece!).some(([x]) => x === 0))
  assert.ok(cellsOf(s.piece!).every(([x]) => x >= 0))
  s = rotate(s)
  assert.ok(fits(s, s.piece!))
  for (let i = 0; i < 12; i++) s = shift(s, 1)
  assert.ok(cellsOf(s.piece!).every(([x]) => x < BLOCK_W))
})

function withBoard(rows: string[], piece: BlockState['piece']): BlockState {
  const s = newBlocks(1)
  const board = s.board.map(r => r.slice())
  rows.forEach((row, i) => {
    const y = BLOCK_H - rows.length + i
    row.split('').forEach((ch, x) => { board[y][x] = ch === '.' ? null : { k: 'box', ...(ch === '*' ? { spark: true } : {}) } })
  })
  return { ...s, board, piece }
}

test('block district: filling a row clears it and scores by level', () => {
  // Bottom row has a three wide gap on the right; drop a bar in it.
  let s = withBoard(['######...'], { k: 'bar', rot: 0, x: 6, y: 0, spark: -1 })
  s = slam(s)
  assert.ok(s.board[BLOCK_H - 1].every(c => c === null))
  assert.equal(s.lines, 1)
  assert.deepEqual(s.flashRows, [BLOCK_H - 1])
  assert.ok(s.score >= 100)
  assert.equal(s.combo, 1)
})

test('block district: a Spark in a cleared row blasts its column', () => {
  let s = withBoard(['..#......', '..#......', '..*###...'], { k: 'bar', rot: 0, x: 6, y: 0, spark: -1 })
  s = { ...s, board: s.board.map((r, y) => (y === BLOCK_H - 1 ? r.map((c, x) => c ?? (x < 6 ? { k: 'box' as const } : null)) : r)) }
  s = slam(s)
  assert.equal(s.lines, 1)
  assert.deepEqual(s.flashCols, [2])
  assert.ok(s.board.every(r => r[2] === null), 'column two is wiped')
  assert.ok(s.score >= 100 + 2 * 20)
})

test('block district: back to back clears build a combo, a dry piece resets it', () => {
  let s = withBoard(['######...', '######...'], { k: 'bar', rot: 0, x: 6, y: 0, spark: -1 })
  s = slam(s)
  const first = s.score
  s = { ...s, piece: { k: 'bar', rot: 0, x: 6, y: 0, spark: -1 } }
  s = slam(s)
  assert.equal(s.combo, 2)
  assert.ok(s.score - first > 100, 'second clear earns the combo bonus')
  s = { ...s, piece: { k: 'bar', rot: 0, x: 0, y: 0, spark: -1 } }
  s = slam(s)
  assert.equal(s.combo, 0)
})

test('block district: gravity, levels speed up, and a stacked lot ends the game', () => {
  let s = newBlocks(3)
  const y0 = s.piece!.y
  for (let t = 0; t <= dropMs(1); t += 200) s = blockTick(s, 200)
  assert.equal(s.piece!.y, y0 + 1)
  assert.ok(dropMs(5) < dropMs(1))
  assert.equal(landing(s)!.y >= s.piece!.y, true)

  let g = newBlocks(4)
  let guard = 0
  while (!g.over && guard++ < 500) g = slam(g)
  assert.equal(g.over, true)
  assert.ok(guard < 500)
  void down; void lock
})
