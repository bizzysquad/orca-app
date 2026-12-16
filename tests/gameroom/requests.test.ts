import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canMove, checkRequest, checkTip, money, queueOrder, tipCents, TIERS, TIP_PRESETS } from '../../src/lib/gameroom/requests.ts'

test('tiers and tips match what Hero picked', () => {
  assert.deepEqual(TIERS.map(t => t.cents), [0, 300, 500, 1000])
  assert.deepEqual(TIP_PRESETS, [200, 500, 1000])
  assert.equal(money(300), '$3')
  assert.equal(money(1250), '$12.50')
})

test('a request needs a song and a known tier', () => {
  assert.equal(checkRequest({ kind: 'vip', song: 'x' }).ok, false)
  assert.equal(checkRequest({ kind: 'free', song: '   ' }).ok, false)
  const r = checkRequest({ kind: 'next', song: '  Late   Night  Groove ', artist: '', name: 'Tasha', note: '' })
  assert.ok(r.ok)
  if (r.ok) {
    assert.equal(r.value.song, 'Late Night Groove')
    assert.equal(r.value.artist, null)
    assert.equal(r.value.cents, 500)
    assert.equal(r.value.note, null)
  }
})

test('the server sets the price, not the guest', () => {
  const r = checkRequest({ kind: 'now', song: 'Song', cents: 1 })
  assert.ok(r.ok && r.value.cents === 1000)
})

test('limits and clean text', () => {
  assert.equal(checkRequest({ kind: 'free', song: 'a'.repeat(81) }).ok, false)
  assert.equal(checkRequest({ kind: 'free', song: 'Song', note: 'call me 555 123 4567' }).ok, false)
  assert.equal(checkRequest({ kind: 'free', song: 'www.spam.com' }).ok, false)
  assert.equal(checkRequest({ kind: 'free', song: 'Song', name: 'x'.repeat(30) }).ok, false)
  assert.equal(checkRequest({ kind: 'free', song: 'Song', note: 'Happy birthday Keisha!' }).ok, true)
})

test('tips: presets, typed amounts, min and max', () => {
  assert.equal(tipCents('7.5'), 750)
  assert.equal(tipCents('$20'), 2000)
  assert.equal(tipCents('abc'), null)
  assert.equal(checkTip({ cents: 99 }).ok, false)
  assert.equal(checkTip({ cents: 50001 }).ok, false)
  assert.equal(checkTip({ cents: 2.5 }).ok, false)
  assert.ok(checkTip({ cents: 200, name: 'Dre', note: 'Great set' }).ok)
})

test('queue: Play It Now, Next Up, paid, then free, oldest first', () => {
  const at = (m: number) => new Date(Date.UTC(2026, 11, 15, 22, m)).toISOString()
  const rows = [
    { id: 'f1', kind: 'free' as const, status: 'queued' as const, created_at: at(1) },
    { id: 'p1', kind: 'request' as const, status: 'queued' as const, created_at: at(2), paid_at: at(3) },
    { id: 'n1', kind: 'next' as const, status: 'queued' as const, created_at: at(4), paid_at: at(5) },
    { id: 'w1', kind: 'now' as const, status: 'queued' as const, created_at: at(6), paid_at: at(7) },
    { id: 'p0', kind: 'request' as const, status: 'queued' as const, created_at: at(0), paid_at: at(1) },
    { id: 'u1', kind: 'now' as const, status: 'unpaid' as const, created_at: at(0) },
    { id: 'd1', kind: 'free' as const, status: 'played' as const, created_at: at(0) },
    { id: 't1', kind: 'tip' as const, status: 'queued' as const, created_at: at(0) },
  ]
  assert.deepEqual(queueOrder(rows).map(r => r.id), ['w1', 'n1', 'p0', 'p1', 'f1'])
})

test('paid requests can only be played, free ones can be skipped', () => {
  assert.equal(canMove('now', 'queued', 'skipped'), false)
  assert.equal(canMove('request', 'queued', 'played'), true)
  assert.equal(canMove('free', 'queued', 'skipped'), true)
  assert.equal(canMove('free', 'unpaid', 'queued'), false)
  assert.equal(canMove('tip', 'queued', 'played'), true)
  assert.equal(canMove('tip', 'queued', 'skipped'), false)
})
