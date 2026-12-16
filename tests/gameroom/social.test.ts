import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ABOUT, DARES, FLAGS, LIKELY, NEVER, STORY_STARTS, TAKES, THIS_THAT, TRUTHS, TRUTH_IDEAS, TWISTS, VIBES } from '../../src/lib/gameroom/content/social.ts'
import {
  agreement, arrange, cleanLine, compatVerdict, dealFrom, guessScore, leaders, LINE_MAX, loseLives, neverOver, pairings, percent,
  rankBy, scoreTelling, sideCounts, stillIn, takePoints, tally, truthDarePoints, voteWinners, writerFor,
} from '../../src/lib/gameroom/social.ts'

const DASH = /[–—]| - |--/

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}

// ─── content ────────────────────────────────────────────────────────────────

test('vibes: five of them and only Spicy is 21+', () => {
  assert.deepEqual(VIBES.map(v => v.id), ['friendly', 'funny', 'date', 'deep', 'spicy'])
  assert.deepEqual(VIBES.filter(v => v.mature).map(v => v.id), ['spicy'])
})

test('every bank has at least 10 cards per vibe, unique ids and text, no dashes', () => {
  const text: Record<string, { id: string; deck: string; parts: string[] }[]> = {
    never: NEVER.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    truths: TRUTHS.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    dares: DARES.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    likely: LIKELY.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    flags: FLAGS.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    takes: TAKES.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    ideas: TRUTH_IDEAS.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    starts: STORY_STARTS.map(c => ({ id: c.id, deck: c.deck, parts: [c.text] })),
    thisthat: THIS_THAT.map(c => ({ id: c.id, deck: c.deck, parts: [c.a, c.b] })),
    about: ABOUT.map(c => ({ id: c.id, deck: c.deck, parts: [c.topic, ...c.options] })),
  }
  const allIds = new Set<string>()
  for (const [bank, list] of Object.entries(text)) {
    for (const v of VIBES) assert.ok(list.filter(c => c.deck === v.id).length >= 10, `${bank}/${v.id}`)
    const seen = new Set<string>()
    for (const c of list) {
      assert.ok(!allIds.has(c.id), `duplicate id ${c.id}`)
      allIds.add(c.id)
      for (const p of c.parts) {
        assert.ok(p.trim().length > 0, `${c.id} empty`)
        assert.ok(!DASH.test(p), `${c.id} has a dash: ${p}`)
      }
      const key = c.parts.join('|').toLowerCase()
      assert.ok(!seen.has(key), `${bank} repeats: ${key}`)
      seen.add(key)
    }
  }
  for (const w of TWISTS) assert.ok(!DASH.test(w), w)
  assert.equal(new Set(TWISTS).size, TWISTS.length)
})

test('about me cards have 2 to 5 distinct options; this or that sides differ', () => {
  for (const c of ABOUT) {
    assert.ok(c.options.length >= 2 && c.options.length <= 5, c.id)
    assert.equal(new Set(c.options).size, c.options.length, c.id)
  }
  for (const c of THIS_THAT) assert.notEqual(c.a.toLowerCase(), c.b.toLowerCase(), c.id)
})

test('dealFrom keeps only the chosen vibes and never deals spicy unless asked', () => {
  const safe = dealFrom(NEVER, ['friendly', 'funny'], seeded(3))
  assert.equal(safe.length, NEVER.filter(c => c.deck === 'friendly' || c.deck === 'funny').length)
  assert.ok(safe.every(c => c.deck !== 'spicy'))
  const again = dealFrom(NEVER, ['friendly', 'funny'], seeded(3))
  assert.deepEqual(safe.map(c => c.id), again.map(c => c.id))
  assert.equal(dealFrom(NEVER, [], seeded(1)).length, 0)
})

// ─── rules ──────────────────────────────────────────────────────────────────

test('ranking: ties share a place, low mode flips it', () => {
  const rows = rankBy(['A', 'B', 'C', 'D'], [3, 5, 5, 1])
  assert.deepEqual(rows.map(r => [r.name, r.place]), [['B', 1], ['C', 1], ['A', 3], ['D', 4]])
  assert.deepEqual(rankBy(['A', 'B'], [2, 9], true).map(r => r.name), ['A', 'B'])
  assert.deepEqual(leaders([1, 4, 4]), [1, 2])
  assert.deepEqual(leaders([1, 4, 0], true), [2])
  assert.deepEqual(leaders([]), [])
})

test('never have I ever: lives drop, floor at zero, game ends with one left or no cards', () => {
  let lives = [2, 2, 1]
  lives = loseLives(lives, [true, false, true])
  assert.deepEqual(lives, [1, 2, 0])
  assert.deepEqual(stillIn(lives), [0, 1])
  assert.equal(neverOver(lives, 5), false)
  assert.deepEqual(loseLives([0, 1], [true, true]), [0, 0])
  assert.equal(neverOver([0, 3, 0], 5), true)
  assert.equal(neverOver([0, 0, 0], 5), true)
  assert.equal(neverOver([2, 3], 0), true)
})

test('truth or dare: dares pay double, chickens get nothing', () => {
  assert.equal(truthDarePoints('truth', true), 1)
  assert.equal(truthDarePoints('dare', true), 2)
  assert.equal(truthDarePoints('dare', false), 0)
  assert.equal(truthDarePoints('truth', false), 0)
})

test('most likely to: tally counts votes, ties all win, no votes means no winner', () => {
  const counts = tally([2, 2, 0, 1, 2, 7, -1], 3)
  assert.deepEqual(counts, [1, 1, 3])
  assert.deepEqual(voteWinners(counts), [2])
  assert.deepEqual(voteWinners(tally([0, 1], 3)), [0, 1])
  assert.deepEqual(voteWinners([0, 0, 0]), [])
})

test('agreement and pairings ignore missed picks and sort most alike first', () => {
  assert.equal(agreement([0, 1, 1, 0], [0, 1, 0, 0]), 75)
  assert.equal(agreement([0, -1, 1], [0, 1, -1]), 100)
  assert.equal(agreement([-1], [0]), 0)
  const p = pairings([[0, 0, 0, 0], [0, 0, 0, 1], [1, 1, 1, 1]])
  assert.deepEqual(p.map(x => [x.a, x.b, x.pct]), [[0, 1, 75], [1, 2, 25], [0, 2, 0]])
  assert.deepEqual(sideCounts([[1, 0, 1], [0, 0, -1]], 1), [2, 0])
})

test('know me and couples: guesses score against the truth, verdicts cover the range', () => {
  assert.equal(guessScore([0, 2, 1, 3], [0, 2, 3, 3]), 3)
  assert.equal(guessScore([1, 1], []), 0)
  assert.equal(percent(3, 4), 75)
  assert.equal(percent(1, 0), 0)
  const titles = [100, 75, 55, 35, 10].map(n => compatVerdict(n).title)
  assert.equal(new Set(titles).size, 5)
  for (const n of [0, 29, 30, 49, 50, 69, 70, 89, 90, 100]) assert.ok(!DASH.test(compatVerdict(n).line))
})

test('unpopular opinions: one point per person won over, capped at the table size', () => {
  assert.equal(takePoints(2, 4), 2)
  assert.equal(takePoints(9, 3), 3)
  assert.equal(takePoints(-1, 3), 0)
})

test('two truths: catchers score, the teller scores for everyone fooled, never for themself', () => {
  let s = { caught: [0, 0, 0, 0], fooled: [0, 0, 0, 0] }
  s = scoreTelling(s, 1, [true, true, false, false])
  assert.deepEqual(s, { caught: [1, 0, 0, 0], fooled: [0, 2, 0, 0] })
  s = scoreTelling(s, 0, [false, true, true, true])
  assert.deepEqual(s, { caught: [1, 1, 1, 1], fooled: [0, 2, 0, 0] })
  for (let seed = 1; seed < 40; seed++) {
    const { order, lieAt } = arrange(['a', 'b', 'c'], 2, seeded(seed))
    assert.deepEqual(order.slice().sort(), [0, 1, 2])
    assert.equal(order[lieAt], 2)
  }
})

test('finish the story: writers rotate and lines are trimmed and capped', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(t => writerFor(t, 3)), [0, 1, 2, 0, 1, 2])
  assert.equal(writerFor(4, 1), 0)
  assert.equal(cleanLine('  so   then\n the  goat '), 'so then the goat')
  assert.equal(cleanLine('x'.repeat(400)).length, LINE_MAX)
})
