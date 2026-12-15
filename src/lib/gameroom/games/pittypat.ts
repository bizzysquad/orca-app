// Pitty Pat: the Southern pairing game. Two to four players, five cards each,
// one card turned up to start the discard pile.
//
// On your turn, if you hold a card that matches the rank of the top discard
// you must pair it: both cards leave play. Otherwise draw from the stock, and
// if the drawn card matches the top discard it pairs right away. Then discard
// one card. The first player with an empty hand, by pairing or by throwing
// their last card, wins the hand.
// If the stock runs dry the discards under the top card are shuffled back in.
// Win hands to win the game: first to the target takes it.

import { newDeck, shuffle, type Card } from './cards.ts'

export type PittyStage = 'start' | 'discard'
export type PittyLevel = 'easy' | 'sharp'

export interface PittyAction {
  seat: number
  kind: 'pair' | 'draw' | 'drawpair' | 'discard'
  card: Card
}

export interface PittyState {
  players: number
  hands: Card[][]
  /** Pairs each player has laid down this hand. */
  pairs: [Card, Card][][]
  stock: Card[]
  /** Last card is the top. */
  discard: Card[]
  turn: number
  stage: PittyStage
  /** The card drawn this turn, so the screen can point it out. */
  drawn: Card | null
  last: PittyAction | null
  /** Seat that went out, or -1 for a washed hand (nobody could finish). */
  handWinner: number | null
  wins: number[]
  target: number
  champion: number | null
  /** Who starts this hand; moves one seat each hand. */
  leader: number
}

export const PITTY_HAND = 5
export const PITTY_TARGET = 3

const same = (a: Card, b: Card) => a.rank === b.rank && a.suit === b.suit
export const top = (s: PittyState): Card | null => s.discard[s.discard.length - 1] ?? null

export function newPittyHand(players: number, rand: () => number, opts: { wins?: number[]; target?: number; leader?: number } = {}): PittyState {
  if (players < 2 || players > 4) throw new Error('Pitty Pat takes 2 to 4 players')
  const deck = shuffle(newDeck(), rand)
  const hands: Card[][] = []
  for (let p = 0; p < players; p++) hands.push(deck.slice(p * PITTY_HAND, (p + 1) * PITTY_HAND))
  const rest = deck.slice(players * PITTY_HAND)
  const up = rest.pop()!
  const leader = opts.leader ?? 0
  return {
    players,
    hands,
    pairs: hands.map(() => []),
    stock: rest,
    discard: [up],
    turn: leader,
    stage: 'start',
    drawn: null,
    last: null,
    handWinner: null,
    wins: opts.wins?.slice() ?? hands.map(() => 0),
    target: opts.target ?? PITTY_TARGET,
    champion: null,
    leader,
  }
}

/** Hand indexes of cards that pair with the top discard. */
export function pairable(s: PittyState, seat = s.turn): number[] {
  const t = top(s)
  if (!t || s.handWinner !== null) return []
  const out: number[] = []
  s.hands[seat].forEach((c, i) => { if (c.rank === t.rank) out.push(i) })
  return out
}

/** What the player to move has to do now. */
export function pittyNeed(s: PittyState): 'pair' | 'draw' | 'discard' | 'done' {
  if (s.handWinner !== null) return 'done'
  if (s.stage === 'discard') return 'discard'
  return pairable(s).length ? 'pair' : 'draw'
}

function endHand(s: PittyState, winner: number): PittyState {
  const wins = s.wins.slice()
  if (winner >= 0) wins[winner]++
  const champion = winner >= 0 && wins[winner] >= s.target ? winner : null
  return { ...s, handWinner: winner, wins, champion }
}

function layPair(s: PittyState, handIndex: number, kind: 'pair' | 'drawpair'): PittyState {
  const seat = s.turn
  const hand = s.hands[seat].slice()
  const [mine] = hand.splice(handIndex, 1)
  const discard = s.discard.slice()
  const theirs = discard.pop()!
  const hands = s.hands.slice(); hands[seat] = hand
  const pairs = s.pairs.slice(); pairs[seat] = [...pairs[seat], [theirs, mine]]
  const next: PittyState = { ...s, hands, pairs, discard, stage: 'discard', last: { seat, kind, card: mine } }
  return hand.length === 0 ? endHand(next, seat) : next
}

/** Pair a card from hand with the top discard. */
export function pairUp(s: PittyState, handIndex: number): PittyState {
  if (s.stage !== 'start' || !pairable(s).includes(handIndex)) throw new Error('No pair there')
  return layPair(s, handIndex, 'pair')
}

/** Draw from the stock (only when nothing in hand pairs). A drawn match pairs itself. */
export function drawCard(s: PittyState, rand: () => number = Math.random): PittyState {
  if (s.stage !== 'start' || s.handWinner !== null || pairable(s).length) throw new Error('Cannot draw now')
  let stock = s.stock.slice()
  let discard = s.discard
  if (!stock.length) {
    // Shuffle everything under the top discard back into the stock.
    const t = discard[discard.length - 1]
    stock = shuffle(discard.slice(0, -1), rand)
    discard = t ? [t] : []
  }
  if (!stock.length) {
    // Nothing left anywhere: the lightest hand takes it, a tie washes it.
    const sizes = s.hands.map(h => h.length)
    const low = Math.min(...sizes)
    const leaders = sizes.flatMap((n, i) => (n === low ? [i] : []))
    return endHand({ ...s, stock, discard }, leaders.length === 1 ? leaders[0] : -1)
  }
  const card = stock.pop()!
  const seat = s.turn
  const hands = s.hands.slice(); hands[seat] = [...hands[seat], card]
  const t = discard[discard.length - 1]
  const drew: PittyState = { ...s, hands, stock, discard, drawn: card, stage: 'discard', last: { seat, kind: 'draw', card } }
  if (t && t.rank === card.rank) return layPair({ ...drew, stage: 'start' }, hands[seat].length - 1, 'drawpair')
  return drew
}

/** Throw a card from hand onto the discard pile and pass the turn. */
export function discardCard(s: PittyState, handIndex: number): PittyState {
  if (s.stage !== 'discard' || s.handWinner !== null) throw new Error('Not time to discard')
  const seat = s.turn
  const hand = s.hands[seat].slice()
  if (handIndex < 0 || handIndex >= hand.length) throw new Error('No card there')
  const [card] = hand.splice(handIndex, 1)
  const hands = s.hands.slice(); hands[seat] = hand
  const next: PittyState = {
    ...s, hands,
    discard: [...s.discard, card],
    turn: (seat + 1) % s.players,
    stage: 'start',
    drawn: null,
    last: { seat, kind: 'discard', card },
  }
  // Throwing your last card also empties your hand: that wins it.
  return hand.length === 0 ? endHand({ ...next, turn: seat }, seat) : next
}

export function nextPittyHand(s: PittyState, rand: () => number): PittyState {
  const leader = (s.leader + 1) % s.players
  return newPittyHand(s.players, rand, { wins: s.wins, target: s.target, leader })
}

/**
 * Copies of a rank the seat cannot account for: not in its own hand, not in
 * any laid pair and not in the discard pile. Those are the ones other players
 * might be holding.
 */
export function unseen(s: PittyState, seat: number, rank: number): number {
  let known = 0
  for (const c of s.hands[seat]) if (c.rank === rank) known++
  for (const row of s.pairs) for (const [a, b] of row) { if (a.rank === rank) known++; if (b.rank === rank) known++ }
  for (const c of s.discard) if (c.rank === rank) known++
  return 4 - known
}

/**
 * Which card the computer throws. Easy throws at random. Sharp counts cards:
 * it throws the rank the rest of the table is least likely to hold, so the
 * next player can't pair it, and keeps ranks with live copies out there that
 * someone may have to throw later.
 */
export function botDiscard(s: PittyState, level: PittyLevel, rand: () => number = Math.random): number {
  const hand = s.hands[s.turn]
  if (level === 'easy') return Math.floor(rand() * hand.length)
  let best = 0
  let low = Infinity
  hand.forEach((c, i) => {
    // A fresh draw the table has not seen yet gets no special treatment.
    const n = unseen(s, s.turn, c.rank) + rand() * 0.5
    if (n < low) { low = n; best = i }
  })
  return best
}

/** One full computer step: pair, draw or discard. */
export function botStep(s: PittyState, level: PittyLevel, rand: () => number = Math.random): PittyState {
  const need = pittyNeed(s)
  if (need === 'pair') return pairUp(s, pairable(s)[0])
  if (need === 'draw') return drawCard(s, rand)
  if (need === 'discard') return discardCard(s, botDiscard(s, level, rand))
  return s
}

/** Every card in play is accounted for exactly once (used by tests). */
export function cardCount(s: PittyState): number {
  const all: Card[] = [...s.stock, ...s.discard, ...s.hands.flat(), ...s.pairs.flat(2)]
  const unique = all.filter((c, i) => all.findIndex(d => same(c, d)) === i)
  return unique.length === all.length ? all.length : -1
}
