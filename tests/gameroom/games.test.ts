import { test } from 'node:test'
import assert from 'node:assert/strict'
import { POISON_CARDS, POISON_DECKS } from '../../src/lib/gameroom/content/poison.ts'
import { HOT_CARDS, HOT_DECKS } from '../../src/lib/gameroom/content/hotseat.ts'
import { RUSH_CATEGORIES } from '../../src/lib/gameroom/content/wordrush.ts'
import { boardFor, check, keyOf } from '../../src/lib/gameroom/wordrush.ts'
import { deal, flip, hide, MEMORY_LEVELS, solved } from '../../src/lib/gameroom/games/memory.ts'
import { bestIn, bestKeep, endTurn, keep, newGame, rollDice, scoreOf } from '../../src/lib/gameroom/games/dice.ts'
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

// ─── dice ───────────────────────────────────────────────────────────────────

test('dice: scoring table', () => {
  assert.equal(scoreOf([1]), 100)
  assert.equal(scoreOf([5]), 50)
  assert.equal(scoreOf([1, 5, 5]), 200)
  assert.equal(scoreOf([2, 2, 2]), 200)
  assert.equal(scoreOf([1, 1, 1]), 1000)
  assert.equal(scoreOf([4, 4, 4, 4]), 800)
  assert.equal(scoreOf([6, 6, 6, 6, 6, 6]), 2400)
  assert.equal(scoreOf([1, 2, 3, 4, 5, 6]), 1500)
  assert.equal(scoreOf([2, 2, 3, 3, 6, 6]), 1500)
  assert.equal(scoreOf([2]), null, 'a lone 2 scores nothing')
  assert.equal(scoreOf([1, 2]), null, 'every kept die must count')
  assert.equal(bestIn([2, 3, 4, 6, 6, 3]), 0)
  assert.equal(bestIn([1, 1, 1, 5, 2, 3]), 1050)
  assert.deepEqual(bestKeep([2, 5, 3]), [1])
})

test('dice: keep, hot dice, bank, bust and win', () => {
  let s = newGame(2, 500)
  s = { ...s, roll: [1, 5, 2, 3, 4, 6] }
  assert.equal(keep(s, [2]), null)
  s = keep(s, [0, 1])!
  assert.equal(s.banked, 150)
  assert.equal(s.left, 4)
  // Hot dice: keep every die and all six come back.
  s = keep({ ...s, roll: [1, 1, 1, 5] }, [0, 1, 2, 3])!
  assert.equal(s.banked, 1200)
  assert.equal(s.left, 6)
  s = endTurn(s)
  assert.equal(s.scores[0], 1200)
  assert.equal(s.winner, 0, 'reaching the target wins')
  // A bust loses the turn's points.
  let b = newGame(2)
  b = keep({ ...b, roll: [1, 2, 3, 4, 6, 6] }, [0])!
  b = rollDice({ ...b, left: 1 }, () => 0.2) // a 2
  assert.equal(b.bust, true)
  b = endTurn(b)
  assert.deepEqual(b.scores, [0, 0])
  assert.equal(b.turn, 1)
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
