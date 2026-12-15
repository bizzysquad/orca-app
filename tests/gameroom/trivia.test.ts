import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRIVIA, TRIVIA_CATEGORIES } from '../../src/lib/gameroom/content/trivia.ts'
import {
  answer, applyLifeline, canUse, clueSpeed, createQuiz, endRun, next, pointsFor, standings, triviaItems, turnOf, type QuizItem,
} from '../../src/lib/gameroom/quiz.ts'

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}

const mk = (n: number, extra: Partial<QuizItem> = {}): QuizItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, cat: 'x', kind: 'choice', prompt: `Q${i}?`, choices: ['a', 'b', 'c', 'd'], answer: 0, ...extra }))

// ─── content ───────────────────────────────────────────────────────────────

test('trivia: all eleven categories from the brief are there, each with enough to play', () => {
  assert.deepEqual(TRIVIA_CATEGORIES.map(c => c.id), ['hiphop', 'rnb', 'culture', 'eras', 'backinday', 'cinema', 'internet', 'whoami', 'beforeafter', 'odd', 'phrase'])
  for (const c of TRIVIA_CATEGORIES) assert.ok(TRIVIA.filter(q => q.cat === c.id).length >= 18, `${c.id} is thin`)
  assert.ok(TRIVIA.length >= 300, `bank has ${TRIVIA.length}`)
})

test('trivia: every category has easy and hard questions', () => {
  for (const c of TRIVIA_CATEGORIES) {
    const qs = TRIVIA.filter(q => q.cat === c.id)
    assert.ok(qs.some(q => q.diff === 'e') && qs.some(q => q.diff === 'h'), c.id)
  }
})

test('trivia: through the eras covers the 80s to the 2020s', () => {
  const eras = new Set(TRIVIA.filter(q => q.cat === 'eras').map(q => q.era))
  assert.deepEqual(Array.from(eras).sort(), ['00s', '10s', '20s', '80s', '90s'])
})

test('trivia: before or after keeps its order and explains every answer', () => {
  const items = triviaItems(['beforeafter'], 999, seeded(3))
  for (const it of items) {
    assert.deepEqual(it.choices, ['Before', 'After'])
    assert.ok(it.why && it.why.length > 10, it.id)
  }
  // Both answers turn up a fair amount.
  const before = items.filter(i => i.answer === 0).length
  assert.ok(before >= 5 && items.length - before >= 5)
})

test('trivia: who am i has four clues and the answer is never in the clues', () => {
  for (const q of TRIVIA.filter(x => x.cat === 'whoami')) {
    assert.equal(q.clues?.length, 4, q.id)
    const name = q.choices[q.a].toLowerCase()
    for (const c of q.clues!) assert.ok(!c.toLowerCase().includes(name), `${q.id} gives it away`)
  }
})

// ─── picking questions ─────────────────────────────────────────────────────

test('picking: the chosen difficulty comes first, the rest only tops it up', () => {
  const hard = TRIVIA.filter(q => q.cat === 'hiphop' && q.diff === 'h').length
  const items = triviaItems(['hiphop'], hard, seeded(9), { diff: 'h' })
  assert.ok(items.every(i => i.diff === 'h'))
  const more = triviaItems(['hiphop'], hard + 3, seeded(9), { diff: 'h' })
  assert.equal(more.length, hard + 3)
  assert.equal(more.filter(i => i.diff === 'h').length, hard)
})

test('picking: questions this phone has seen go to the back', () => {
  const all = TRIVIA.filter(q => q.cat === 'rnb').map(q => q.id)
  const seen = all.slice(0, all.length - 5)
  const items = triviaItems(['rnb'], 5, seeded(2), { seen })
  assert.ok(items.every(i => !seen.includes(i.id)), 'got a repeat while fresh ones were left')
})

// ─── scoring ───────────────────────────────────────────────────────────────

test('scoring: harder questions are worth more', () => {
  assert.equal(pointsFor(true, 0, 1, 0, 'e'), 100)
  assert.equal(pointsFor(true, 0, 1, 0, 'm'), 110)
  assert.equal(pointsFor(true, 0, 1, 0, 'h'), 125)
  assert.equal(pointsFor(false, 1, 1, 4, 'h'), 0)
})

test('scoring: who am i pays more for guessing on fewer clues', () => {
  const [a, b] = clueSpeed(1, 4)
  assert.equal(pointsFor(true, a, b, 0), 150)
  const [c, d] = clueSpeed(4, 4)
  assert.equal(pointsFor(true, c, d, 0), 100)
  const [e, f] = clueSpeed(2, 4)
  assert.equal(pointsFor(true, e, f, 0), 133)
})

test('scoring: best streak is kept after a miss', () => {
  const items = mk(4)
  let s = createQuiz(items, ['Dee'])
  for (const pick of [0, 0, 0, 1]) s = next(answer(s, pick, 0, 1))
  assert.equal(s.best[0], 3)
  assert.equal(s.streaks[0], 0)
  assert.equal(standings(s)[0].best, 3)
})

// ─── lifelines ─────────────────────────────────────────────────────────────

test('lifelines: 50/50 hides two wrong answers, once per player', () => {
  let s = createQuiz(mk(4), ['A', 'B'])
  assert.ok(canUse(s, 'fifty'))
  s = applyLifeline(s, 'fifty', seeded(1))
  assert.equal(s.hidden.length, 2)
  assert.ok(!s.hidden.includes(0), 'never hides the answer')
  assert.equal(s.lifelines[0].fifty, false)
  assert.equal(applyLifeline(s, 'fifty', seeded(1)), s, 'cannot use it twice')
  s = next(answer(s, 0, 0, 1))
  assert.deepEqual(s.hidden, [], 'cleared for the next question')
  assert.equal(turnOf(s), 1)
  assert.ok(canUse(s, 'fifty'), 'player B still has theirs')
})

test('lifelines: 50/50 does nothing on two choice questions', () => {
  const s = createQuiz(mk(2, { kind: 'pair', choices: ['Before', 'After'] }), ['A'])
  assert.equal(canUse(s, 'fifty'), false)
})

test('lifelines: skip swaps in a spare question and costs nothing', () => {
  const spare = mk(1).map(i => ({ ...i, id: 'spare' }))
  let s = createQuiz(mk(3), ['A'], { reserve: spare })
  s = applyLifeline(s, 'skip', seeded(1))
  assert.equal(s.items[0].id, 'spare')
  assert.equal(s.items.length, 3)
  assert.equal(s.reserve.length, 0)
  assert.equal(s.scores[0], 0)
  assert.equal(canUse(s, 'skip'), false)
})

test('lifelines: none in blitz, and none once answered', () => {
  const b = createQuiz(mk(3), ['A'], { mode: 'blitz' })
  assert.equal(canUse(b, 'time'), false)
  const c = answer(createQuiz(mk(3), ['A']), 0, 0, 1)
  assert.equal(canUse(c, 'time'), false)
})

// ─── modes ─────────────────────────────────────────────────────────────────

test('sudden death solo: keeps pulling questions until the first miss', () => {
  const pool = mk(10)
  let s = createQuiz(pool.slice(0, 1), ['Dee'], { mode: 'sudden', reserve: pool.slice(1) })
  for (let i = 0; i < 4; i++) s = next(answer(s, 0, 0, 1))
  assert.equal(s.done, false)
  assert.equal(s.index, 4)
  s = next(answer(s, 2, 0, 1))
  assert.equal(s.done, true)
  assert.equal(s.correct[0], 4)
})

test('sudden death group: a miss knocks you out, turns skip you, last one standing wins', () => {
  const pool = mk(20)
  let s = createQuiz(pool.slice(0, 1), ['A', 'B', 'C'], { mode: 'sudden', reserve: pool.slice(1) })
  s = next(answer(s, 0, 0, 1)) // A right
  s = next(answer(s, 1, 0, 1)) // B out
  assert.equal(s.alive[1], false)
  assert.equal(turnOf(s), 2)
  s = next(answer(s, 0, 0, 1)) // C right
  assert.equal(turnOf(s), 0, 'B is skipped')
  s = next(answer(s, 1, 0, 1)) // A out, C survives
  assert.equal(s.done, true)
  const table = standings(s)
  assert.deepEqual(table.map(r => r.name), ['C', 'A', 'B'])
  assert.equal(table[0].place, 1)
})

test('sudden death: runs out of questions cleanly', () => {
  let s = createQuiz(mk(1), ['Dee'], { mode: 'sudden', reserve: mk(1).map(i => ({ ...i, id: 'r' })) })
  s = next(answer(s, 0, 0, 1))
  s = next(answer(s, 0, 0, 1))
  assert.equal(s.done, true)
})

test('blitz: one runner keeps going, the clock hands over, then the game ends', () => {
  const pool = mk(30)
  let s = createQuiz(pool.slice(0, 1), ['A', 'B'], { mode: 'blitz', reserve: pool.slice(1) })
  for (let i = 0; i < 5; i++) s = next(answer(s, i % 2 ? 1 : 0, 0, 1))
  assert.equal(turnOf(s), 0, 'same runner')
  assert.equal(s.asked[0], 5)
  const held = s.items[s.index].id
  s = endRun(s)
  assert.equal(turnOf(s), 1)
  assert.equal(s.items[s.index].id, held, 'an unanswered question carries over')
  s = next(answer(s, 0, 0, 1))
  s = endRun(answer(s, 0, 0, 1))
  assert.equal(s.done, true)
  assert.equal(s.asked[1], 2)
  assert.equal(s.correct[0], 3)
})

test('classic: a quiz with no reserve never grows past its questions', () => {
  let s = createQuiz(mk(2), ['A'])
  s = next(answer(s, 0, 0, 1))
  s = next(answer(s, 0, 0, 1))
  assert.equal(s.done, true)
  assert.equal(s.items.length, 2)
})
