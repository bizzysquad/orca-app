import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkNickname, hasBlockedWord, looksLikeSpam, moderationFlags } from '../../src/lib/gameroom/filter.ts'
import { parseReview, toPublic, type ReviewRow } from '../../src/lib/gameroom/reviews.ts'

test('nicknames: normal names pass and are tidied', () => {
  assert.deepEqual(checkNickname('  Big   Mike '), { ok: true, nick: 'Big Mike' })
  for (const n of ['Dee', "D'Andre", 'Keisha_2', 'Grape Ape', 'Dickens', 'Scumbag Steve', 'Hoey', 'Spicy', 'José']) {
    assert.equal(checkNickname(n).ok, true, n)
  }
})

test('nicknames: blocked words, l33t and spaced spellings are refused', () => {
  for (const n of ['fuckboy', 'Sh1t Talker', 'b.i.t.c.h', 'f u c k', 'hoe', 'Big Dick']) {
    assert.equal(checkNickname(n).ok, false, n)
  }
})

test('nicknames: empty, long and symbol names are refused with a reason', () => {
  assert.deepEqual(checkNickname(''), { ok: false, error: 'Pick a nickname' })
  assert.equal(checkNickname('x'.repeat(17)).ok, false)
  assert.equal(checkNickname('<script>').ok, false)
})

test('moderation flags call out links, contact details and language', () => {
  assert.deepEqual(moderationFlags('Great DJ, call me at (919) 555-0100'), ['phone'])
  assert.deepEqual(moderationFlags('see www.spam.ru now'), ['link'])
  assert.deepEqual(moderationFlags('email me a@b.com'), ['email'])
  assert.deepEqual(moderationFlags('This was a great night'), [])
  assert.ok(hasBlockedWord('what the fuck'))
})

test('spam: link stuffing and key mashing', () => {
  assert.ok(looksLikeSpam('http://a.com http://b.com'))
  assert.ok(looksLikeSpam('a'.repeat(20)))
  assert.ok(!looksLikeSpam('Best party of the year. www.example.com'))
})

test('reviews: a good review starts pending with optional parts filled', () => {
  const r = parseReview({ rating: 5, review: 'Great night!', name: ' Dee ', event_type: 'Birthday', rating_games: 4, public_ok: true }, 'website')
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.row.status, 'pending')
  assert.equal(r.row.name, 'Dee')
  assert.equal(r.row.event_name, 'Birthday')
  assert.equal(r.row.rating_games, 4)
  assert.equal(r.row.rating_music, null)
  assert.equal(r.row.source, 'website')
})

test('reviews: name is optional, bad ratings and empty reviews are refused', () => {
  const r = parseReview({ rating: 3, review: 'Solid' }, 'gameroom')
  assert.ok(r.ok && r.row.name === null && r.row.public_ok === true)
  assert.equal(parseReview({ rating: 0, review: 'ok then' }, 'website').ok, false)
  assert.equal(parseReview({ rating: 6, review: 'ok then' }, 'website').ok, false)
  assert.equal(parseReview({ rating: 4, review: '  ' }, 'website').ok, false)
  assert.equal(parseReview({ rating: 4, review: 'fine', rating_music: 9 }, 'website').ok, false)
  assert.equal(parseReview({ rating: 4, review: 'x'.repeat(1501) }, 'website').ok, false)
})

test('reviews: link spam is filed as spam, negative reviews are not', () => {
  const spam = parseReview({ rating: 5, review: 'buy http://a.com http://b.com' }, 'website')
  assert.ok(spam.ok && spam.row.status === 'spam')
  const honest = parseReview({ rating: 1, review: 'Music was too loud and started late.' }, 'website')
  assert.ok(honest.ok && honest.row.status === 'pending')
})

test('reviews: the public list only shows approved reviews the guest allowed', () => {
  const base = { rating: 5, review: 'x', event_name: null, rating_music: null, rating_entertainment: null, rating_games: null, source: 'website', created_at: '2026-12-14', reviewed_at: null } as const
  const rows = [
    { ...base, id: '1', name: 'A', status: 'approved', public_ok: true },
    { ...base, id: '2', name: 'B', status: 'approved', public_ok: false },
    { ...base, id: '3', name: 'C', status: 'pending', public_ok: true },
    { ...base, id: '4', name: null, status: 'approved', public_ok: true },
  ] as ReviewRow[]
  const out = toPublic(rows)
  assert.deepEqual(out.map(r => r.id), ['1', '4'])
  assert.equal(out[1].name, 'Guest')
  assert.ok(!('status' in out[0]) && !('public_ok' in out[0]))
})
