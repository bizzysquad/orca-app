import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MemoryStore } from '../../src/lib/spades/store.ts'
import * as S from '../../src/lib/spades/service.ts'
import { findTournament, publicEvents } from '../../src/lib/spades/views.ts'
import { normalizeRules } from '../../src/lib/spades/rules.ts'
import type { TournamentRow } from '../../src/lib/spades/types.ts'
import { owner } from './helpers.ts'

const form = { name: 'Saturday Spades', organizer: 'Dee', contact: '555 0100', venue: 'Rec Center', startsAt: '2026-12-05T19:00:00-05:00', target: 300, championship: true }

async function only(store: MemoryStore): Promise<TournamentRow> {
  const rows = await store.select<TournamentRow>('sp_tournaments', {})
  assert.equal(rows.length, 1)
  return rows[0]
}

test('a submitted tournament is saved hidden, with house rules and the organizer contact', async () => {
  const store = new MemoryStore()
  await S.submitTournament(store, form)
  const t = await only(store)
  const rules = normalizeRules(t.rules)
  assert.equal(t.status, 'draft')
  assert.equal(t.registration_open, false)
  assert.equal(t.is_featured, false)
  assert.equal(t.venue, 'Rec Center')
  assert.equal(rules.targetDefault, 300)
  assert.equal(rules.pointsPerBook, 10)
  assert.equal(rules.firstHandBidsItself, true)
  assert.equal(rules.championship, true)
  assert.deepEqual({ ...rules.submission, submittedAt: '' }, { status: 'pending', organizer: 'Dee', contact: '555 0100', submittedAt: '' })
  assert.deepEqual(await publicEvents(store), [])
  assert.equal(await findTournament(store, null), null)
})

test('submissions need a name, organizer and contact, and a sane target', async () => {
  const store = new MemoryStore()
  await assert.rejects(S.submitTournament(store, { ...form, name: '' }), /Tournament name is required/)
  await assert.rejects(S.submitTournament(store, { ...form, organizer: ' ' }), /Your name is required/)
  await assert.rejects(S.submitTournament(store, { ...form, contact: '' }), /Phone or email is required/)
  await assert.rejects(S.submitTournament(store, { ...form, target: 5 }), /Play to/)
  await assert.rejects(S.submitTournament(store, { ...form, startsAt: 'someday' }), /valid date/)
})

test('two submissions with the same name both save', async () => {
  const store = new MemoryStore()
  await S.submitTournament(store, form)
  await S.submitTournament(store, form)
  const rows = await store.select<TournamentRow>('sp_tournaments', {})
  assert.equal(rows.length, 2)
  assert.notEqual(rows[0].slug, rows[1].slug)
})

test('only the owner can approve; approving opens sign ups and lists it publicly', async () => {
  const store = new MemoryStore()
  await S.submitTournament(store, form)
  const t = await only(store)
  await assert.rejects(S.approveSubmission(store, S.PUBLIC, { tournamentId: t.id }), /owner/)
  const r = await S.approveSubmission(store, owner, { tournamentId: t.id })
  assert.equal(r.slug, t.slug)
  const after = await only(store)
  assert.equal(after.status, 'registration')
  assert.equal(after.registration_open, true)
  assert.equal(normalizeRules(after.rules).submission?.status, 'approved')
  const events = await publicEvents(store)
  assert.equal(events.length, 1)
  assert.equal(events[0].registrationOpen, true)
  await assert.rejects(S.approveSubmission(store, owner, { tournamentId: t.id }), /no longer waiting/)
  // People can sign up right away.
  const reg = await S.registerTeam(store, S.PUBLIC, { tournamentId: t.id, name: 'Aces', player1: 'A', player2: 'B', captainSeat: 1 })
  assert.ok(reg.captainPlayerId)
})

test('declining deletes the submission', async () => {
  const store = new MemoryStore()
  await S.submitTournament(store, form)
  const t = await only(store)
  await assert.rejects(S.declineSubmission(store, S.PUBLIC, { tournamentId: t.id }), /owner/)
  await S.declineSubmission(store, owner, { tournamentId: t.id })
  assert.equal((await store.select('sp_tournaments', {})).length, 0)
})

test('a regular director-made tournament cannot be approved or declined as a submission', async () => {
  const store = new MemoryStore()
  const { id } = await S.createTournament(store, owner, { name: 'House Night', house: true })
  await assert.rejects(S.declineSubmission(store, owner, { tournamentId: id }), /no longer waiting/)
  assert.equal((await store.select('sp_tournaments', {})).length, 1)
})
