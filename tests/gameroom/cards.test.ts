import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardId, newDeck, shuffle, type Card } from '../../src/lib/gameroom/games/cards.ts'
import {
  botDiscard, botStep, cardCount, discardCard, drawCard, dropPair, handPairs, mustPair, newPittyHand, nextPittyHand, pairable, pairUp, pittyNeed, top, unseen,
  type PittyState,
} from '../../src/lib/gameroom/games/pittypat.ts'
import {
  allMoves, apply, canFinish, deal, drawStock, finishSteps, hint, legal, stuck, targetsFor, timeBonus, type SolState,
} from '../../src/lib/gameroom/games/solitaire.ts'

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}
const c = (rank: number, suit: Card['suit']): Card => ({ rank: rank as Card['rank'], suit })

// ─── deck ───────────────────────────────────────────────────────────────────

test('deck: 52 unique cards, shuffle keeps them all and leaves the input alone', () => {
  const d = newDeck()
  assert.equal(new Set(d.map(cardId)).size, 52)
  const s = shuffle(d, seeded(4))
  assert.equal(new Set(s.map(cardId)).size, 52)
  assert.notDeepEqual(s, d)
  assert.equal(cardId(d[0]), '1s')
})

// ─── pitty pat ──────────────────────────────────────────────────────────────

test('pitty pat: deals five each, one card up, every card accounted for', () => {
  for (const n of [2, 3, 4]) {
    const s = newPittyHand(n, seeded(n))
    assert.equal(s.hands.length, n)
    assert.ok(s.hands.every(h => h.length === 5))
    assert.equal(s.discard.length, 1)
    assert.equal(cardCount(s), 52)
  }
  assert.throws(() => newPittyHand(5, Math.random))
})

function rigged(): PittyState {
  const s = newPittyHand(2, seeded(1))
  return {
    ...s,
    hands: [[c(7, 'h'), c(2, 's'), c(9, 'd'), c(11, 'c'), c(4, 'h')], [c(3, 's'), c(5, 'd'), c(6, 'c'), c(8, 'h'), c(10, 's')]],
    discard: [c(7, 's')],
    stock: [c(12, 'd'), c(13, 'h'), c(9, 'h')],
  }
}

test('pitty pat: a match in hand must pair, then you discard', () => {
  let s = rigged()
  assert.deepEqual(pairable(s), [0, 1], 'the 7 matches, and the wild 2 could too')
  assert.deepEqual(mustPair(s), [0])
  assert.equal(pittyNeed(s), 'pair')
  assert.throws(() => drawCard(s), 'cannot draw while holding a pair')
  s = pairUp(s, 0)
  assert.equal(s.hands[0].length, 4)
  assert.equal(s.pairs[0].length, 1)
  assert.equal(s.discard.length, 0)
  assert.equal(pittyNeed(s), 'discard')
  s = discardCard(s, 0)
  assert.equal(s.turn, 1)
  assert.equal(top(s)!.rank, 2)
  assert.equal(s.hands[0].length, 3)
})

test('pitty pat: drawing a match pairs it on the spot; a miss means discard', () => {
  let s = { ...rigged(), discard: [c(9, 's')], hands: [[c(2, 's'), c(3, 'd'), c(4, 'c'), c(5, 'h'), c(6, 's')], rigged().hands[1]] as Card[][] }
  s = drawCard(s) // draws the 9 of hearts, top is the 9 of spades
  assert.equal(s.last!.kind, 'drawpair')
  assert.equal(s.hands[0].length, 5)
  assert.equal(s.pairs[0].length, 1)
  assert.equal(pittyNeed(s), 'discard')
  s = discardCard(s, 2)
  s = drawCard(s) // seat 1 draws the king, top is the 4
  assert.equal(s.last!.kind, 'draw')
  assert.equal(s.hands[1].length, 6)
  assert.equal(pittyNeed(s), 'discard')
})

test('pitty pat: 2s are wild and any pair in hand can go down', () => {
  const base = rigged()
  assert.deepEqual(handPairs([c(7, 'h'), c(7, 'c'), c(9, 'd')]), [[0, 1]], 'any suits pair')
  assert.deepEqual(handPairs([c(2, 's'), c(9, 'd')]), [[0, 1]], 'a 2 pairs with anything')
  // Lay a pair from hand on your turn.
  let s: PittyState = { ...base, hands: [[c(10, 'h'), c(10, 'c'), c(4, 'd')], base.hands[1]], discard: [c(8, 'c')] }
  s = dropPair(s, 0, 1)
  assert.equal(s.pairs[0].length, 1)
  assert.deepEqual(s.hands[0], [c(4, 'd')])
  assert.equal(s.turn, 0, 'still your turn')
  assert.throws(() => dropPair({ ...s, hands: [[c(4, 'd'), c(5, 'd')], base.hands[1]] }, 0, 1))
  // A 2 on top must be paired with anything.
  s = { ...base, hands: [[c(13, 'h'), c(4, 'd')], base.hands[1]], discard: [c(2, 'c')] }
  assert.equal(pittyNeed(s), 'pair')
  // Your own 2 can take the top card, but you are not forced to use it.
  s = { ...base, hands: [[c(2, 'h'), c(4, 'd')], base.hands[1]], discard: [c(13, 'c')], stock: [c(9, 'h')] }
  assert.equal(pittyNeed(s), 'draw')
  assert.deepEqual(pairable(s), [0])
  s = pairUp(s, 0)
  assert.equal(s.pairs[0].length, 1)
  // A plucked 2 goes to your hand, where it pairs with any card you hold.
  s = drawCard({ ...base, hands: [[c(4, 'd'), c(6, 's')], base.hands[1]], discard: [c(13, 'c')], stock: [c(2, 'd')] })
  assert.equal(s.last!.kind, 'draw')
  assert.equal(pittyNeed(s), 'discard')
  assert.equal(handPairs(s.hands[0]).length, 2, 'the 2 can pair the 4 or the 6')
  s = dropPair(s, 1, 2)
  assert.deepEqual(s.hands[0], [c(4, 'd')])
  // Laying down your last pair wins the hand.
  s = dropPair({ ...base, hands: [[c(2, 'h'), c(12, 'd')], base.hands[1]] }, 0, 1)
  assert.equal(s.handWinner, 0)
})

test('pitty pat: pairing or throwing your last card wins the hand, wins add up to a champion', () => {
  let s: PittyState = { ...rigged(), hands: [[c(7, 'h')], [c(3, 's'), c(5, 'd')]], target: 2, wins: [1, 0] }
  s = pairUp(s, 0)
  assert.equal(s.handWinner, 0)
  assert.equal(s.champion, 0)
  assert.equal(pittyNeed(s), 'done')

  let t: PittyState = { ...rigged(), hands: [[c(2, 'h')], [c(3, 's')]], discard: [c(9, 's')], stock: [c(9, 'h')] }
  t = drawCard(t) // pairs the drawn nine, one card left to throw
  t = discardCard(t, 0)
  assert.equal(t.handWinner, 0)
  assert.equal(t.wins[0], 1)
  assert.equal(t.champion, null)

  const n = nextPittyHand(t, seeded(9))
  assert.equal(n.leader, 1)
  assert.equal(n.turn, 1)
  assert.deepEqual(n.wins, [1, 0])
})

test('pitty pat: an empty stock reshuffles the discards under the top card', () => {
  let s: PittyState = { ...rigged(), hands: [[c(2, 's'), c(3, 'd')], [c(4, 'c')]], stock: [], discard: [c(12, 'h'), c(13, 'c'), c(10, 'd')] }
  s = drawCard(s, seeded(3))
  assert.equal(s.discard.length, 1)
  assert.equal(top(s)!.rank, 10)
  assert.equal(s.stock.length, 1)
  assert.equal(s.hands[0].length, 3)
})

test('pitty pat: the sharp computer throws the rank nobody else can hold', () => {
  const s: PittyState = {
    ...rigged(), stage: 'discard',
    hands: [[c(5, 'h'), c(8, 'c')], [c(2, 'c')]],
    pairs: [[[c(8, 's'), c(8, 'd')]], []],
    discard: [c(8, 'h'), c(3, 'c')],
  }
  // Every other eight is visible, so the eight is the safe throw.
  assert.equal(unseen(s, 0, 8), 0)
  assert.equal(unseen(s, 0, 5), 3)
  for (let i = 0; i < 10; i++) assert.equal(botDiscard(s, 'sharp', seeded(i)), 1)
})

test('pitty pat: computers play whole games to a finish without losing a card', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rand = seeded(seed)
    let s = newPittyHand(2 + (seed % 3), rand, { target: 2 })
    let steps = 0
    while (s.champion === null && steps < 20000) {
      if (s.handWinner !== null) s = nextPittyHand(s, rand)
      else s = botStep(s, seed % 2 ? 'sharp' : 'easy', rand)
      assert.equal(cardCount(s), 52)
      steps++
    }
    assert.notEqual(s.champion, null, `seed ${seed} never finished`)
  }
})

// ─── solitaire ──────────────────────────────────────────────────────────────

test('solitaire: the deal is 1 to 7 cards per column, top card up, 24 in the stock', () => {
  const s = deal(seeded(7))
  s.tab.forEach((col, i) => { assert.equal(col.down.length, i); assert.equal(col.up.length, 1) })
  assert.equal(s.stock.length, 24)
  const all = [...s.stock, ...s.tab.flatMap(col => [...col.down, ...col.up])]
  assert.equal(new Set(all.map(cardId)).size, 52)
})

function blank(): SolState {
  return { ...deal(seeded(1)), stock: [], waste: [], found: [[], [], [], []], tab: Array.from({ length: 7 }, () => ({ down: [], up: [] })), score: 0, moves: 0 }
}

test('solitaire: builds down in alternating colors, kings only on empty columns', () => {
  const s = blank()
  s.tab[0] = { down: [c(2, 'c')], up: [c(9, 's')] }
  s.tab[1] = { down: [], up: [c(8, 'h')] }
  s.tab[2] = { down: [], up: [c(8, 'c')] }
  s.tab[3] = { down: [c(4, 'd')], up: [c(13, 'd')] }
  assert.ok(legal(s, { src: { pile: 'tab', col: 1, at: 0 }, dst: { pile: 'tab', col: 0 } }))
  assert.ok(!legal(s, { src: { pile: 'tab', col: 2, at: 0 }, dst: { pile: 'tab', col: 0 } }), 'same color')
  assert.ok(legal(s, { src: { pile: 'tab', col: 3, at: 0 }, dst: { pile: 'tab', col: 4 } }), 'king to empty')
  assert.ok(!legal(s, { src: { pile: 'tab', col: 1, at: 0 }, dst: { pile: 'tab', col: 4 } }), 'only kings on empty')

  const after = apply(s, { src: { pile: 'tab', col: 3, at: 0 }, dst: { pile: 'tab', col: 4 } })
  assert.deepEqual(after.tab[3].up, [c(4, 'd')], 'the card underneath turns over')
  assert.equal(after.score, 5)
  assert.equal(after.moves, 1)
})

test('solitaire: foundations go up by suit from the ace, and taps find the best spot', () => {
  const s = blank()
  s.waste = [c(1, 'h')]
  s.tab[0] = { down: [], up: [c(2, 'h')] }
  s.tab[1] = { down: [], up: [c(3, 's')] }
  assert.deepEqual(targetsFor(s, { pile: 'waste' }), [{ pile: 'found' }])
  let t = apply(s, { src: { pile: 'waste' }, dst: { pile: 'found' } })
  assert.equal(t.score, 10)
  // The two of hearts could go home or onto the black three: home comes first.
  assert.deepEqual(targetsFor(t, { pile: 'tab', col: 0, at: 0 }), [{ pile: 'found' }, { pile: 'tab', col: 1 }])
  t = apply(t, { src: { pile: 'tab', col: 0, at: 0 }, dst: { pile: 'found' } })
  assert.equal(t.found[1].length, 2)
  assert.ok(!legal(t, { src: { pile: 'found', f: 1 }, dst: { pile: 'found' } }))
})

test('solitaire: the stock deals by ones or threes and turns back over', () => {
  let s = deal(seeded(2), 3)
  s = drawStock(s)
  assert.equal(s.waste.length, 3)
  assert.equal(s.stock.length, 21)
  for (let i = 0; i < 7; i++) s = drawStock(s)
  assert.equal(s.stock.length, 0)
  s = drawStock(s)
  assert.equal(s.waste.length, 0)
  assert.equal(s.stock.length, 24)
  assert.equal(s.recycles, 1)

  let one = { ...deal(seeded(2), 1), score: 50 }
  for (let i = 0; i < 25; i++) one = drawStock(one)
  assert.equal(one.score, 30, 'turning the deck in draw one costs points')
})

test('solitaire: hints prefer foundations and reveals, say draw when only the stock helps', () => {
  const s = blank()
  s.tab[0] = { down: [c(5, 'c')], up: [c(1, 's')] }
  s.tab[1] = { down: [], up: [c(9, 'h')] }
  s.stock = [c(4, 'd')]
  const h = hint(s)
  assert.ok(h && h !== 'draw')
  assert.deepEqual(h, { src: { pile: 'tab', col: 0, at: 0 }, dst: { pile: 'found' } })

  const only = blank()
  only.tab[0] = { down: [c(5, 'c')], up: [c(9, 'h')] }
  only.stock = [c(8, 's')]
  assert.equal(hint(only), 'draw')
  assert.equal(stuck(only), false, 'the eight of spades in the stock can go on the nine')

  const dead = blank()
  dead.tab[0] = { down: [c(5, 'c')], up: [c(9, 'h')] }
  dead.stock = [c(4, 'h')]
  assert.equal(stuck(dead), true)
  assert.equal(hint(dead), null)
})

test('solitaire: a fully turned table finishes itself and the win is flagged', () => {
  const order: Card['suit'][] = ['s', 'h', 'd', 'c']
  // Every card face up, one suit per column, kings at the bottom.
  const solved = blank()
  for (let col = 0; col < 4; col++) for (let r = 13; r >= 1; r--) solved.tab[col].up.push(c(r, order[col]))
  solved.stock = []
  assert.equal(canFinish(solved), true)
  const steps = finishSteps(solved)!
  assert.equal(steps.length, 52)
  assert.equal(steps[steps.length - 1].won, true)
  assert.equal(allMoves(steps[steps.length - 1]).length, 0)
  assert.equal(timeBonus(60), 1080)
  assert.equal(timeBonus(5000), 0)
})

test('solitaire: following hints never breaks the deck and often wins', () => {
  let wins = 0
  for (let seed = 1; seed <= 40; seed++) {
    let s = deal(seeded(seed), 1)
    for (let i = 0; i < 1500 && !s.won; i++) {
      if (canFinish(s)) { s = finishSteps(s)!.pop()!; break }
      const h = hint(s)
      if (h === null) break
      s = h === 'draw' ? drawStock(s) : apply(s, h)
      const all = [...s.stock, ...s.waste, ...s.found.flat(), ...s.tab.flatMap(col => [...col.down, ...col.up])]
      assert.equal(new Set(all.map(cardId)).size, 52)
      assert.equal(all.length, 52)
    }
    if (s.won) wins++
  }
  assert.ok(wins >= 3, `hints won ${wins} of 40`)
})

// ─── tonk ───────────────────────────────────────────────────────────────────

import {
  botTonk, cardValue, discardTonk, drawTonk, dropTonk, findSpread, handTotal, hitTonk, isRun, isSet, newTonkHand, spreadTonk, takeTonk,
  type TonkState,
} from '../../src/lib/gameroom/games/tonk.ts'

const tonkTable = (hands: Card[][], extra: Partial<TonkState> = {}): TonkState => ({
  players: hands.length, hands, stock: [c(2, 'c'), c(3, 'c'), c(4, 'c')], discard: [c(9, 'h')], spreads: [], turn: 0, stage: 'start',
  drawn: null, last: null, handWinner: null, how: null, earned: 0, wins: hands.map(() => 0), target: 5, champion: null, leader: 0, ...extra,
})

test('tonk: values and spreads', () => {
  assert.equal(cardValue(c(13, 's')), 10)
  assert.equal(cardValue(c(1, 's')), 1)
  assert.equal(handTotal([c(1, 's'), c(10, 'h'), c(12, 'd')]), 21)
  assert.ok(isSet([c(7, 's'), c(7, 'h'), c(7, 'd')]))
  assert.ok(!isSet([c(7, 's'), c(7, 'h')]))
  assert.ok(isRun([c(3, 'h'), c(1, 'h'), c(2, 'h')]), 'ace plays low')
  assert.ok(!isRun([c(12, 'h'), c(13, 'h'), c(1, 'h')]), 'ace does not wrap')
  assert.ok(!isRun([c(3, 'h'), c(4, 'h'), c(5, 's')]))
  assert.deepEqual(findSpread([c(9, 's'), c(4, 'd'), c(9, 'h'), c(2, 'c'), c(9, 'c')]), [0, 2, 4])
})

test('tonk: every deal is legal and a 49 or 50 wins on the deal', () => {
  for (let seed = 1; seed < 200; seed++) {
    const s = newTonkHand(3, seeded(seed))
    const seen = new Set([...s.hands.flat(), ...s.stock, ...s.discard].map(cardId))
    assert.equal(seen.size, 52)
    if (s.how === 'deal') {
      const t = handTotal(s.hands[s.handWinner!])
      assert.ok(t === 49 || t === 50)
      assert.equal(s.wins[s.handWinner!], 2)
    }
  }
})

test('tonk: draw, spread, hit, throw and Tonk out', () => {
  let s = tonkTable([[c(5, 's'), c(5, 'h'), c(5, 'd'), c(6, 'c'), c(13, 'h')], [c(10, 's'), c(10, 'h'), c(2, 'd'), c(3, 'd'), c(9, 'd')]])
  assert.equal(spreadTonk(s, [0, 1, 2]), null, 'must draw first')
  s = takeTonk(s)
  assert.equal(s.hands[0].length, 6)
  s = spreadTonk(s, [0, 1, 2])!
  assert.equal(s.spreads.length, 1)
  assert.equal(spreadTonk(s, [0, 1]), null)
  s = discardTonk(s, 1)!
  assert.equal(s.turn, 1)
  s = drawTonk(s) // the 4 of clubs
  assert.equal(hitTonk(s, 0, 0), null, 'a ten does not fit the fives')
  s = discardTonk(s, s.hands[1].length - 1)!
  // Player 0 holds the 6 of clubs and the 9 of hearts; take nothing useful, then go out.
  s = { ...s, hands: [[c(5, 'c')], s.hands[1]] }
  s = drawTonk(s)
  s = hitTonk(s, 0, 0)!
  s = discardTonk(s, 0)!
  assert.equal(s.how, 'tonk')
  assert.equal(s.handWinner, 0)
  assert.equal(s.wins[0], 2, 'Tonk out pays double')
})

test('tonk: drop wins low, gets caught on a tie, stock runs out', () => {
  const low = tonkTable([[c(1, 's'), c(2, 'h')], [c(3, 's'), c(4, 'h')], [c(10, 's')]])
  let s = dropTonk(low)
  assert.equal(s.how, 'drop')
  assert.equal(s.wins[0], 1)
  s = dropTonk(tonkTable([[c(4, 's'), c(3, 'h')], [c(7, 'd')], [c(10, 's')]]))
  assert.equal(s.how, 'caught')
  assert.equal(s.handWinner, 1)
  assert.equal(s.wins[1], 2)
  s = tonkTable([[c(9, 's'), c(9, 'h')], [c(2, 'd'), c(13, 'c')]], { stock: [c(8, 'c')] })
  s = discardTonk(drawTonk(s), 0)!
  assert.equal(s.how, 'stock')
  assert.equal(s.handWinner, 1)
})

test('tonk: computer hands always finish', () => {
  for (let seed = 1; seed < 60; seed++) {
    let s = newTonkHand(4, seeded(seed))
    let steps = 0
    while (s.handWinner === null && steps++ < 2000) s = botTonk(s, seed % 2 ? 'sharp' : 'easy')
    assert.notEqual(s.handWinner, null, `seed ${seed}`)
    const cards = [...s.hands.flat(), ...s.stock, ...s.discard, ...s.spreads.flatMap(x => x.cards)]
    assert.equal(new Set(cards.map(cardId)).size, 52)
  }
})

// ─── blackjack ──────────────────────────────────────────────────────────────

import { bjDeal, bjDouble, bjHit, bjMoves, bjSplit, bjStand, handValue, newBlackjack, type BjState } from '../../src/lib/gameroom/games/blackjack.ts'

/** A table whose shoe deals these cards in this order (player, dealer, player, dealer, then hits). */
const bjTable = (order: Card[], stack = 1000): BjState => {
  const filler = Array.from({ length: 60 }, () => c(2, 'c'))
  return { ...newBlackjack(seeded(1), stack), shoe: [...filler, ...order.slice().reverse()] }
}

test('blackjack: hand values', () => {
  assert.deepEqual(handValue([c(1, 's'), c(6, 'h')]), { total: 17, soft: true })
  assert.deepEqual(handValue([c(1, 's'), c(6, 'h'), c(10, 'd')]), { total: 17, soft: false })
  assert.equal(handValue([c(1, 's'), c(1, 'h'), c(9, 'd')]).total, 21)
  assert.equal(handValue([c(13, 's'), c(12, 'h'), c(2, 'd')]).total, 22)
})

test('blackjack: naturals, stand, bust and dealer draws', () => {
  let s = bjDeal(bjTable([c(1, 's'), c(9, 'h'), c(13, 'd'), c(7, 'c')]), 10, seeded(2))!
  assert.equal(s.phase, 'done')
  assert.equal(s.hands[0].outcome, 'blackjack')
  assert.equal(s.stack, 1015, 'blackjack pays 3 to 2')
  s = bjDeal(bjTable([c(10, 's'), c(10, 'h'), c(8, 'd'), c(7, 'c')]), 10, seeded(2))!
  s = bjStand(s)
  assert.equal(s.hands[0].outcome, 'win', '18 beats 17')
  assert.equal(s.stack, 1010)
  s = bjDeal(bjTable([c(10, 's'), c(10, 'h'), c(6, 'd'), c(6, 'c'), c(9, 'd')]), 10, seeded(2))!
  s = bjHit(s)
  assert.equal(s.hands[0].outcome, 'bust')
  assert.equal(s.dealer.length, 2, 'dealer does not draw when you bust')
  assert.equal(s.stack, 990)
  s = bjDeal(bjTable([c(10, 's'), c(5, 'h'), c(9, 'd'), c(6, 'c'), c(13, 'd')]), 10, seeded(2))!
  s = bjStand(s)
  assert.equal(handValue(s.dealer).total, 21, 'dealer hits 11 to 21')
  assert.equal(s.hands[0].outcome, 'lose')
})

test('blackjack: double and split', () => {
  let s = bjDeal(bjTable([c(6, 's'), c(10, 'h'), c(5, 'd'), c(7, 'c'), c(10, 'd')]), 20, seeded(2))!
  assert.ok(bjMoves(s).double)
  s = bjDouble(s)
  assert.equal(s.hands[0].bet, 40)
  assert.equal(s.hands[0].outcome, 'win')
  assert.equal(s.stack, 1040)
  s = bjDeal(bjTable([c(8, 's'), c(10, 'h'), c(8, 'd'), c(9, 'c'), c(3, 'h'), c(13, 'c'), c(10, 'c')]), 10, seeded(2))!
  assert.ok(bjMoves(s).split)
  s = bjSplit(s) // 8+3 and 8+K
  assert.equal(s.hands.length, 2)
  assert.equal(s.active, 0)
  s = bjHit(s) // 8+3+10 = 21, done
  assert.equal(s.active, 1)
  s = bjStand(s) // 18 against the dealer's 19
  assert.equal(s.phase, 'done')
  assert.deepEqual(s.hands.map(h => h.outcome), ['win', 'lose'])
  assert.equal(s.stack, 1000, 'one hand won, one lost')
  assert.equal(bjDeal(s, 5000, seeded(2)), null, 'cannot bet more than the stack')
})
