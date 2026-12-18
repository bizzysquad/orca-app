// Blackjack against the dealer with a stack of points. Points only, never money.
//
// Six deck shoe, reshuffled when it runs low. Dealer stands on all 17s and
// peeks for blackjack. Blackjack pays 3 to 2, other wins even money.
// Double down on any first two cards. Split a pair once; split aces get one
// card each. Run the stack to zero and the session is over.

import { newDeck, shuffle, type Card } from './cards.ts'

export type BjPhase = 'bet' | 'player' | 'done'
export type BjOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust'

export interface BjHand {
  cards: Card[]
  bet: number
  done: boolean
  doubled: boolean
  /** From a split: 21 here is not a blackjack. */
  split: boolean
  outcome: BjOutcome | null
}

export interface BjState {
  stack: number
  shoe: Card[]
  phase: BjPhase
  hands: BjHand[]
  active: number
  dealer: Card[]
  /** Net points the last round won or lost. */
  net: number
  best: number
  rounds: number
}

export const BJ_START = 1000
export const BJ_BETS = [10, 25, 50, 100] as const
const DECKS = 6
const RESHUFFLE_AT = 52

export function newShoe(rand: () => number): Card[] {
  return shuffle(Array.from({ length: DECKS }, newDeck).flat(), rand)
}

export function newBlackjack(rand: () => number, stack = BJ_START): BjState {
  return { stack, shoe: newShoe(rand), phase: 'bet', hands: [], active: 0, dealer: [], net: 0, best: stack, rounds: 0 }
}

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0
  let aces = 0
  for (const c of cards) {
    if (c.rank === 1) { aces++; total += 1 } else total += c.rank >= 10 ? 10 : c.rank
  }
  const soft = aces > 0 && total + 10 <= 21
  return { total: soft ? total + 10 : total, soft }
}

export const isBlackjack = (cards: Card[]) => cards.length === 2 && handValue(cards).total === 21
const tenValue = (c: Card) => (c.rank >= 10 ? 10 : c.rank)

export const bjBroke = (s: BjState) => s.stack <= 0 && s.phase !== 'player'

function take(shoe: Card[]): [Card, Card[]] {
  const rest = shoe.slice()
  return [rest.pop()!, rest]
}

/** Put points down and deal. */
export function bjDeal(s: BjState, bet: number, rand: () => number): BjState | null {
  if (s.phase === 'player' || !Number.isInteger(bet) || bet <= 0 || bet > s.stack) return null
  let shoe = s.shoe.length < RESHUFFLE_AT ? newShoe(rand) : s.shoe
  const draw = () => { const [c, rest] = take(shoe); shoe = rest; return c }
  const p1 = draw(), d1 = draw(), p2 = draw(), d2 = draw()
  const hand: BjHand = { cards: [p1, p2], bet, done: false, doubled: false, split: false, outcome: null }
  const next: BjState = { ...s, shoe, stack: s.stack - bet, phase: 'player', hands: [hand], active: 0, dealer: [d1, d2], net: 0, rounds: s.rounds + 1 }
  // Naturals end the round at once (the dealer peeks).
  if (isBlackjack(next.dealer) || isBlackjack(hand.cards)) return settle({ ...next, hands: [{ ...hand, done: true }] })
  return next
}

/** Moves the player can make right now. */
export function bjMoves(s: BjState): { hit: boolean; stand: boolean; double: boolean; split: boolean } {
  const h = s.hands[s.active]
  if (s.phase !== 'player' || !h || h.done) return { hit: false, stand: false, double: false, split: false }
  const two = h.cards.length === 2
  return {
    hit: true,
    stand: true,
    double: two && s.stack >= h.bet,
    split: two && s.hands.length === 1 && tenValue(h.cards[0]) === tenValue(h.cards[1]) && s.stack >= h.bet,
  }
}

function withHand(s: BjState, h: BjHand): BjState {
  const hands = s.hands.slice()
  hands[s.active] = h
  return { ...s, hands }
}

/** Move to the next unfinished hand, or let the dealer play. */
function advance(s: BjState): BjState {
  const next = s.hands.findIndex(h => !h.done)
  if (next >= 0) return { ...s, active: next }
  return dealerPlays(s)
}

export function bjHit(s: BjState): BjState {
  if (!bjMoves(s).hit) return s
  const [c, shoe] = take(s.shoe)
  const h = s.hands[s.active]
  const cards = [...h.cards, c]
  const total = handValue(cards).total
  return advance(withHand({ ...s, shoe }, { ...h, cards, done: total >= 21 }))
}

export function bjStand(s: BjState): BjState {
  if (!bjMoves(s).stand) return s
  return advance(withHand(s, { ...s.hands[s.active], done: true }))
}

export function bjDouble(s: BjState): BjState {
  if (!bjMoves(s).double) return s
  const h = s.hands[s.active]
  const [c, shoe] = take(s.shoe)
  return advance(withHand({ ...s, shoe, stack: s.stack - h.bet }, { ...h, cards: [...h.cards, c], bet: h.bet * 2, doubled: true, done: true }))
}

export function bjSplit(s: BjState): BjState {
  if (!bjMoves(s).split) return s
  const h = s.hands[0]
  let shoe = s.shoe
  const draw = () => { const [c, rest] = take(shoe); shoe = rest; return c }
  const aces = h.cards[0].rank === 1
  const a: BjHand = { cards: [h.cards[0], draw()], bet: h.bet, done: aces, doubled: false, split: true, outcome: null }
  const b: BjHand = { cards: [h.cards[1], draw()], bet: h.bet, done: aces, doubled: false, split: true, outcome: null }
  for (const x of [a, b]) if (handValue(x.cards).total === 21) x.done = true
  return advance({ ...s, shoe, stack: s.stack - h.bet, hands: [a, b], active: 0 })
}

function dealerPlays(s: BjState): BjState {
  // Every hand busted: the dealer does not need to draw.
  if (s.hands.every(h => handValue(h.cards).total > 21)) return settle(s)
  let shoe = s.shoe
  const dealer = s.dealer.slice()
  while (handValue(dealer).total < 17) {
    const [c, rest] = take(shoe)
    shoe = rest
    dealer.push(c)
  }
  return settle({ ...s, shoe, dealer })
}

function settle(s: BjState): BjState {
  const d = handValue(s.dealer).total
  const dealerBj = isBlackjack(s.dealer)
  let stack = s.stack
  let net = 0
  const hands = s.hands.map(h => {
    const p = handValue(h.cards).total
    const natural = !h.split && isBlackjack(h.cards)
    let outcome: BjOutcome
    if (natural && dealerBj) outcome = 'push'
    else if (natural) outcome = 'blackjack'
    else if (dealerBj) outcome = 'lose'
    else if (p > 21) outcome = 'bust'
    else if (d > 21 || p > d) outcome = 'win'
    else if (p === d) outcome = 'push'
    else outcome = 'lose'
    const back = outcome === 'blackjack' ? h.bet + Math.floor(h.bet * 1.5) : outcome === 'win' ? h.bet * 2 : outcome === 'push' ? h.bet : 0
    stack += back
    net += back - h.bet
    return { ...h, done: true, outcome }
  })
  return { ...s, hands, stack, net, phase: 'done', best: Math.max(s.best, stack) }
}
