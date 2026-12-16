// Song requests and tips. Pure rules shared by the guest page, the API, the
// DJ queue and the tests.
//
// Hero's rules (2026-12-15): requests are always open. Free requests go on
// the list with no promise they get played. Paid requests will be played and
// are not refundable. Tips: $2, $5, $10 or any amount from $1.

import { checkNickname, hasBlockedWord, moderationFlags } from './filter.ts'

export type PaidTier = 'request' | 'next' | 'now'
export type RequestKind = 'free' | PaidTier | 'tip'
export type RequestStatus = 'unpaid' | 'queued' | 'played' | 'skipped'

export interface Tier {
  id: 'free' | PaidTier
  label: string
  cents: number
  blurb: string
}

export const TIERS: Tier[] = [
  { id: 'free', label: 'Free request', cents: 0, blurb: 'Goes on the list. Not guaranteed to play.' },
  { id: 'request', label: 'Paid request', cents: 300, blurb: 'Guaranteed to play.' },
  { id: 'next', label: 'Next Up', cents: 500, blurb: 'Guaranteed, and jumps ahead of the line.' },
  { id: 'now', label: 'Play It Now', cents: 1000, blurb: 'Guaranteed, and goes to the very front.' },
]

export const PAID_TIERS: PaidTier[] = ['request', 'next', 'now']
export const TIP_PRESETS = [200, 500, 1000]
export const TIP_MIN = 100
export const TIP_MAX = 50000

export const SONG_MAX = 80
export const ARTIST_MAX = 60
export const NOTE_MAX = 140

export const REQUEST_RULES = 'Free requests are not guaranteed to play. Paid requests will be played. Payments are not refundable.'

export function tierFor(kind: RequestKind): Tier | undefined {
  return TIERS.find(t => t.id === kind)
}

export function isPaid(kind: RequestKind): kind is PaidTier {
  return (PAID_TIERS as string[]).includes(kind)
}

export function money(cents: number): string {
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`
}

function clean(raw: unknown, max: number): string {
  // eslint-disable-next-line no-control-regex
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max + 1)
}

type Checked<T> = { ok: true; value: T } | { ok: false; error: string }

/** The optional name and message shared by requests and tips. */
function checkWho(nameRaw: unknown, noteRaw: unknown): Checked<{ name: string | null; note: string | null }> {
  let name: string | null = null
  if (String(nameRaw ?? '').trim()) {
    const nick = checkNickname(nameRaw)
    if (!nick.ok) return { ok: false, error: nick.error === 'Try a different nickname' ? 'Try a different name' : nick.error }
    name = nick.nick
  }
  const note = clean(noteRaw, NOTE_MAX)
  if (note.length > NOTE_MAX) return { ok: false, error: `Keep the message under ${NOTE_MAX} characters` }
  if (note && hasBlockedWord(note)) return { ok: false, error: 'Keep the message clean' }
  const flags = moderationFlags(note)
  if (flags.includes('link') || flags.includes('email') || flags.includes('phone')) return { ok: false, error: 'No links or contact details in the message' }
  return { ok: true, value: { name, note: note || null } }
}

export interface RequestInput { kind: 'free' | PaidTier; song: string; artist: string | null; name: string | null; note: string | null; cents: number }
export interface TipInput { kind: 'tip'; name: string | null; note: string | null; cents: number }

export function checkRequest(body: Record<string, unknown>): Checked<RequestInput> {
  const kind = String(body.kind || '')
  const tier = TIERS.find(t => t.id === kind)
  if (!tier) return { ok: false, error: 'Pick free or a paid request' }
  const song = clean(body.song, SONG_MAX)
  if (song.length < 1) return { ok: false, error: 'What song do you want to hear?' }
  if (song.length > SONG_MAX) return { ok: false, error: `Keep the song under ${SONG_MAX} characters` }
  const artist = clean(body.artist, ARTIST_MAX)
  if (artist.length > ARTIST_MAX) return { ok: false, error: `Keep the artist under ${ARTIST_MAX} characters` }
  // Song titles can be explicit, so they are flagged for the DJ, not blocked.
  // Links and phone numbers are never a song.
  const flags = moderationFlags(`${song} ${artist}`)
  if (flags.includes('link') || flags.includes('email') || flags.includes('phone')) return { ok: false, error: 'Just the song and artist, please' }
  const who = checkWho(body.name, body.note)
  if (!who.ok) return who
  return { ok: true, value: { kind: tier.id, song, artist: artist || null, ...who.value, cents: tier.cents } }
}

/** Tip amount in cents from a preset or a typed dollar amount. */
export function tipCents(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(/[$,\s]/g, ''))
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

export function checkTip(body: Record<string, unknown>): Checked<TipInput> {
  const cents = Number(body.cents)
  if (!Number.isInteger(cents) || cents < TIP_MIN) return { ok: false, error: `Tips start at ${money(TIP_MIN)}` }
  if (cents > TIP_MAX) return { ok: false, error: `Tips go up to ${money(TIP_MAX)}` }
  const who = checkWho(body.name, body.note)
  if (!who.ok) return who
  return { ok: true, value: { kind: 'tip', ...who.value, cents } }
}

// ─── DJ queue ──────────────────────────────────────────────────────────────

const RANK: Record<string, number> = { now: 0, next: 1, request: 2, free: 3 }

export interface QueueRow { id: string; kind: RequestKind; status: RequestStatus; created_at: string; paid_at?: string | null }

/** Play It Now first, then Next Up, then paid, then free; oldest first in each. */
export function queueOrder<T extends QueueRow>(rows: T[]): T[] {
  const when = (r: T) => Date.parse(r.paid_at || r.created_at) || 0
  return rows
    .filter(r => r.kind !== 'tip' && r.status === 'queued')
    .sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) || when(a) - when(b))
}

/** What the DJ may do with a row. Paid requests can only be marked played. */
export function canMove(kind: RequestKind, from: RequestStatus, to: RequestStatus): boolean {
  if (from === 'unpaid' || to === 'unpaid') return false
  if (from === to) return false
  if (kind === 'tip') return to === 'played' || to === 'queued' // seen / unseen
  if (isPaid(kind)) return to === 'played' || to === 'queued'
  return true // free: played, skipped, or back on the list
}
