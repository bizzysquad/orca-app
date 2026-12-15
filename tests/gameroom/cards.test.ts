import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardId, newDeck, shuffle, type Card } from '../../src/lib/gameroom/games/cards.ts'
import {
  botDiscard, botStep, cardCount, discardCard, drawCard, newPittyHand, nextPittyHand, pairable, pairUp, pittyNeed, top, unseen,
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
  assert.deepEqual(pairable(s), [0])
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
  s = discardCard(s, 0)
  s = drawCard(s) // seat 1 draws the king, top is the 2
  assert.equal(s.last!.kind, 'draw')
  assert.equal(s.hands[1].length, 6)
  assert.equal(pittyNeed(s), 'discard')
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
