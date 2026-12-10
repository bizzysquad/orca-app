// Crooked Rumor events: form validation and registration window rules.
// Run: node --experimental-strip-types --no-warnings --test tests/crooked/events.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultEventData,
  normalizeEventData,
  registrationWindow,
  validateRegistration,
  todayIn,
  slugify,
  formatTime,
  type CrEvent,
} from '../../src/lib/crooked/events.ts'

function ev(over: Partial<CrEvent> = {}, data: Record<string, unknown> = {}): CrEvent {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    slug: 'test',
    name: 'Test Night',
    status: 'registration_open',
    visibility: 'public',
    archived: false,
    event_date: '2999-01-01',
    data: normalizeEventData({ ...defaultEventData(), ...data }),
    created_at: '',
    updated_at: '',
    ...over,
  }
}

const allAgreed = (e: CrEvent) => Object.fromEntries(e.data.artistAgreements.map(a => [a.id, true]))
const goodArtist = {
  stage_name: 'Lil Test',
  contact_name: 'Test Person',
  email: 'Test@Example.com',
  phone: '(555) 123-4567',
  instagram: '@liltest',
  genre: 'Hip hop',
  music_links: ['open.spotify.com/artist/abc', ''],
}

test('valid artist application passes and is cleaned', () => {
  const e = ev()
  const { value, errors } = validateRegistration(e, 'artist', { values: goodArtist, agreements: allAgreed(e) }, `tracks/${e.id}/`)
  assert.deepEqual(errors, {})
  assert.equal(value.email, 'test@example.com')
  assert.equal(value.name, 'Lil Test')
  assert.deepEqual(value.music_links, ['https://open.spotify.com/artist/abc'])
  assert.equal(value.agreements.length, 6)
})

test('missing required agreement and email are reported', () => {
  const e = ev()
  const ag = allAgreed(e)
  delete ag.supporters
  const { errors } = validateRegistration(e, 'artist', { values: { ...goodArtist, email: 'nope' }, agreements: ag })
  assert.ok(errors.email)
  assert.ok(errors['agree:supporters'])
})

test('hidden built in fields are skipped, locked ones never are', () => {
  const e = ev()
  e.data.artistForm = e.data.artistForm.map(f => (f.builtin === 'phone' || f.builtin === 'email' ? { ...f, enabled: false } : f))
  const { errors } = validateRegistration(e, 'artist', { values: { ...goodArtist, phone: '', email: '' }, agreements: allAgreed(e) })
  assert.equal(errors.phone, undefined)
  assert.ok(errors.email, 'email stays required even if hidden')
})

test('custom questions validate and land in answers', () => {
  const e = ev()
  e.data.artistForm.push({ id: 'q1', builtin: null, label: 'Set length', help: '', placeholder: '', type: 'select', options: ['5 min', '10 min'], required: true, enabled: true })
  let r = validateRegistration(e, 'artist', { values: { ...goodArtist, q1: 'forever' }, agreements: allAgreed(e) })
  assert.ok(r.errors.q1, 'option not in list is rejected')
  r = validateRegistration(e, 'artist', { values: { ...goodArtist, q1: '10 min' }, agreements: allAgreed(e) })
  assert.equal(r.value.answers.q1, '10 min')
})

test('tracks must come from this event folder', () => {
  const e = ev()
  const tracks = [
    { path: `tracks/${e.id}/a.mp3`, name: 'Song A', size: 100 },
    { path: 'tracks/other-event/b.mp3', name: 'Sneaky', size: 1 },
    { path: `tracks/${e.id}/../x.mp3`, name: 'Traversal', size: 1 },
  ]
  const { value } = validateRegistration(e, 'artist', { values: { ...goodArtist, tracks }, agreements: allAgreed(e) }, `tracks/${e.id}/`)
  assert.deepEqual(value.tracks.map(t => t.name), ['Song A'])
})

test('team roles must be from the event list', () => {
  const e = ev()
  const ag = Object.fromEntries(e.data.teamAgreements.map(a => [a.id, true]))
  const { value, errors } = validateRegistration(e, 'team', { values: { full_name: 'Vol Unteer', email: 'v@x.co', phone: '5551234567', availability: 'All night', roles: ['Event hosting', 'Hacking'] }, agreements: ag })
  assert.deepEqual(errors, {})
  assert.deepEqual(value.roles, ['Event hosting'])
  assert.equal(value.contact_name, 'Vol Unteer')
})

test('registration window rules', () => {
  assert.equal(registrationWindow(ev(), 'artist').open, true)
  assert.equal(registrationWindow(ev({ status: 'upcoming' }), 'artist').open, false)
  assert.equal(registrationWindow(ev({ archived: true }), 'artist').open, false)
  assert.equal(registrationWindow(ev({}, { allowTeam: false }), 'team').open, false)
  assert.equal(registrationWindow(ev({}, { deadline: '2000-01-01' }), 'artist').open, false)
  assert.equal(registrationWindow(ev({ event_date: '2000-01-01' }), 'artist').open, false)
  assert.equal(registrationWindow(ev({}, { deadline: todayIn('America/New_York') }), 'artist').open, true, 'deadline day is inclusive')
})

test('normalize keeps explicit no limit and fills new built ins', () => {
  const d = normalizeEventData({ capacity: null, artistForm: [{ id: 'stage_name', builtin: 'stage_name', label: 'Name', type: 'short', required: true, enabled: true }] })
  assert.equal(d.capacity, null)
  assert.equal(normalizeEventData({}).capacity, 12)
  assert.ok(d.artistForm.some(f => f.builtin === 'email'))
  assert.equal(d.artistForm[0].label, 'Name')
})

test('helpers', () => {
  assert.equal(slugify('R&B Night: Vol. 2!'), 'r-and-b-night-vol-2')
  assert.equal(formatTime('19:30'), '7:30 PM')
  assert.equal(formatTime('00:00'), '12 AM')
})
