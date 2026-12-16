// Maze Rush: you are a spinning record collecting notes in a maze while the
// Static bots hunt you. Grab a Bass Drop pad and the bots are stunned for a
// few seconds: run into one then and it is busted back to the booth.
//
// Every level builds a fresh symmetric maze (generated, never a fixed layout)
// with loops and no dead ends. Pure state in, new state out; time is passed in
// as milliseconds so the screen can run it at any frame rate.

export type Dir = 'up' | 'down' | 'left' | 'right'
export const DIRS: Dir[] = ['up', 'down', 'left', 'right']
const DX: Record<Dir, number> = { up: 0, down: 0, left: -1, right: 1 }
const DY: Record<Dir, number> = { up: -1, down: 1, left: 0, right: 0 }
const BACK: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }

/** 0 path, 1 wall. */
export type Grid = number[][]
export type BotKind = 'fuzz' | 'glitch' | 'feedback'
export const BOT_NAMES: Record<BotKind, string> = { fuzz: 'Fuzz', glitch: 'Glitch', feedback: 'Feedback' }

export interface Mover {
  x: number; y: number
  /** Where it was before the last step, for smooth drawing. */
  px: number; py: number
  dir: Dir | null
  /** Milliseconds banked toward the next step. */
  acc: number
}
export interface Bot extends Mover {
  kind: BotKind
  /** Milliseconds until it leaves the booth. */
  wait: number
}

export interface MazeState {
  w: number; h: number
  grid: Grid
  /** 'note', 'drop' or '' per tile. */
  items: string[][]
  notesLeft: number
  player: Mover
  want: Dir | null
  bots: Bot[]
  home: { x: number; y: number }
  start: { x: number; y: number }
  level: number
  score: number
  lives: number
  /** Milliseconds of stun left. */
  stun: number
  /** Bots busted during this stun (doubles the bonus). */
  busted: number
  chain: number
  /** Milliseconds since the last note (the chain breaks after CHAIN_MS). */
  sinceNote: number
  /** 'play', 'caught' (short pause, then respawn), 'clear' or 'over'. */
  mode: 'play' | 'caught' | 'clear' | 'over'
  pause: number
  nextLife: number
  seed: number
}

export const MAZE_W = 19
export const MAZE_H = 21
export const CHAIN_MS = 450
export const LIFE_EVERY = 10000

// ─── seeded random kept in state so the engine stays pure ─────────────────
export function rng(seed: number): [number, number] {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return [next / 2 ** 32, next]
}
function rand(s: { seed: number }): number { const [v, n] = rng(s.seed); s.seed = n; return v }

/**
 * Builds a maze: a perfect maze over the left half of the cells, mirrored
 * onto the right, then every dead end opened up so there are loops to run.
 */
export function buildMaze(w: number, h: number, seed: number): Grid {
  const box = { seed }
  const g: Grid = Array.from({ length: h }, () => Array(w).fill(1))
  const cw = (w - 1) / 2 // cells across
  const ch = (h - 1) / 2
  const half = Math.ceil(cw / 2) // cell columns on the left, center included
  const seen = Array.from({ length: ch }, () => Array(half).fill(false))
  const stack: [number, number][] = [[half - 1, Math.floor(ch / 2)]]
  seen[stack[0][1]][stack[0][0]] = true
  g[stack[0][1] * 2 + 1][stack[0][0] * 2 + 1] = 0
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1]
    const opts = DIRS.map(d => [cx + DX[d], cy + DY[d]] as [number, number]).filter(([x, y]) => x >= 0 && y >= 0 && x < half && y < ch && !seen[y][x])
    if (!opts.length) { stack.pop(); continue }
    const [nx, ny] = opts[Math.floor(rand(box) * opts.length)]
    seen[ny][nx] = true
    g[ny * 2 + 1][nx * 2 + 1] = 0
    g[cy + ny + 1][cx + nx + 1] = 0
    stack.push([nx, ny])
  }
  // Mirror the left half onto the right.
  for (let y = 0; y < h; y++) for (let x = 0; x < Math.floor(w / 2); x++) g[y][w - 1 - x] = g[y][x]
  // Open every dead end, keeping the mirror.
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 1; y < h - 1; y += 2) {
      for (let x = 1; x <= Math.floor(w / 2); x += 2) {
        if (g[y][x]) continue
        const open = DIRS.filter(d => !g[y + DY[d]][x + DX[d]])
        if (open.length > 1) continue
        const walls = DIRS.filter(d => {
          const wx = x + DX[d], wy = y + DY[d], fx = x + 2 * DX[d], fy = y + 2 * DY[d]
          return g[wy][wx] && fx > 0 && fy > 0 && fx < w - 1 && fy < h - 1
        })
        if (!walls.length) continue
        const d = walls[Math.floor(rand(box) * walls.length)]
        const wx = x + DX[d], wy = y + DY[d]
        g[wy][wx] = 0
        g[wy][w - 1 - wx] = 0
      }
    }
  }
  return g
}

export const open = (g: Grid, x: number, y: number) => y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] === 0

/** Bots, speed and stun length for a level. */
export function levelRules(level: number) {
  const kinds: BotKind[] = ['fuzz', 'glitch', 'feedback', 'fuzz', 'glitch']
  const count = Math.min(5, 2 + Math.floor((level - 1) / 2) + (level >= 2 ? 1 : 0))
  return {
    bots: kinds.slice(0, Math.max(2, count)),
    playerMs: 140,
    botMs: Math.max(150, 230 - (level - 1) * 12),
    stunMs: Math.max(2600, 7000 - (level - 1) * 600),
  }
}

function mover(x: number, y: number): Mover { return { x, y, px: x, py: y, dir: null, acc: 0 } }

export function newLevel(level: number, seed: number, carry: { score: number; lives: number; nextLife: number } = { score: 0, lives: 3, nextLife: LIFE_EVERY }): MazeState {
  const w = MAZE_W, h = MAZE_H
  const grid = buildMaze(w, h, seed)
  // Cells sit on odd rows and columns; the booth is the middle cell.
  const mid = (h - 1) / 2
  const home = { x: (w - 1) / 2, y: mid % 2 ? mid : mid - 1 }
  const start = { x: (w - 1) / 2, y: h - 2 }
  const items: string[][] = grid.map(row => row.map(c => (c ? '' : 'note')))
  items[start.y][start.x] = ''
  items[home.y][home.x] = ''
  // Bass Drop pads in the four corners.
  for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) items[y][x] = 'drop'
  const notesLeft = items.flat().filter(i => i === 'note').length
  const rules = levelRules(level)
  const bots: Bot[] = rules.bots.map((kind, i) => ({ ...mover(home.x, home.y), kind, wait: 1200 + i * 2200 }))
  return {
    w, h, grid, items, notesLeft,
    player: mover(start.x, start.y), want: null, bots, home, start,
    level, score: carry.score, lives: carry.lives, nextLife: carry.nextLife,
    stun: 0, busted: 0, chain: 0, sinceNote: 9999,
    mode: 'play', pause: 0, seed: (seed * 7 + 13) >>> 0,
  }
}

/** Chain multiplier: x1, then +1 every 10 notes in a row, up to x4. */
export const multiplier = (chain: number) => Math.min(4, 1 + Math.floor(chain / 10))

function addScore(s: MazeState, pts: number) {
  s.score += pts
  if (s.score >= s.nextLife) { s.lives++; s.nextLife += LIFE_EVERY }
}

/** Distance to a target over open tiles (breadth first). */
export function distances(g: Grid, tx: number, ty: number): number[][] {
  const d = g.map(r => r.map(() => Infinity))
  if (!open(g, tx, ty)) return d
  d[ty][tx] = 0
  const q: [number, number][] = [[tx, ty]]
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]
    for (const dir of DIRS) {
      const nx = x + DX[dir], ny = y + DY[dir]
      if (open(g, nx, ny) && d[ny][nx] === Infinity) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]) }
    }
  }
  return d
}

/** The open tile nearest to (x, y), for aiming at a spot inside a wall. */
function nearestOpen(g: Grid, x: number, y: number): [number, number] {
  let best: [number, number] = [1, 1], bd = Infinity
  for (let yy = 0; yy < g.length; yy++) for (let xx = 0; xx < g[0].length; xx++) {
    if (g[yy][xx]) continue
    const d = Math.abs(xx - x) + Math.abs(yy - y)
    if (d < bd) { bd = d; best = [xx, yy] }
  }
  return best
}

/**
 * Where a bot heads. Fuzz chases you, Glitch aims a few tiles ahead of you
 * to cut you off, Feedback chases when far and wanders when close. Stunned
 * bots run from you.
 */
export function botDir(s: MazeState, b: Bot, toPlayer: number[][]): Dir | null {
  const exits = DIRS.filter(d => open(s.grid, b.x + DX[d], b.y + DY[d]))
  if (!exits.length) return null
  const choices = exits.length > 1 && b.dir ? exits.filter(d => d !== BACK[b.dir!]) : exits
  const p = s.player
  if (s.stun > 0) {
    // Run: take the exit farthest from the player, with some jitter.
    return choices.reduce((a, d) => (toPlayer[b.y + DY[d]][b.x + DX[d]] + rand(s) * 2 > toPlayer[b.y + DY[a]][b.x + DX[a]] + rand(s) * 2 ? d : a))
  }
  let field = toPlayer
  if (b.kind === 'glitch' && p.dir) {
    const [tx, ty] = nearestOpen(s.grid, p.x + DX[p.dir] * 4, p.y + DY[p.dir] * 4)
    field = distances(s.grid, tx, ty)
  } else if (b.kind === 'feedback' && toPlayer[b.y][b.x] < 7) {
    return choices[Math.floor(rand(s) * choices.length)]
  }
  return choices.reduce((a, d) => (field[b.y + DY[d]][b.x + DX[d]] < field[b.y + DY[a]][b.x + DX[a]] ? d : a))
}

function stepMover(m: Mover, d: Dir) {
  m.px = m.x; m.py = m.y
  m.x += DX[d]; m.y += DY[d]
  m.dir = d
}

function caught(s: MazeState) {
  s.lives--
  s.mode = s.lives > 0 ? 'caught' : 'over'
  s.pause = 1400
  s.chain = 0
}

/** Resolve the player and bots sharing (or swapping) a tile. */
function collide(s: MazeState) {
  const p = s.player
  for (const b of s.bots) {
    if (b.wait > 0) continue
    const same = b.x === p.x && b.y === p.y
    const swapped = b.x === p.px && b.y === p.py && b.px === p.x && b.py === p.y
    if (!same && !swapped) continue
    if (s.stun > 0) {
      s.busted++
      addScore(s, 200 * 2 ** (s.busted - 1))
      Object.assign(b, mover(s.home.x, s.home.y), { wait: 2500 })
    } else {
      caught(s)
      return
    }
  }
}

function respawn(s: MazeState) {
  s.player = mover(s.start.x, s.start.y)
  s.want = null
  s.stun = 0
  s.bots = s.bots.map((b, i) => ({ ...b, ...mover(s.home.x, s.home.y), wait: 1000 + i * 1500 }))
  s.mode = 'play'
}

/** Advance the game by dt milliseconds. Returns a new state. */
export function tick(prev: MazeState, dt: number): MazeState {
  const s: MazeState = { ...prev, player: { ...prev.player }, bots: prev.bots.map(b => ({ ...b })), items: prev.items }
  dt = Math.min(dt, 100)
  if (s.mode === 'caught') {
    s.pause -= dt
    if (s.pause <= 0) respawn(s)
    return s
  }
  if (s.mode !== 'play') return s
  const rules = levelRules(s.level)
  s.sinceNote += dt
  if (s.sinceNote > CHAIN_MS) s.chain = 0
  if (s.stun > 0) { s.stun = Math.max(0, s.stun - dt); if (!s.stun) s.busted = 0 }

  // Player
  const p = s.player
  p.acc += dt
  while (p.acc >= rules.playerMs) {
    p.acc -= rules.playerMs
    let d: Dir | null = null
    if (s.want && open(s.grid, p.x + DX[s.want], p.y + DY[s.want])) d = s.want
    else if (p.dir && open(s.grid, p.x + DX[p.dir], p.y + DY[p.dir])) d = p.dir
    if (!d) { p.px = p.x; p.py = p.y; p.acc = 0; break }
    stepMover(p, d)
    const item = s.items[p.y][p.x]
    if (item) {
      if (s.items === prev.items) s.items = prev.items.map(r => r.slice())
      s.items[p.y][p.x] = ''
      if (item === 'note') {
        s.chain = s.sinceNote <= CHAIN_MS ? s.chain + 1 : 1
        s.sinceNote = 0
        addScore(s, 10 * multiplier(s.chain))
        s.notesLeft--
      } else {
        addScore(s, 50)
        s.stun = rules.stunMs
        s.busted = 0
      }
    }
    collide(s)
    if (s.mode !== 'play') return s
    if (!s.notesLeft) {
      addScore(s, 500 * s.level)
      s.mode = 'clear'
      return s
    }
  }

  // Bots (slower while stunned)
  const toPlayer = distances(s.grid, p.x, p.y)
  const botMs = s.stun > 0 ? rules.botMs * 1.7 : rules.botMs
  for (const b of s.bots) {
    if (b.wait > 0) { b.wait -= dt; continue }
    b.acc += dt
    while (b.acc >= botMs) {
      b.acc -= botMs
      const d = botDir(s, b, toPlayer)
      if (!d) break
      stepMover(b, d)
    }
  }
  collide(s)
  return s
}

export function steer(s: MazeState, d: Dir): MazeState {
  // Turning around takes effect right away; other turns wait for an opening.
  const p = s.player
  if (p.dir && d === BACK[p.dir] && open(s.grid, p.x + DX[d], p.y + DY[d])) return { ...s, want: d, player: { ...p, dir: d } }
  return { ...s, want: d }
}

export function nextLevel(s: MazeState): MazeState {
  return newLevel(s.level + 1, s.seed, { score: s.score, lives: s.lives, nextLife: s.nextLife })
}
