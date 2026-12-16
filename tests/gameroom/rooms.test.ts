import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  act, cleanCode, createRoom, join, kick, leave, newCode, ONLINE_GAMES, publicRoom, rematch, roomGame, start, tick, updateSettings,
  CODE_CHARS, type Room,
} from '../../src/lib/gameroom/rooms/core.ts'
import { COUNTDOWN_MS, REVEAL_MS } from '../../src/lib/gameroom/rooms/quiz.ts'
import { GAMES } from '../../src/lib/gameroom/registry.ts'

function seeded(seed: number) {
  let x = seed >>> 0
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
}
const T0 = 1_000_000

function table(game: string, names: string[], settings: unknown = {}, rand = seeded(1)): Room {
  let r = createRoom({ code: 'ABCDE', game, name: names[0], key: 'k0', settings, open: false, now: T0 })
  names.slice(1).forEach((n, i) => { r = join(r, n, `k${i + 1}`, T0) })
  return start(r, 0, T0, rand)
}

const err = (fn: () => unknown, re: RegExp) => assert.throws(fn, (e: any) => re.test(e.message))

// ─── codes, registry ────────────────────────────────────────────────────────

test('codes are 5 unambiguous characters and clean up typed input', () => {
  const r = seeded(4)
  for (let i = 0; i < 50; i++) {
    const c = newCode(r)
    assert.equal(c.length, 5)
    assert.ok(c.split('').every(ch => CODE_CHARS.includes(ch)))
    assert.equal(cleanCode(c.toLowerCase()), c)
  }
  assert.equal(cleanCode(' ab-cde '), 'ABCDE')
  assert.equal(cleanCode('ABC0E'), null)
  assert.equal(cleanCode('ABCD'), null)
  assert.equal(cleanCode(42), null)
})

test('every online game is in the registry with the online mode, and the reverse', () => {
  for (const id of ONLINE_GAMES) assert.ok(GAMES.find(g => g.id === id)?.modes.includes('online'), id)
  for (const g of GAMES.filter(g => g.modes.includes('online') && g.status === 'ready')) assert.ok(roomGame(g.id), g.id)
})

// ─── lobby ──────────────────────────────────────────────────────────────────

test('lobby: join, duplicate names, full tables, host hand off, kicks', () => {
  let r = createRoom({ code: 'ABCDE', game: 'tic-tac-throwdown', name: 'Dre', key: 'a', settings: {}, open: true, now: T0 })
  assert.equal(r.visibility, 'open')
  err(() => join(r, 'dre', 'b', T0), /already has that name/)
  r = join(r, 'Kia', 'b', T0)
  assert.equal(join(r, 'Kia', 'b', T0), r, 'rejoining with the same key is a no op')
  err(() => join(r, 'Third', 'c', T0), /full/)
  err(() => kick(r, 1, 0, T0, Math.random), /Only the host/)
  const left = leave(r, 0, T0, Math.random)
  assert.equal(left.seats.length, 1)
  assert.ok(left.seats[0].host, 'host passes on')
  const kicked = kick(r, 0, 1, T0, Math.random)
  assert.equal(kicked.seats.length, 1)
  err(() => start(kicked, 0, T0, Math.random), /at least 2/)
  err(() => join(r, '', 'z', T0), /./)
})

test('party decks never go on the open tables list; 21+ decks need the host to confirm', () => {
  const r = createRoom({ code: 'ABCDE', game: 'most-likely-to', name: 'Dre', key: 'a', settings: { decks: ['spicy', 'funny'] }, open: true, now: T0 })
  assert.equal(r.visibility, 'private')
  assert.deepEqual(r.settings.decks, ['funny'])
  const adult = updateSettings(r, 0, { decks: ['spicy'], adult: true }, true, T0)
  assert.deepEqual(adult.settings.decks, ['spicy'])
  assert.equal(adult.visibility, 'private')
})

// ─── duel ───────────────────────────────────────────────────────────────────

test('duel: turns are enforced, a win counts in the series, run it back swaps first', () => {
  let r = table('tic-tac-throwdown', ['A', 'B'])
  err(() => act(r, 1, { type: 'move', at: 0 }, T0, Math.random), /Not your turn/)
  for (const [seat, at] of [[0, 0], [1, 3], [0, 1], [1, 4], [0, 2]] as const) r = act(r, seat, { type: 'move', at }, T0, Math.random)
  const v = publicRoom(r, 'k0', T0).view as any
  assert.equal(v.outcome.winner, 0)
  assert.deepEqual(v.series, [1, 0])
  err(() => act(r, 1, { type: 'move', at: 5 }, T0, Math.random), /over/)
  r = act(r, 1, { type: 'again' }, T0, Math.random)
  assert.equal((publicRoom(r, 'k1', T0).view as any).turn, 1)
  r = leave(r, 1, T0, Math.random)
  assert.equal(r.status, 'finished')
  assert.equal((publicRoom(r, 'k0', T0).view as any).outcome.winner, 0)
})

// ─── pitty pat ──────────────────────────────────────────────────────────────

test('pitty: each phone only sees its own hand; a seat that leaves is played by the computer', () => {
  let r = table('pitty-pat', ['A', 'B', 'C'], { target: 1 })
  const views = [0, 1, 2].map(i => publicRoom(r, `k${i}`, T0).view as any)
  views.forEach((v, i) => { assert.equal(v.hand.length, 5, `seat ${i}`); assert.deepEqual(v.counts, [5, 5, 5]) })
  assert.equal((publicRoom(r, null, T0).view as any).hand.length, 0)
  const all = JSON.stringify(views[0])
  for (const c of (r.state as any).g.hands[1]) assert.ok(!all.includes(JSON.stringify(c)) || views[0].hand.some((h: any) => h.rank === c.rank && h.suit === c.suit) || JSON.stringify(views[0].top) === JSON.stringify(c))
  // Play the hand out: whoever is up pairs, draws, then throws their first card.
  const rand = seeded(9)
  r = leave(r, 2, T0, rand)
  for (let n = 0; n < 400 && r.status === 'playing'; n++) {
    const v = publicRoom(r, `k${(r.state as any).g.turn}`, T0).view as any
    const seat = (r.state as any).g.turn
    if (v.handWinner !== null) break
    assert.notEqual(seat, 2, 'the computer moved for the seat that left')
    if (v.need === 'pair') r = act(r, seat, { type: 'pair', card: v.pairable[0] }, T0, rand)
    else if (v.need === 'draw') r = act(r, seat, { type: 'draw' }, T0, rand)
    else r = act(r, seat, { type: 'discard', card: 0 }, T0, rand)
  }
  assert.equal(r.status, 'finished')
  assert.notEqual((r.state as any).g.champion, null)
})

test('pitty: wrong turn and skipping a required pair are refused', () => {
  const r = table('pitty-pat', ['A', 'B'])
  const turn = (r.state as any).g.turn
  err(() => act(r, 1 - turn, { type: 'draw' }, T0, Math.random), /Not your turn/)
  err(() => act(r, turn, { type: 'discard', card: 0 }, T0, Math.random), /cannot|pair/i)
})

// ─── trivia ─────────────────────────────────────────────────────────────────

test('trivia: countdown, no answer before the reveal, speed scoring, timeouts and the end', () => {
  let r = table('cap-or-facts', ['A', 'B'], { count: 10 })
  let v = publicRoom(r, 'k0', T0).view as any
  assert.equal(v.phase, 'count')
  err(() => act(r, 0, { type: 'answer', choice: 0 }, T0, Math.random), /Too late/)
  r = tick(r, T0 + COUNTDOWN_MS, Math.random)!
  v = publicRoom(r, 'k0', T0 + COUNTDOWN_MS).view as any
  assert.equal(v.phase, 'q')
  assert.equal(v.answer, null)
  assert.ok(!JSON.stringify(v).includes('"why":"'), 'no explanation before the reveal')
  const right = (r.state as any).items[0].answer
  r = act(r, 0, { type: 'answer', choice: right }, T0 + COUNTDOWN_MS + 1000, Math.random)
  err(() => act(r, 0, { type: 'answer', choice: right }, T0 + COUNTDOWN_MS + 1100, Math.random), /already/)
  v = publicRoom(r, 'k1', T0 + COUNTDOWN_MS + 1000).view as any
  assert.deepEqual(v.answered, [true, false])
  assert.equal(v.picks, null)
  r = act(r, 1, { type: 'answer', choice: 1 - right }, T0 + COUNTDOWN_MS + 2000, Math.random)
  v = publicRoom(r, 'k1', T0 + COUNTDOWN_MS + 2000).view as any
  assert.equal(v.phase, 'reveal', 'everyone answered, so it reveals early')
  assert.equal(v.answer, right)
  assert.ok(v.scores[0] > 100 && v.scores[1] === 0)
  // Nobody answers anything else: the clock runs the rest of the game.
  r = tick(r, T0 + 10 * 60_000, Math.random)!
  assert.equal(r.status, 'finished')
  assert.equal((publicRoom(r, 'k0', T0).view as any).phase, 'done')
  assert.ok(REVEAL_MS > 0)
})

test('trivia: settings are cleaned and fixed category games stay fixed', () => {
  const m = roomGame('who-am-i')!
  assert.deepEqual(m.settings({ cats: ['hiphop'], count: 99 }), { cats: ['whoami'], count: 10, diff: 'mixed' })
  const hub = roomGame('culture-check')!.settings({ cats: ['hiphop', 'nope', 'hiphop'], diff: 'h', count: 15 })
  assert.deepEqual(hub, { cats: ['hiphop'], count: 15, diff: 'h' })
})

// ─── votes ──────────────────────────────────────────────────────────────────

test('votes stay hidden until everyone is in, then the table moves on together', () => {
  let r = table('pick-your-poison', ['A', 'B', 'C'], { count: 10 })
  r = act(r, 0, { type: 'vote', choice: 1 }, T0, Math.random)
  let v = publicRoom(r, 'k1', T0).view as any
  assert.equal(v.votes, null)
  assert.deepEqual(v.voted, [true, false, false])
  r = act(r, 0, { type: 'vote', choice: 0 }, T0, Math.random)
  err(() => act(r, 1, { type: 'next' }, T0, Math.random), /Reveal/)
  r = act(r, 1, { type: 'vote', choice: 0 }, T0, Math.random)
  r = leave(r, 2, T0, Math.random)
  v = publicRoom(r, 'k1', T0).view as any
  assert.equal(v.shown, true, 'the last voter left, so it reveals')
  assert.deepEqual(v.votes, [0, 0, null])
  for (let i = 0; i < 9; i++) {
    r = act(r, 1, { type: 'next' }, T0, Math.random)
    r = act(r, 0, { type: 'vote', choice: 1 }, T0, Math.random)
    r = act(r, 1, { type: 'vote', choice: 0 }, T0, Math.random)
  }
  r = act(r, 0, { type: 'next' }, T0, Math.random)
  assert.equal(r.status, 'finished')
  v = publicRoom(r, 'k0', T0).view as any
  assert.equal(v.history.length, 10)
  assert.equal(v.cards.length, 10)
})

test('most likely to: votes go to seats, never to someone who left; needs 3 players', () => {
  const two = createRoom({ code: 'ABCDE', game: 'most-likely-to', name: 'A', key: 'k0', settings: {}, open: false, now: T0 })
  err(() => start(join(two, 'B', 'k1', T0), 0, T0, Math.random), /at least 3/)
  let r = table('most-likely-to', ['A', 'B', 'C', 'D'])
  r = leave(r, 3, T0, Math.random)
  err(() => act(r, 0, { type: 'vote', choice: 3 }, T0, Math.random), /left/)
  err(() => act(r, 0, { type: 'vote', choice: 9 }, T0, Math.random), /not a choice/)
  r = act(r, 0, { type: 'vote', choice: 2 }, T0, Math.random)
  assert.equal((publicRoom(r, 'k0', T0).view as any).options.length, 4)
})

// ─── rematch ────────────────────────────────────────────────────────────────

test('rematch sends the table back to the lobby without the players who left', () => {
  let r = table('pick-your-poison', ['A', 'B', 'C'])
  r = leave(r, 0, T0, Math.random)
  assert.ok(r.seats[1].host, 'host passed on mid game')
  err(() => rematch(r, 2, T0), /Only the host/)
  r = rematch(r, 1, T0)
  assert.equal(r.status, 'lobby')
  assert.deepEqual(r.seats.map(s => s.name), ['B', 'C'])
  assert.equal(r.state, null)
  const v1 = r.version
  assert.ok(join(r, 'D', 'k9', T0).version > v1)
})
