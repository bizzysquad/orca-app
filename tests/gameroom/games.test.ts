import { test } from 'node:test'
import assert from 'node:assert/strict'
import { POISON_CARDS, POISON_DECKS } from '../../src/lib/gameroom/content/poison.ts'
import { HOT_CARDS, HOT_DECKS } from '../../src/lib/gameroom/content/hotseat.ts'
import { RUSH_CATEGORIES } from '../../src/lib/gameroom/content/wordrush.ts'
import { boardFor, check, keyOf } from '../../src/lib/gameroom/wordrush.ts'
import { deal, flip, hide, MEMORY_LEVELS, solved } from '../../src/lib/gameroom/games/memory.ts'
import { ceeloRoll, newCeelo, nextCeeloRound, readCeelo, shooter } from '../../src/lib/gameroom/games/ceelo.ts'
import { broke, crapsRoll, newCraps, placeBet } from '../../src/lib/gameroom/games/craps.ts'
import { botMove, draw, fullSet, movesFor, need, newHand, pass, pips, play, type DominoState } from '../../src/lib/gameroom/games/domino.ts'

const DASH = /[–—]| - |--/

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}

// ─── content ────────────────────────────────────────────────────────────────

test('pick your poison and hot seat: every deck has cards, only After Dark is mature, no dashes', () => {
  for (const [decks, cards] of [[POISON_DECKS, POISON_CARDS], [HOT_DECKS, HOT_CARDS]] as const) {
    for (const d of decks) assert.ok((cards as any[]).filter(c => c.deck === d.id).length >= 10, d.id)
    assert.deepEqual(decks.filter(d => d.mature).map(d => d.id), ['afterdark'])
    const ids = new Set((cards as any[]).map(c => c.id))
    assert.equal(ids.size, cards.length)
  }
  for (const c of POISON_CARDS) assert.ok(!DASH.test(c.a) && !DASH.test(c.b) && c.a !== c.b, c.id)
  for (const c of HOT_CARDS) assert.ok(!DASH.test(c.text), c.id)
})

test('word rush: categories are big enough and no two answers collide', () => {
  for (const cat of RUSH_CATEGORIES) {
    assert.ok(cat.answers.length >= 30, `${cat.id} has ${cat.answers.length}`)
    const seen = new Map<string, string>()
    for (const entry of cat.answers) {
      for (const sp of entry.split('|')) {
        const k = keyOf(sp)
        assert.ok(k.length > 0, `${cat.id}: empty answer`)
        const prev = seen.get(k)
        assert.ok(!prev || prev === entry, `${cat.id}: "${sp}" clashes with "${prev}"`)
        seen.set(k, entry)
      }
    }
  }
  assert.equal(RUSH_CATEGORIES.find(c => c.id === 'states')!.answers.length, 50)
  assert.equal(RUSH_CATEGORIES.find(c => c.id === 'nba')!.answers.length, 30)
  assert.equal(RUSH_CATEGORIES.find(c => c.id === 'nfl')!.answers.length, 32)
})

test('word rush: matching forgives case, spaces, plurals and nicknames, and stops repeats', () => {
  const nba = boardFor(RUSH_CATEGORIES.find(c => c.id === 'nba')!)
  assert.equal(check(nba, [], 'sixers').answer, '76ers')
  assert.equal(check(nba, [], 'TRAIL BLAZERS').answer, 'Trail Blazers')
  assert.equal(check(nba, [], 'blazer').answer, 'Trail Blazers')
  assert.equal(check(nba, ['Lakers'], 'lakers').status, 'repeat')
  assert.equal(check(nba, [], 'Cowboys').status, 'miss')
  const fruit = boardFor(RUSH_CATEGORIES.find(c => c.id === 'fruits')!)
  assert.equal(check(fruit, [], 'Strawberries').answer, 'Strawberry')
  assert.equal(check(fruit, [], 'peaches').answer, 'Peach')
  const veg = boardFor(RUSH_CATEGORIES.find(c => c.id === 'veggies')!)
  assert.equal(check(veg, [], 'collards').answer, 'Collard Greens')
})

// ─── memory ─────────────────────────────────────────────────────────────────

test('memory: deals pairs, matches, flips misses back, and solves', () => {
  for (const lvl of ['easy', 'medium', 'hard'] as const) {
    const s = deal(lvl, seeded(3))
    assert.equal(s.cards.length, MEMORY_LEVELS[lvl].pairs * 2)
    assert.equal(s.cards.length % MEMORY_LEVELS[lvl].cols, 0, `${lvl} fills its grid`)
    for (const f of Array.from(new Set(s.cards))) assert.equal(s.cards.filter(x => x === f).length, 2)
  }
  let s = deal('easy', seeded(9))
  const a = 0
  const b = s.cards.findIndex((f, i) => i !== a && f === s.cards[a])
  const miss = s.cards.findIndex(f => f !== s.cards[a])
  s = flip(flip(s, a), miss)
  assert.equal(s.up.length, 2)
  assert.equal(flip(s, b), s, 'a third card waits until the miss is hidden')
  s = hide(s)
  s = flip(flip(s, a), b)
  assert.ok(s.matched[a] && s.matched[b])
  assert.equal(flip(s, a), s, 'matched cards stay put')
  // Solve the rest
  for (let i = 0; i < s.cards.length; i++) {
    if (s.matched[i]) continue
    const j = s.cards.findIndex((f, k) => k !== i && f === s.cards[i])
    s = flip(flip(s, i), j)
  }
  assert.ok(solved(s))
  assert.equal(s.moves, 1 + s.cards.length / 2)
})

// ─── Cee-Lo ─────────────────────────────────────────────────────────────────

test('cee-lo: reading hands', () => {
  assert.equal(readCeelo([6, 4, 5]).kind, 'win')
  assert.equal(readCeelo([3, 1, 2]).kind, 'loss')
  assert.equal(readCeelo([2, 2, 2]).kind, 'trips')
  assert.equal(readCeelo([3, 3, 5]).label, 'Point of 5')
  assert.equal(readCeelo([1, 6, 6]).label, 'Point of 1')
  assert.equal(readCeelo([1, 3, 5]).kind, 'none')
  const r = (d: number[]) => readCeelo(d).rank
  assert.ok(r([4, 5, 6]) > r([6, 6, 6]))
  assert.ok(r([1, 1, 1]) > r([2, 2, 6]))
  assert.ok(r([2, 2, 6]) > r([5, 5, 1]))
  assert.ok(r([5, 5, 1]) > r([1, 2, 3]))
})

test('cee-lo: rolls, re-rolls, roll offs and the game', () => {
  let s = newCeelo(2, 2)
  s = ceeloRoll(s, [1, 3, 5])
  assert.equal(shooter(s), 0, 'nothing means roll again')
  s = ceeloRoll(s, [2, 2, 4])
  assert.equal(shooter(s), 1)
  s = ceeloRoll(s, [5, 5, 4])
  assert.equal(s.rolloff, true, 'same point rolls off')
  assert.deepEqual(s.order, [0, 1])
  s = ceeloRoll(ceeloRoll(s, [6, 6, 6]), [1, 2, 3])
  assert.equal(s.roundWinner, 0)
  assert.deepEqual(s.wins, [1, 0])
  s = nextCeeloRound(s)
  assert.equal(shooter(s), 1, 'first roll moves a seat each round')
  s = ceeloRoll(ceeloRoll(s, [1, 2, 3]), [4, 5, 6])
  assert.equal(s.champion, 0)
})

// ─── Craps ──────────────────────────────────────────────────────────────────

test('craps: come out, point, seven out and pushes', () => {
  let s = newCraps(100)
  assert.equal(placeBet(s, 'pass', 500), null, 'cannot bet more than the stack')
  s = crapsRoll(placeBet(s, 'pass', 10)!, [3, 4])
  assert.equal(s.stack, 110)
  s = crapsRoll(placeBet(s, 'pass', 10)!, [1, 1])
  assert.equal(s.stack, 100)
  s = crapsRoll(placeBet(s, 'pass', 20)!, [2, 2])
  assert.equal(s.point, 4)
  assert.equal(placeBet(s, 'pass', 10), null, 'no new bet while a point is on')
  s = crapsRoll(s, [5, 6])
  assert.equal(s.point, 4, '11 does nothing with a point on')
  s = crapsRoll(s, [1, 3])
  assert.equal(s.stack, 120)
  assert.equal(s.point, null)
  s = crapsRoll(placeBet(s, 'dont', 20)!, [6, 6])
  assert.equal(s.stack, 120, "12 pushes on Don't Pass")
  s = crapsRoll(crapsRoll(placeBet(s, 'dont', 20)!, [4, 4]), [3, 4])
  assert.equal(s.stack, 140, "seven out pays Don't Pass")
  s = crapsRoll(placeBet(s, 'pass', 140)!, [1, 2])
  assert.equal(broke(s), true)
})

// ─── dominoes ───────────────────────────────────────────────────────────────

test('domino: deal, legal moves, orientation and draw', () => {
  assert.equal(fullSet().length, 28)
  const s = newHand(0, seeded(4))
  assert.equal(s.hands[0].length + s.hands[1].length + s.boneyard.length, 28)
  assert.equal(movesFor(s, 0).length, 7, 'any tile can open')
  let t: DominoState = { ...s, hands: [[[2, 5], [5, 5], [1, 3]], [[0, 0]]], boneyard: [[6, 6]], line: [] }
  t = play(t, { tile: 0, side: 'right' })
  assert.deepEqual(t.line, [[2, 5]])
  t = { ...t, turn: 0 }
  t = play(t, { tile: 0, side: 'right' })
  assert.deepEqual(t.line, [[2, 5], [5, 5]])
  t = { ...t, turn: 0 }
  assert.throws(() => play(t, { tile: 0, side: 'left' }), /Illegal/)
  // Nothing fits the open 2 and 5: draw is the only option.
  assert.equal(need(t), 'draw')
  const d = draw(t)
  assert.equal(d.hands[0].length, 2)
  assert.equal(d.boneyard.length, 0)
})

test('domino: domino out scores the other hand; a blocked hand goes to the lighter hand', () => {
  let s: DominoState = { ...newHand(0, seeded(1)), hands: [[[3, 4]], [[6, 6], [1, 2]]], boneyard: [], line: [[1, 3]] }
  s = play(s, { tile: 0, side: 'right' })
  assert.equal(s.handOver, true)
  assert.equal(s.handWinner, 0)
  assert.equal(s.handPoints, 15)
  assert.equal(s.scores[0], 15)
  let b: DominoState = { ...newHand(0, seeded(2)), hands: [[[6, 6]], [[0, 1]]], boneyard: [], line: [[2, 3]] }
  b = pass(b)
  assert.equal(b.turn, 1)
  b = pass(b)
  assert.equal(b.handOver, true)
  assert.equal(b.handWinner, 1)
  assert.equal(b.handPoints, 11)
})

test('domino: two computers can finish a whole match', () => {
  const rand = seeded(77)
  let s = newHand(0, rand)
  let hands = 0
  for (let step = 0; step < 20000 && s.winner === null; step++) {
    if (s.handOver) { hands++; s = newHand((hands % 2) as 0 | 1, rand, s.scores); continue }
    const n = need(s)
    if (n === 'play') s = play(s, botMove(s)!)
    else if (n === 'draw') s = draw(s)
    else s = pass(s)
  }
  assert.notEqual(s.winner, null)
  assert.ok(s.scores[s.winner!] >= 100)
  assert.ok(pips(s.hands[0]) >= 0)
})
