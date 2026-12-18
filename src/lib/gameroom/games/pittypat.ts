// Pitty Pat: the Southern pairing game. Two to four players, five cards each,
// one card turned up to start the discard pile.
//
// Any two cards of the same rank make a pair, whatever the suit, and every 2
// is wild: a 2 pairs with any card.
// On your turn you can lay down any pairs you hold. If you hold a card of the
// same rank as the top discard you must pair it (a 2 on top matches anything,
// and you may use your own 2 on the top card if you like). Otherwise draw
// from the stock (pluck). A plucked card of the same rank as the top discard
// pairs right away. Pluck a 2 and it goes to your hand, where it pairs with any
// card you hold. Then discard one card. The first player with an empty hand, by pairing or by throwing
// their last card, wins the hand.
// If the stock runs dry the discards under the top card are shuffled back in.
// Win hands to win the game: first to the target takes it.

import { newDeck, shuffle, type Card } from './cards.ts'

export type PittyStage = 'start' | 'discard'
export type PittyLevel = 'easy' | 'sharp'

export interface PittyAction {
  seat: number
  kind: 'pair' | 'draw' | 'drawpair' | 'discard' | 'handpair'
  card: Card
  /** The other card of a pair laid from hand. */
  with?: Card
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

export const WILD = 2
/** Two cards pair when the ranks match or either one is a 2. */
export const matches = (a: Card, b: Card) => a.rank === b.rank || a.rank === WILD || b.rank === WILD

/** Hand indexes of cards that pair with the top discard (2s included). */
export function pairable(s: PittyState, seat = s.turn): number[] {
  const t = top(s)
  if (!t || s.handWinner !== null) return []
  const out: number[] = []
  s.hands[seat].forEach((c, i) => { if (matches(c, t)) out.push(i) })
  return out
}

/** Hand indexes that must pair the top card: a true rank match, or anything when a 2 is on top. */
export function mustPair(s: PittyState, seat = s.turn): number[] {
  const t = top(s)
  if (!t || s.handWinner !== null) return []
  const out: number[] = []
  s.hands[seat].forEach((c, i) => { if (c.rank === t.rank || t.rank === WILD) out.push(i) })
  return out
}

/** Pairs sitting in a hand, as index pairs. Natural pairs first, then a 2 with the highest other card. */
export function handPairs(hand: Card[]): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    if (hand[i].rank === hand[j].rank) out.push([i, j])
  }
  const wild = (k: number) => hand[k].rank === WILD
  const withTwo: [number, number][] = []
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    if (hand[i].rank !== hand[j].rank && (wild(i) || wild(j))) withTwo.push([i, j])
  }
  const other = ([i, j]: [number, number]) => hand[wild(i) ? j : i].rank
  return [...out, ...withTwo.sort((x, y) => other(y) - other(x))]
}

/** What the player to move has to do now. */
export function pittyNeed(s: PittyState): 'pair' | 'draw' | 'discard' | 'done' {
  if (s.handWinner !== null) return 'done'
  if (s.stage === 'discard') return 'discard'
  return mustPair(s).length ? 'pair' : 'draw'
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

/** Lay down two cards from your own hand as a pair, any time on your turn. */
export function dropPair(s: PittyState, i: number, j: number): PittyState {
  if (s.handWinner !== null) throw new Error('This hand is over')
  const seat = s.turn
  const hand = s.hands[seat]
  if (i === j || !hand[i] || !hand[j] || !matches(hand[i], hand[j])) throw new Error('Those two do not pair')
  const a = hand[i], b = hand[j]
  const rest = hand.filter((_, k) => k !== i && k !== j)
  const hands = s.hands.slice(); hands[seat] = rest
  const pairs = s.pairs.slice(); pairs[seat] = [...pairs[seat], [a, b]]
  const next: PittyState = { ...s, hands, pairs, last: { seat, kind: 'handpair', card: a, with: b } }
  return rest.length === 0 ? endHand(next, seat) : next
}

/** Pair a card from hand with the top discard. */
export function pairUp(s: PittyState, handIndex: number): PittyState {
  if (s.stage !== 'start' || !pairable(s).includes(handIndex)) throw new Error('No pair there')
  return layPair(s, handIndex, 'pair')
}

/** Draw from the stock (only when nothing in hand pairs). A drawn match pairs itself. */
export function drawCard(s: PittyState, rand: () => number = Math.random): PittyState {
  if (s.stage !== 'start' || s.handWinner !== null || mustPair(s).length) throw new Error('Cannot draw now')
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
    // Never hand the next player a wild 2 if anything else can go.
    // A fresh draw the table has not seen yet gets no special treatment.
    const n = (c.rank === WILD ? 100 : unseen(s, s.turn, c.rank)) + rand() * 0.5
    if (n < low) { low = n; best = i }
  })
  return best
}

/** One full computer step: lay a pair from hand, pair the top, draw or discard. */
export function botStep(s: PittyState, level: PittyLevel, rand: () => number = Math.random): PittyState {
  if (s.handWinner !== null) return s
  const hand = s.hands[s.turn]
  // Lay down whatever pairs up, natural pairs first, then a 2 with the
  // highest card left (handPairs orders them that way).
  const own = handPairs(hand)
  if (own.length) return dropPair(s, own[0][0], own[0][1])
  const need = pittyNeed(s)
  if (need === 'pair') {
    const forced = mustPair(s)
    return pairUp(s, forced.find(i => hand[i].rank !== WILD) ?? forced[0])
  }
  if (need === 'draw' && pairable(s).length && (level === 'easy' || hand.length === 1)) return pairUp(s, pairable(s)[0])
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
