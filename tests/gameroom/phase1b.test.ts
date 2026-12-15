import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRIVIA, TRIVIA_CATEGORIES } from '../../src/lib/gameroom/content/trivia.ts'
import { CAP_FACTS } from '../../src/lib/gameroom/content/capfacts.ts'
import { TALK_CARDS, TALK_DECKS } from '../../src/lib/gameroom/content/tabletalk.ts'
import { answer, CAP, capFactsItems, createQuiz, FACTS, next, pointsFor, standings, triviaItems, turnOf } from '../../src/lib/gameroom/quiz.ts'
import { canMove, normalizeSettings, parseEventInput, slugify, toPublicEvent, type EventRow } from '../../src/lib/gameroom/events.ts'
import { GAMES } from '../../src/lib/gameroom/registry.ts'

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}

// ─── content ────────────────────────────────────────────────────────────────

// Copy rule: no dashes in guest facing text (they read as machine written).
const DASH = /[–—]| - |--/

test('trivia: every category has plenty of questions with four distinct choices', () => {
  const ids = new Set<string>()
  for (const c of TRIVIA_CATEGORIES) assert.ok(TRIVIA.filter(q => q.cat === c.id).length >= 12, c.id)
  for (const q of TRIVIA) {
    assert.ok(!ids.has(q.id), `duplicate ${q.id}`)
    ids.add(q.id)
    assert.equal(q.choices.length, 4, q.id)
    assert.equal(new Set(q.choices.map(c => c.toLowerCase())).size, 4, `${q.id} repeats a choice`)
    assert.ok(q.a >= 0 && q.a < 4)
    assert.ok(q.q.trim().endsWith('?'), `${q.id} should be a question`)
    assert.ok(!DASH.test(q.q) && !q.choices.some(c => DASH.test(c)), `${q.id} has a dash`)
  }
  assert.equal(new Set(TRIVIA.map(q => q.q)).size, TRIVIA.length, 'duplicate question text')
})

test('cap or facts: unique statements, both answers well represented, every one explained', () => {
  assert.ok(CAP_FACTS.length >= 40)
  assert.equal(new Set(CAP_FACTS.map(x => x.s)).size, CAP_FACTS.length)
  const facts = CAP_FACTS.filter(x => x.fact).length
  assert.ok(facts >= CAP_FACTS.length * 0.35 && facts <= CAP_FACTS.length * 0.65, `facts ${facts}/${CAP_FACTS.length}`)
  for (const x of CAP_FACTS) {
    assert.ok(x.why.length > 10, x.id)
    assert.ok(!DASH.test(x.s) && !DASH.test(x.why), `${x.id} has a dash`)
  }
})

test('table talk: every deck has cards, only After Dark is mature', () => {
  for (const d of TALK_DECKS) assert.ok(TALK_CARDS.filter(c => c.deck === d.id).length >= 10, d.id)
  assert.deepEqual(TALK_DECKS.filter(d => d.mature).map(d => d.id), ['afterdark'])
  assert.equal(new Set(TALK_CARDS.map(c => c.text)).size, TALK_CARDS.length)
  for (const c of TALK_CARDS) assert.ok(!DASH.test(c.text), `${c.id} has a dash`)
})

test('registry: the five Phase 1 games are playable, each with a screen', () => {
  const ready = GAMES.filter(g => g.status === 'ready')
  assert.deepEqual(ready.map(g => g.id).sort(), ['cap-or-facts', 'culture-check', 'four-in-a-row', 'table-talk', 'tic-tac-throwdown'])
  for (const g of ready) assert.ok(g.screen, g.id)
})

// ─── quiz engine ──────────────────────────────────────────────────────────

test('quiz: trivia items keep the right answer after the choices are shuffled', () => {
  const items = triviaItems(['hiphop', 'sports'], 10, seeded(4))
  assert.equal(items.length, 10)
  for (const it of items) {
    const src = TRIVIA.find(q => q.id === it.id)!
    assert.ok(['hiphop', 'sports'].includes(src.cat))
    assert.equal(it.choices[it.answer], src.choices[src.a])
    assert.deepEqual([...it.choices].sort(), [...src.choices].sort())
  }
  assert.equal(new Set(items.map(i => i.id)).size, 10, 'no repeats in one game')
})

test('quiz: asking for more questions than a category has just uses them all', () => {
  const n = TRIVIA.filter(q => q.cat === 'tv').length
  assert.equal(triviaItems(['tv'], 999, seeded(1)).length, n)
})

test('quiz: cap or facts uses Cap then Facts and the right truth value', () => {
  for (const it of capFactsItems(20, seeded(2))) {
    assert.deepEqual(it.choices, ['Cap', 'Facts'])
    assert.equal(it.answer, CAP_FACTS.find(x => x.id === it.id)!.fact ? FACTS : CAP)
    assert.ok(it.why)
  }
})

test('quiz: scoring rewards speed and streaks, zero for wrong answers', () => {
  assert.equal(pointsFor(false, 9000, 10000, 3), 0)
  assert.equal(pointsFor(true, 10000, 10000, 0), 150)
  assert.equal(pointsFor(true, 0, 10000, 0), 100)
  assert.equal(pointsFor(true, 5000, 10000, 2), 145)
  assert.equal(pointsFor(true, 0, 10000, 99), 150, 'streak bonus caps at 50')
})

test('quiz: a solo run tracks score, streak, correct count and ends after the last item', () => {
  const items = triviaItems(['general'], 3, seeded(8))
  let s = createQuiz(items, ['Dee'])
  s = answer(s, items[0].answer, 10000, 20000) // 100 + 25
  assert.equal(s.scores[0], 125)
  assert.equal(answer(s, items[0].answer, 20000, 20000), s, 'cannot answer twice')
  s = next(s)
  s = answer(s, items[1].answer, 0, 20000) // 100 + 0 + streak 10
  assert.equal(s.scores[0], 235)
  s = next(s)
  s = answer(s, null, 0, 20000) // time ran out
  assert.equal(s.answered?.correct, false)
  assert.equal(s.streaks[0], 0)
  s = next(s)
  assert.equal(s.done, true)
  assert.equal(s.correct[0], 2)
  assert.equal(next(s), s)
})

test('quiz: pass and play rotates turns and ranks players, ties share a place', () => {
  const items = capFactsItems(6, seeded(5))
  let s = createQuiz(items, ['A', 'B', 'C'])
  const seen: number[] = []
  for (let i = 0; i < 6; i++) {
    seen.push(turnOf(s))
    // A always right, B always wrong, C right only on its first turn
    const p = turnOf(s)
    const right = p === 0 || (p === 2 && i === 2)
    s = next(answer(s, right ? items[i].answer : 1 - items[i].answer, 0, 10000))
  }
  assert.deepEqual(seen, [0, 1, 2, 0, 1, 2])
  const table = standings(s)
  assert.equal(table[0].name, 'A')
  assert.equal(table[2].name, 'B')
  assert.equal(table[2].score, 0)
  const tied = standings({ ...s, scores: [100, 100, 50] })
  assert.deepEqual(tied.map(r => r.place), [1, 1, 3])
})

// ─── events ─────────────────────────────────────────────────────────────────

test('events: settings are cleaned and clamped, unknown games dropped', () => {
  assert.deepEqual(normalizeSettings(null), { off: [], mature: false, timers: { trivia: 20, capFacts: 10 }, retentionHours: 24 })
  const s = normalizeSettings({ off: ['table-talk', 'nope', 'table-talk', 5], mature: 'yes', timers: { trivia: 999, capFacts: 1 }, retentionHours: -4 })
  assert.deepEqual(s.off, ['table-talk'])
  assert.equal(s.mature, false, 'only true turns mature on')
  assert.deepEqual(s.timers, { trivia: 60, capFacts: 5 })
  assert.equal(s.retentionHours, 1)
})

test('events: input needs a name and an end after the start', () => {
  assert.equal(parseEventInput({ name: 'x' }).ok, false)
  const ok = parseEventInput({ name: '  Friday   at Korner Pocket ', venue: 'Korner Pocket', starts_at: '2026-12-19T21:00:00-05:00' })
  assert.ok(ok.ok)
  if (ok.ok) {
    assert.equal(ok.value.name, 'Friday at Korner Pocket')
    assert.equal(ok.value.starts_at, '2026-12-20T02:00:00.000Z')
    assert.equal(ok.value.location, null)
  }
  assert.equal(parseEventInput({ name: 'Night', starts_at: '2026-12-19T22:00:00Z', ends_at: '2026-12-19T21:00:00Z' }).ok, false)
  assert.equal(parseEventInput({ name: 'Night', starts_at: 'not a date' }).ok, false)
  const partial = parseEventInput({ venue: 'New spot' }, true)
  assert.ok(partial.ok && Object.keys(partial.value).join() === 'venue')
})

test('events: slugs, status moves and what guests can see', () => {
  assert.equal(slugify('  Friday Night @ Café Noir!! '), 'friday-night-cafe-noir')
  assert.equal(canMove('draft', 'live'), true)
  assert.equal(canMove('live', 'ended'), true)
  assert.equal(canMove('ended', 'live'), true)
  assert.equal(canMove('ended', 'draft'), false)
  assert.equal(canMove('live', 'live'), false)
  const row: EventRow = { id: '1', slug: 'fri', name: 'Fri', venue: null, location: null, starts_at: null, ends_at: null, status: 'live', settings: { off: ['tic-tac-throwdown'], mature: true }, created_at: '', updated_at: '' }
  const pub = toPublicEvent(row)!
  assert.ok(!pub.games.includes('tic-tac-throwdown'))
  assert.ok(pub.games.includes('spades') && pub.games.includes('culture-check'))
  assert.ok(!pub.games.includes('hot-seat'), 'games still being built are not listed')
  assert.equal(pub.mature, true)
  assert.ok(!('id' in pub) && !('settings' in pub))
  assert.equal(toPublicEvent({ ...row, status: 'draft' }), null)
})
