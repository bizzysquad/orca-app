// Domino Lounge: classic draw dominoes with a double six set, two players.
// Seven tiles each. Match an open end; if you cannot, draw from the boneyard
// until you can, and pass once it is empty. First to play every tile wins the
// hand and scores the pips left in the other hand. If nobody can move the hand
// is blocked and the lighter hand wins the difference. First to 100 takes it.

export type Tile = [number, number]
export type Side = 'left' | 'right'
export interface DominoMove { tile: number; side: Side }

export interface DominoState {
  hands: [Tile[], Tile[]]
  boneyard: Tile[]
  /** Tiles on the table, each oriented left to right. */
  line: Tile[]
  turn: 0 | 1
  passes: number
  /** Set when the hand ends. */
  handWinner: 0 | 1 | null
  handOver: boolean
  handPoints: number
  scores: [number, number]
  target: number
  winner: 0 | 1 | null
}

export const DOMINO_TARGET = 100

export function fullSet(): Tile[] {
  const out: Tile[] = []
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) out.push([a, b])
  return out
}

function shuffled<T>(arr: T[], rand: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export const pips = (hand: Tile[]) => hand.reduce((n, t) => n + t[0] + t[1], 0)

export function newHand(first: 0 | 1, rand: () => number, scores: [number, number] = [0, 0], target = DOMINO_TARGET): DominoState {
  const set = shuffled(fullSet(), rand)
  return {
    hands: [set.slice(0, 7), set.slice(7, 14)],
    boneyard: set.slice(14),
    line: [],
    turn: first,
    passes: 0,
    handWinner: null,
    handOver: false,
    handPoints: 0,
    scores,
    target,
    winner: null,
  }
}

export function ends(s: DominoState): [number, number] | null {
  return s.line.length ? [s.line[0][0], s.line[s.line.length - 1][1]] : null
}

export function movesFor(s: DominoState, seat: 0 | 1): DominoMove[] {
  if (s.handOver) return []
  const e = ends(s)
  const out: DominoMove[] = []
  s.hands[seat].forEach((t, i) => {
    if (!e) { out.push({ tile: i, side: 'right' }); return }
    if (t[0] === e[0] || t[1] === e[0]) out.push({ tile: i, side: 'left' })
    if (t[0] === e[1] || t[1] === e[1]) {
      // A tile that fits both ends the same way only needs one option.
      if (!(e[0] === e[1] && out.some(m => m.tile === i))) out.push({ tile: i, side: 'right' })
    }
  })
  return out
}

function finish(s: DominoState, winner: 0 | 1, points: number): DominoState {
  const scores: [number, number] = [s.scores[0], s.scores[1]]
  scores[winner] += points
  return { ...s, scores, handOver: true, handWinner: winner, handPoints: points, winner: scores[winner] >= s.target ? winner : null }
}

export function play(s: DominoState, m: DominoMove): DominoState {
  const legal = movesFor(s, s.turn).some(x => x.tile === m.tile && x.side === m.side)
  if (!legal) throw new Error('Illegal move')
  const hand = s.hands[s.turn].slice()
  const [t] = hand.splice(m.tile, 1)
  const e = ends(s)
  let line: Tile[]
  if (!e) line = [t]
  else if (m.side === 'left') line = [t[1] === e[0] ? [t[0], t[1]] : [t[1], t[0]], ...s.line]
  else line = [...s.line, t[0] === e[1] ? [t[0], t[1]] : [t[1], t[0]]]
  const hands: [Tile[], Tile[]] = s.turn === 0 ? [hand, s.hands[1]] : [s.hands[0], hand]
  const next: DominoState = { ...s, hands, line, passes: 0, turn: s.turn === 0 ? 1 : 0 }
  if (!hand.length) return finish({ ...next, turn: s.turn }, s.turn, pips(hands[s.turn === 0 ? 1 : 0]))
  return next
}

/** Draw one tile when you have no move. */
export function draw(s: DominoState): DominoState {
  if (s.handOver || movesFor(s, s.turn).length || !s.boneyard.length) return s
  const boneyard = s.boneyard.slice()
  const t = boneyard.pop()!
  const hands: [Tile[], Tile[]] = [s.hands[0].slice(), s.hands[1].slice()]
  hands[s.turn].push(t)
  return { ...s, hands, boneyard }
}

/** Pass when you cannot move and the boneyard is empty. Two passes block the hand. */
export function pass(s: DominoState): DominoState {
  if (s.handOver || movesFor(s, s.turn).length || s.boneyard.length) return s
  const passes = s.passes + 1
  if (passes >= 2) {
    const a = pips(s.hands[0])
    const b = pips(s.hands[1])
    if (a === b) return { ...s, passes, handOver: true, handWinner: null, handPoints: 0 }
    const w: 0 | 1 = a < b ? 0 : 1
    return finish({ ...s, passes }, w, Math.abs(a - b))
  }
  return { ...s, passes, turn: s.turn === 0 ? 1 : 0 }
}

export type DominoNeed = 'play' | 'draw' | 'pass' | 'done'
export function need(s: DominoState): DominoNeed {
  if (s.handOver) return 'done'
  if (movesFor(s, s.turn).length) return 'play'
  return s.boneyard.length ? 'draw' : 'pass'
}

/** Computer: dump heavy tiles first, doubles before the rest, keep suits it holds a lot of. */
export function botMove(s: DominoState): DominoMove | null {
  const moves = movesFor(s, s.turn)
  if (!moves.length) return null
  const hand = s.hands[s.turn]
  const suit = [0, 0, 0, 0, 0, 0, 0]
  for (const t of hand) { suit[t[0]]++; if (t[1] !== t[0]) suit[t[1]]++ }
  let best = moves[0]
  let top = -Infinity
  for (const m of moves) {
    const t = hand[m.tile]
    const e = ends(s)
    // The number this play leaves open, and how many more of it the bot holds.
    let open = t[1]
    if (e) open = m.side === 'left' ? (t[1] === e[0] ? t[0] : t[1]) : (t[0] === e[1] ? t[1] : t[0])
    const score = (t[0] + t[1]) * 2 + (t[0] === t[1] ? 6 : 0) + suit[open] * 3
    if (score > top) { top = score; best = m }
  }
  return best
}
