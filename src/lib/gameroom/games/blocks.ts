// Block District: buildings drop onto a 9 by 16 lot. Fill a row to clear it.
// The pieces are an original set of eight shapes made of three, four and five
// blocks. Some pieces carry a Spark block: when a row with a Spark clears,
// the Spark blasts its whole column too. Clears on back to back pieces build a
// combo. Every 8 rows the level goes up and the drop speeds up.
// Pure state in, new state out; the random seed lives in the state.

export type ShapeId = 'bar' | 'bend' | 'box' | 'zig' | 'flag' | 'cup' | 'tower' | 'cross'
export interface BlockCell { k: ShapeId; spark?: boolean }
export interface Piece { k: ShapeId; rot: number; x: number; y: number; /** Index of the Spark block, -1 for none. */ spark: number }

export interface BlockState {
  w: number; h: number
  board: (BlockCell | null)[][]
  piece: Piece | null
  next: { k: ShapeId; spark: number }
  score: number
  lines: number
  level: number
  combo: number
  over: boolean
  pieces: number
  /** Rows and columns cleared by the last lock, for the flash. */
  flashRows: number[]
  flashCols: number[]
  /** Points from the last lock, for the popup. */
  gain: number
  acc: number
  seed: number
}

export const BLOCK_W = 9
export const BLOCK_H = 16
export const LINES_PER_LEVEL = 8
export const SPARK_EVERY = 9

const BASE: Record<ShapeId, [number, number][]> = {
  bar: [[0, 0], [1, 0], [2, 0]],
  bend: [[0, 0], [0, 1], [1, 1]],
  box: [[0, 0], [1, 0], [0, 1], [1, 1]],
  zig: [[1, 0], [2, 0], [0, 1], [1, 1]],
  flag: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
  cup: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  tower: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
  cross: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
}
export const SHAPE_IDS = Object.keys(BASE) as ShapeId[]
/** How often each shape comes up. The awkward ones are rarer. */
const WEIGHT: Record<ShapeId, number> = { bar: 3, bend: 3, box: 2, zig: 2, flag: 2, cup: 1, tower: 1, cross: 1 }

function turn(cells: [number, number][]): [number, number][] {
  const maxY = Math.max(...cells.map(c => c[1]))
  const r = cells.map(([x, y]) => [maxY - y, x] as [number, number])
  const mx = Math.min(...r.map(c => c[0])), my = Math.min(...r.map(c => c[1]))
  return r.map(([x, y]) => [x - mx, y - my])
}
const ROTS: Record<ShapeId, [number, number][][]> = Object.fromEntries(SHAPE_IDS.map(id => {
  const out = [BASE[id]]
  for (let i = 1; i < 4; i++) out.push(turn(out[i - 1]))
  return [id, out]
})) as Record<ShapeId, [number, number][][]>

export const shapeCells = (k: ShapeId, rot: number) => ROTS[k][((rot % 4) + 4) % 4]
export function cellsOf(p: Piece): [number, number][] {
  return shapeCells(p.k, p.rot).map(([x, y]) => [p.x + x, p.y + y])
}

function rand(s: { seed: number }): number {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 2 ** 32
}
function pick(s: { seed: number; pieces: number }): { k: ShapeId; spark: number } {
  const total = SHAPE_IDS.reduce((n, id) => n + WEIGHT[id], 0)
  let r = rand(s) * total
  let k: ShapeId = 'bar'
  for (const id of SHAPE_IDS) { r -= WEIGHT[id]; if (r < 0) { k = id; break } }
  const spark = (s.pieces + 1) % SPARK_EVERY === 0 ? Math.floor(rand(s) * BASE[k].length) : -1
  return { k, spark }
}

export function fits(s: BlockState, p: Piece): boolean {
  return cellsOf(p).every(([x, y]) => x >= 0 && x < s.w && y < s.h && (y < 0 || !s.board[y][x]))
}

export const dropMs = (level: number) => Math.max(90, 800 - (level - 1) * 70)

function spawn(s: BlockState): BlockState {
  const { k, spark } = s.next
  const width = Math.max(...BASE[k].map(c => c[0])) + 1
  const piece: Piece = { k, rot: 0, x: Math.floor((s.w - width) / 2), y: 0, spark }
  const n = { ...s, pieces: s.pieces + 1 }
  n.next = pick(n)
  if (!fits(n, piece)) return { ...n, piece: null, over: true }
  return { ...n, piece, acc: 0 }
}

export function newBlocks(seed: number): BlockState {
  const s: BlockState = {
    w: BLOCK_W, h: BLOCK_H,
    board: Array.from({ length: BLOCK_H }, () => Array(BLOCK_W).fill(null)),
    piece: null, next: { k: 'bar', spark: -1 },
    score: 0, lines: 0, level: 1, combo: 0, over: false, pieces: 0,
    flashRows: [], flashCols: [], gain: 0, acc: 0, seed: seed >>> 0 || 1,
  }
  s.next = pick(s)
  return spawn(s)
}

const LINE_POINTS = [0, 100, 300, 600, 1000, 1500, 2100]

/** Write the piece into the board, clear rows and Spark columns, spawn the next. */
export function lock(s: BlockState): BlockState {
  if (!s.piece) return s
  const board = s.board.map(r => r.slice())
  const cells = cellsOf(s.piece)
  if (cells.some(([, y]) => y < 0)) return { ...s, piece: null, over: true }
  cells.forEach(([x, y], i) => { board[y][x] = { k: s.piece!.k, ...(i === s.piece!.spark ? { spark: true } : {}) } })

  const rows = board.flatMap((r, y) => (r.every(Boolean) ? [y] : []))
  const cols = Array.from(new Set(rows.flatMap(y => board[y].flatMap((c, x) => (c?.spark ? [x] : [])))))
  let blasted = 0
  for (const x of cols) for (let y = 0; y < s.h; y++) if (!rows.includes(y) && board[y][x]) { board[y][x] = null; blasted++ }
  const kept = board.filter((_, y) => !rows.includes(y))
  while (kept.length < s.h) kept.unshift(Array(s.w).fill(null))

  const n = rows.length
  const combo = n ? s.combo + 1 : 0
  const gain = n ? (LINE_POINTS[Math.min(n, LINE_POINTS.length - 1)] + 50 * (combo - 1)) * s.level + blasted * 20 : 0
  const lines = s.lines + n
  const level = 1 + Math.floor(lines / LINES_PER_LEVEL)
  return spawn({ ...s, board: kept, piece: null, score: s.score + gain, lines, level, combo, flashRows: rows, flashCols: cols, gain })
}

export function shift(s: BlockState, dx: number): BlockState {
  if (!s.piece || s.over) return s
  const p = { ...s.piece, x: s.piece.x + dx }
  return fits(s, p) ? { ...s, piece: p } : s
}

/** Turn the piece, nudging it sideways or up if it would hit something. */
export function rotate(s: BlockState, dir: 1 | -1 = 1): BlockState {
  if (!s.piece || s.over) return s
  for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
    const p = { ...s.piece, rot: s.piece.rot + dir, x: s.piece.x + kx, y: s.piece.y + ky }
    if (fits(s, p)) return { ...s, piece: p }
  }
  return s
}

/** One row down; locks when it cannot fall. Soft drops score a point a row. */
export function down(s: BlockState, soft = false): BlockState {
  if (!s.piece || s.over) return s
  const p = { ...s.piece, y: s.piece.y + 1 }
  if (fits(s, p)) return { ...s, piece: p, acc: 0, score: s.score + (soft ? 1 : 0) }
  return lock(s)
}

/** Where the piece would land. */
export function landing(s: BlockState): Piece | null {
  if (!s.piece) return null
  let p = s.piece
  while (fits(s, { ...p, y: p.y + 1 })) p = { ...p, y: p.y + 1 }
  return p
}

/** Slam it down: two points a row, then lock. */
export function slam(s: BlockState): BlockState {
  const p = landing(s)
  if (!p || s.over) return s
  return lock({ ...s, piece: p, score: s.score + (p.y - s.piece!.y) * 2 })
}

/** Gravity. */
export function tick(s: BlockState, dt: number): BlockState {
  if (s.over || !s.piece) return s
  const acc = s.acc + Math.min(dt, 250)
  if (acc < dropMs(s.level)) return { ...s, acc }
  return down({ ...s, acc: 0 })
}
