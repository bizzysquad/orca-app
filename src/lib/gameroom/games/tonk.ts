// Tonk: the rummy style card game. Two to four players, five cards each, one
// card turned up to start the discard pile. Points only, never money.
//
// Card values: ace 1, two to ten face value, jack queen king 10.
// Dealt 49 or 50 points? That is a Tonk on the deal and you win on the spot.
//
// On your turn, either drop or play:
//   Drop: lay your hand down. Lowest total wins. If anybody ties or beats
//     you, you got caught and the lowest other hand wins double.
//   Play: draw from the stock or take the top discard. Then lay down any
//     spreads (three or four of a kind, or three or more in a row of one
//     suit, ace low) and hit any spread on the table with cards that fit.
//     Then throw one card.
// Empty your hand and you Tonk out: double win.
// If the stock runs out, lowest hand wins.
//
// Scoring: a normal win is 1, a Tonk out, a Tonk on the deal or catching a
// dropper is 2. First to the target takes the game.

import { newDeck, shuffle, type Card } from './cards.ts'

export type TonkStage = 'start' | 'play'
export type TonkEnd = 'deal' | 'tonk' | 'drop' | 'caught' | 'stock'
export type TonkLevel = 'easy' | 'sharp'

export interface Spread { owner: number; cards: Card[] }

export interface TonkAction {
  seat: number
  kind: 'draw' | 'take' | 'spread' | 'hit' | 'discard' | 'drop'
  cards: Card[]
}

export interface TonkState {
  players: number
  hands: Card[][]
  stock: Card[]
  /** Last card is the top. */
  discard: Card[]
  spreads: Spread[]
  turn: number
  stage: TonkStage
  drawn: Card | null
  last: TonkAction | null
  handWinner: number | null
  how: TonkEnd | null
  /** Points the hand winner earned. */
  earned: number
  wins: number[]
  target: number
  champion: number | null
  leader: number
}

export const TONK_HAND = 5
export const TONK_TARGET = 5

export const cardValue = (c: Card) => (c.rank >= 10 ? 10 : c.rank)
export const handTotal = (h: Card[]) => h.reduce((t, c) => t + cardValue(c), 0)
export const tonkTop = (s: TonkState): Card | null => s.discard[s.discard.length - 1] ?? null

export function isSet(cards: Card[]): boolean {
  return cards.length >= 3 && cards.length <= 4 && cards.every(c => c.rank === cards[0].rank)
}

export function isRun(cards: Card[]): boolean {
  if (cards.length < 3 || !cards.every(c => c.suit === cards[0].suit)) return false
  const r = cards.map(c => c.rank).sort((a, b) => a - b)
  return r.every((x, i) => i === 0 || x === r[i - 1] + 1)
}

export const isSpread = (cards: Card[]) => isSet(cards) || isRun(cards)

/** A spread kept in display order (runs low to high). */
const tidy = (cards: Card[]) => (isRun(cards) ? cards.slice().sort((a, b) => a.rank - b.rank) : cards.slice())

export const fits = (card: Card, spread: Spread) => isSpread([...spread.cards, card])

export function newTonkHand(players: number, rand: () => number, opts: { wins?: number[]; target?: number; leader?: number } = {}): TonkState {
  if (players < 2 || players > 4) throw new Error('Tonk takes 2 to 4 players')
  const deck = shuffle(newDeck(), rand)
  const hands: Card[][] = []
  for (let p = 0; p < players; p++) hands.push(deck.slice(p * TONK_HAND, (p + 1) * TONK_HAND))
  const stock = deck.slice(players * TONK_HAND)
  const up = stock.pop()!
  const leader = opts.leader ?? 0
  const s: TonkState = {
    players, hands, stock, discard: [up], spreads: [], turn: leader, stage: 'start', drawn: null, last: null,
    handWinner: null, how: null, earned: 0, wins: opts.wins ?? Array(players).fill(0), target: opts.target ?? TONK_TARGET, champion: null, leader,
  }
  // Tonk on the deal: 49 or 50 wins on the spot, checked from the leader around.
  for (let i = 0; i < players; i++) {
    const p = (leader + i) % players
    const t = handTotal(hands[p])
    if (t === 49 || t === 50) return finish(s, p, 'deal')
  }
  return s
}

export function nextTonkHand(s: TonkState, rand: () => number): TonkState {
  return newTonkHand(s.players, rand, { wins: s.wins, target: s.target, leader: (s.leader + 1) % s.players })
}

function finish(s: TonkState, winner: number, how: TonkEnd): TonkState {
  const earned = how === 'drop' || how === 'stock' ? 1 : 2
  const wins = s.wins.slice()
  wins[winner] += earned
  return { ...s, handWinner: winner, how, earned, wins, champion: wins[winner] >= s.target ? winner : null }
}

const live = (s: TonkState) => s.handWinner === null

/** Lowest hand, first seat from `from` on a tie. */
function lowest(s: TonkState, seats: number[]): number {
  let best = seats[0]
  for (const p of seats) if (handTotal(s.hands[p]) < handTotal(s.hands[best])) best = p
  return best
}

export function drawTonk(s: TonkState): TonkState {
  if (!live(s) || s.stage !== 'start' || !s.stock.length) return s
  const stock = s.stock.slice()
  const card = stock.pop()!
  const hands = s.hands.slice()
  hands[s.turn] = [...hands[s.turn], card]
  return { ...s, stock, hands, stage: 'play', drawn: card, last: { seat: s.turn, kind: 'draw', cards: [card] } }
}

export function takeTonk(s: TonkState): TonkState {
  if (!live(s) || s.stage !== 'start' || !s.discard.length) return s
  const discard = s.discard.slice()
  const card = discard.pop()!
  const hands = s.hands.slice()
  hands[s.turn] = [...hands[s.turn], card]
  return { ...s, discard, hands, stage: 'play', drawn: card, last: { seat: s.turn, kind: 'take', cards: [card] } }
}

export function dropTonk(s: TonkState): TonkState {
  if (!live(s) || s.stage !== 'start') return s
  const me = s.turn
  const mine = handTotal(s.hands[me])
  const others = Array.from({ length: s.players }, (_, i) => (me + 1 + i) % s.players).filter(p => p !== me)
  const low = lowest(s, others)
  const after = { ...s, last: { seat: me, kind: 'drop' as const, cards: s.hands[me] } }
  return handTotal(s.hands[low]) <= mine ? finish(after, low, 'caught') : finish(after, me, 'drop')
}

const without = (hand: Card[], idx: number[]) => hand.filter((_, i) => !idx.includes(i))
const outCheck = (s: TonkState) => (s.hands[s.turn].length === 0 ? finish(s, s.turn, 'tonk') : s)

/** Lay down the cards at these indexes as a new spread. */
export function spreadTonk(s: TonkState, idx: number[]): TonkState | null {
  if (!live(s) || s.stage !== 'play' || new Set(idx).size !== idx.length) return null
  const hand = s.hands[s.turn]
  if (idx.some(i => i < 0 || i >= hand.length)) return null
  const cards = idx.map(i => hand[i])
  if (!isSpread(cards)) return null
  const hands = s.hands.slice()
  hands[s.turn] = without(hand, idx)
  return outCheck({ ...s, hands, spreads: [...s.spreads, { owner: s.turn, cards: tidy(cards) }], last: { seat: s.turn, kind: 'spread', cards } })
}

/** Add one card from hand to a spread on the table. */
export function hitTonk(s: TonkState, i: number, spread: number): TonkState | null {
  if (!live(s) || s.stage !== 'play') return null
  const hand = s.hands[s.turn]
  const card = hand[i]
  const sp = s.spreads[spread]
  if (!card || !sp || !fits(card, sp)) return null
  const hands = s.hands.slice()
  hands[s.turn] = without(hand, [i])
  const spreads = s.spreads.slice()
  spreads[spread] = { ...sp, cards: tidy([...sp.cards, card]) }
  return outCheck({ ...s, hands, spreads, last: { seat: s.turn, kind: 'hit', cards: [card] } })
}

export function discardTonk(s: TonkState, i: number): TonkState | null {
  if (!live(s) || s.stage !== 'play') return null
  const hand = s.hands[s.turn]
  const card = hand[i]
  if (!card) return null
  const hands = s.hands.slice()
  hands[s.turn] = without(hand, [i])
  const next: TonkState = { ...s, hands, discard: [...s.discard, card], last: { seat: s.turn, kind: 'discard', cards: [card] }, drawn: null }
  if (!hands[s.turn].length) return finish(next, s.turn, 'tonk')
  if (!next.stock.length) {
    const all = Array.from({ length: s.players }, (_, k) => (s.turn + 1 + k) % s.players)
    return finish(next, lowest(next, all), 'stock')
  }
  return { ...next, turn: (s.turn + 1) % s.players, stage: 'start' }
}

// ─── computer player ──────────────────────────────────────────────────────

/** The biggest spread hiding in a hand, as indexes (empty if none). */
export function findSpread(hand: Card[]): number[] {
  let best: number[] = []
  const n = hand.length
  for (let mask = 1; mask < 1 << n; mask++) {
    const idx: number[] = []
    for (let i = 0; i < n; i++) if (mask & (1 << i)) idx.push(i)
    if (idx.length < 3 || idx.length <= best.length) continue
    if (isSpread(idx.map(i => hand[i]))) best = idx
  }
  return best
}

/** A card in hand that fits a spread on the table: [card index, spread index]. */
export function findHit(s: TonkState): [number, number] | null {
  const hand = s.hands[s.turn]
  for (let i = 0; i < hand.length; i++) for (let k = 0; k < s.spreads.length; k++) if (fits(hand[i], s.spreads[k])) return [i, k]
  return null
}

/** Cards that are halfway to a spread: a pair, or two close cards of one suit. */
function keepers(hand: Card[]): Set<number> {
  const keep = new Set<number>()
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    const a = hand[i], b = hand[j]
    if (a.rank === b.rank || (a.suit === b.suit && Math.abs(a.rank - b.rank) <= 2)) { keep.add(i); keep.add(j) }
  }
  return keep
}

export function botThrow(hand: Card[], level: TonkLevel): number {
  const keep = level === 'sharp' ? keepers(hand) : new Set<number>()
  let best = -1
  for (let i = 0; i < hand.length; i++) {
    if (keep.has(i) && keep.size < hand.length) continue
    if (best < 0 || cardValue(hand[i]) > cardValue(hand[best])) best = i
  }
  return best < 0 ? 0 : best
}

/** One computer step: drop, draw or take, then spread, hit and throw. */
export function botTonk(s: TonkState, level: TonkLevel): TonkState {
  if (!live(s)) return s
  const hand = s.hands[s.turn]
  if (s.stage === 'start') {
    const total = handTotal(hand)
    if (total <= (level === 'sharp' ? 8 : 5)) return dropTonk(s)
    const up = tonkTop(s)
    if (up && level === 'sharp') {
      const withUp = [...hand, up]
      const sp = findSpread(withUp)
      const helps = sp.includes(withUp.length - 1) || s.spreads.some(x => fits(up, x))
      if (helps) return takeTonk(s)
    }
    return s.stock.length ? drawTonk(s) : takeTonk(s)
  }
  const sp = findSpread(hand)
  if (sp.length) return spreadTonk(s, sp)!
  const hit = findHit(s)
  if (hit) return hitTonk(s, hit[0], hit[1])!
  return discardTonk(s, botThrow(hand, level))!
}
