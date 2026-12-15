// Solitaire (Klondike rules). Seven tableau columns, four foundations built
// up by suit from the ace, a stock that deals one or three cards to the waste.
// Tableau builds down in alternating colors; only a king fills an empty column.
// Pure state in, new state out, so the screen can undo by keeping old states.

import { isRed, newDeck, shuffle, SUITS, type Card } from './cards.ts'

export type DrawCount = 1 | 3
export interface Column { down: Card[]; up: Card[] }

export interface SolState {
  draw: DrawCount
  /** Top is the last card. */
  stock: Card[]
  waste: Card[]
  /** One per suit, in SUITS order. */
  found: Card[][]
  tab: Column[]
  score: number
  moves: number
  recycles: number
  won: boolean
}

export type Src = { pile: 'waste' } | { pile: 'tab'; col: number; at: number } | { pile: 'found'; f: number }
export type Dst = { pile: 'tab'; col: number } | { pile: 'found' }
export interface SolMove { src: Src; dst: Dst }

export const POINTS = { wasteToTab: 5, toFound: 10, flip: 5, fromFound: -15, recycle: -20 }

export function deal(rand: () => number, draw: DrawCount = 1): SolState {
  const deck = shuffle(newDeck(), rand)
  const tab: Column[] = []
  let k = 0
  for (let c = 0; c < 7; c++) {
    const down = deck.slice(k, k + c); k += c
    const up = [deck[k++]]
    tab.push({ down, up })
  }
  return { draw, stock: deck.slice(k), waste: [], found: [[], [], [], []], tab, score: 0, moves: 0, recycles: 0, won: false }
}

const suitIndex = (c: Card) => SUITS.indexOf(c.suit)

/** The cards a source would pick up (bottom card first). */
export function picked(s: SolState, src: Src): Card[] {
  if (src.pile === 'waste') return s.waste.length ? [s.waste[s.waste.length - 1]] : []
  if (src.pile === 'found') { const f = s.found[src.f]; return f.length ? [f[f.length - 1]] : [] }
  const col = s.tab[src.col]
  return src.at >= 0 && src.at < col.up.length ? col.up.slice(src.at) : []
}

export function fitsTab(s: SolState, card: Card, col: number): boolean {
  const c = s.tab[col]
  if (!c.up.length) return !c.down.length && card.rank === 13
  const t = c.up[c.up.length - 1]
  return t.rank === card.rank + 1 && isRed(t.suit) !== isRed(card.suit)
}

export function fitsFound(s: SolState, card: Card): boolean {
  return s.found[suitIndex(card)].length === card.rank - 1
}

export function legal(s: SolState, m: SolMove): boolean {
  if (s.won) return false
  const cards = picked(s, m.src)
  if (!cards.length) return false
  if (m.dst.pile === 'found') return cards.length === 1 && m.src.pile !== 'found' && fitsFound(s, cards[0])
  if (m.src.pile === 'tab' && m.src.col === m.dst.col) return false
  return fitsTab(s, cards[0], m.dst.col)
}

export function apply(s: SolState, m: SolMove): SolState {
  if (!legal(s, m)) throw new Error('Illegal move')
  const cards = picked(s, m.src)
  const waste = s.waste.slice()
  const found = s.found.map(f => f.slice())
  const tab = s.tab.map(c => ({ down: c.down.slice(), up: c.up.slice() }))
  let score = s.score

  if (m.src.pile === 'waste') waste.pop()
  else if (m.src.pile === 'found') { found[m.src.f].pop(); score += POINTS.fromFound }
  else {
    const col = tab[m.src.col]
    col.up = col.up.slice(0, m.src.at)
    if (!col.up.length && col.down.length) { col.up = [col.down.pop()!]; score += POINTS.flip }
  }

  if (m.dst.pile === 'found') {
    found[suitIndex(cards[0])].push(cards[0])
    score += POINTS.toFound
  } else {
    tab[m.dst.col].up.push(...cards)
    if (m.src.pile === 'waste') score += POINTS.wasteToTab
  }

  const won = found.every(f => f.length === 13)
  return { ...s, waste, found, tab, score: Math.max(0, score), moves: s.moves + 1, won }
}

/** Deal from the stock, or turn the waste back over when the stock is empty. */
export function drawStock(s: SolState): SolState {
  if (s.won) return s
  if (!s.stock.length) {
    if (!s.waste.length) return s
    const penalty = s.draw === 1 ? POINTS.recycle : 0
    return { ...s, stock: s.waste.slice().reverse(), waste: [], recycles: s.recycles + 1, moves: s.moves + 1, score: Math.max(0, s.score + penalty) }
  }
  const stock = s.stock.slice()
  const waste = s.waste.slice()
  for (let i = 0; i < s.draw && stock.length; i++) waste.push(stock.pop()!)
  return { ...s, stock, waste, moves: s.moves + 1 }
}

/**
 * Where a tapped card can go, best first: its foundation, then columns it
 * builds on, then an empty column for a king.
 */
export function targetsFor(s: SolState, src: Src): Dst[] {
  const out: Dst[] = []
  if (legal(s, { src, dst: { pile: 'found' } })) out.push({ pile: 'found' })
  const built: Dst[] = []
  const empty: Dst[] = []
  for (let col = 0; col < 7; col++) {
    if (!legal(s, { src, dst: { pile: 'tab', col } })) continue
    ;(s.tab[col].up.length ? built : empty).push({ pile: 'tab', col })
  }
  // A king that already heads an empty column has nowhere better to go.
  if (src.pile === 'tab' && src.at === 0 && !s.tab[src.col].down.length) return [...out, ...built]
  return [...out, ...built, ...empty.slice(0, 1)]
}

/** Score a move for the hint: higher is more useful, 0 means pointless. */
function worth(s: SolState, m: SolMove): number {
  const { src, dst } = m
  if (src.pile === 'found') return 0
  if (dst.pile === 'found') {
    if (src.pile === 'tab' && src.at === 0 && s.tab[src.col].down.length) return 120
    return 100
  }
  if (src.pile === 'waste') return 50
  const col = s.tab[src.col]
  if (src.at === 0) {
    if (col.down.length) return 80 + col.down.length
    // Moving a whole column only helps if a king is waiting for the space.
    const card = col.up[0]
    if (card.rank === 13 || !s.tab[dst.col].up.length) return 0
    const kingWaiting = s.waste.length && s.waste[s.waste.length - 1].rank === 13
      || s.tab.some((c, i) => i !== src.col && c.down.length && c.up[0]?.rank === 13)
    return kingWaiting ? 20 : 0
  }
  // Splitting a run is worth it when the card underneath can go home.
  const under = col.up[src.at - 1]
  return fitsFound(s, under) ? 60 : 0
}

export function allMoves(s: SolState): SolMove[] {
  const srcs: Src[] = [{ pile: 'waste' }]
  s.tab.forEach((c, col) => c.up.forEach((_, at) => srcs.push({ pile: 'tab', col, at })))
  const out: SolMove[] = []
  for (const src of srcs) {
    if (legal(s, { src, dst: { pile: 'found' } })) out.push({ src, dst: { pile: 'found' } })
    for (let col = 0; col < 7; col++) if (legal(s, { src, dst: { pile: 'tab', col } })) out.push({ src, dst: { pile: 'tab', col } })
  }
  return out
}

/** The most useful move right now, 'draw' if the stock is the play, null if stuck. */
export function hint(s: SolState): SolMove | 'draw' | null {
  if (s.won) return null
  let best: SolMove | null = null
  let top = 0
  for (const m of allMoves(s)) {
    const w = worth(s, m)
    if (w > top) { top = w; best = m }
  }
  if (best) return best
  return stuck(s) ? null : 'draw'
}

/**
 * True when no useful move exists now and cycling the whole stock would not
 * turn one up either.
 */
export function stuck(s: SolState): boolean {
  if (s.won) return false
  if (allMoves(s).some(m => worth(s, m) > 0)) return false
  const total = s.stock.length + s.waste.length
  if (!total) return true
  let t = s
  for (let i = 0; i < total * 2 + 2; i++) {
    t = drawStock(t)
    const src: Src = { pile: 'waste' }
    if (picked(t, src).length && (legal(t, { src, dst: { pile: 'found' } }) || [0, 1, 2, 3, 4, 5, 6].some(col => legal(t, { src, dst: { pile: 'tab', col } })))) return false
  }
  return true
}

/** Every face down card is turned: the rest can play itself out. */
export function canFinish(s: SolState): boolean {
  return !s.won && s.tab.every(c => !c.down.length) && finishSteps(s) !== null
}

/** The states the auto finish walks through, or null if it would not win. */
export function finishSteps(s: SolState): SolState[] | null {
  const out: SolState[] = []
  let t = s
  for (let guard = 0; guard < 600 && !t.won; guard++) {
    const home = allMoves(t).find(m => m.dst.pile === 'found')
    if (home) t = apply(t, home)
    else if (t.stock.length || t.waste.length) {
      const wasteGoes = allMoves(t).find(m => m.src.pile === 'waste')
      t = wasteGoes ? apply(t, wasteGoes) : drawStock(t)
    } else return null
    out.push(t)
  }
  return t.won ? out : null
}

/** Bonus for a fast finish, added when the game is won. */
export function timeBonus(seconds: number): number {
  return Math.max(0, Math.round(1200 - seconds * 2))
}
