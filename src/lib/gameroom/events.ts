// GameRoom events (table gr_events). Pure rules shared by the host API, the
// public event API and the guest pages.

import { GAMES } from './registry.ts'

export type EventStatus = 'draft' | 'live' | 'ended'
export const EVENT_STATUSES: EventStatus[] = ['draft', 'live', 'ended']

export interface EventSettings {
  /** Games turned off for this event (ids). Everything else is on. */
  off: string[]
  /** Mature question categories allowed at all. */
  mature: boolean
  /** Seconds per question. */
  timers: { trivia: number; capFacts: number }
  /** Hours temporary event data (rooms, scores) is kept after the event ends. */
  retentionHours: number
}

export const DEFAULT_SETTINGS: EventSettings = {
  off: [],
  mature: false,
  timers: { trivia: 20, capFacts: 10 },
  retentionHours: 24,
}

export const TIMER_LIMITS = { min: 5, max: 60 }

export interface EventRow {
  id: string
  slug: string
  name: string
  venue: string | null
  location: string | null
  starts_at: string | null
  ends_at: string | null
  status: EventStatus
  settings: unknown
  created_at: string
  updated_at: string
}

const clampInt = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback
}

const KNOWN = new Set(GAMES.map(g => g.id))

export function normalizeSettings(raw: unknown): EventSettings {
  const x = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {}
  const timers = x.timers && typeof x.timers === 'object' ? x.timers : {}
  return {
    off: Array.isArray(x.off) ? Array.from(new Set(x.off.filter((id: unknown) => typeof id === 'string' && KNOWN.has(id)))) as string[] : [],
    mature: x.mature === true,
    timers: {
      trivia: clampInt(timers.trivia, TIMER_LIMITS.min, TIMER_LIMITS.max, DEFAULT_SETTINGS.timers.trivia),
      capFacts: clampInt(timers.capFacts, TIMER_LIMITS.min, TIMER_LIMITS.max, DEFAULT_SETTINGS.timers.capFacts),
    },
    retentionHours: clampInt(x.retentionHours, 1, 24 * 14, DEFAULT_SETTINGS.retentionHours),
  }
}

export function slugify(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)
}

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function when(v: unknown): string | null | undefined {
  if (v === null || v === '') return null
  if (typeof v !== 'string') return undefined
  const ms = Date.parse(v)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined
}

export interface EventInput {
  name: string
  venue: string | null
  location: string | null
  starts_at: string | null
  ends_at: string | null
}

/** Checks the editable event fields. `partial` allows leaving fields out (for edits). */
export function parseEventInput(body: Record<string, unknown>, partial = false): { ok: true; value: Partial<EventInput> } | { ok: false; error: string } {
  const value: Partial<EventInput> = {}
  if (!partial || body.name !== undefined) {
    const name = text(body.name, 80)
    if (name.length < 2) return { ok: false, error: 'Give the event a name' }
    value.name = name
  }
  for (const k of ['venue', 'location'] as const) {
    if (!partial || body[k] !== undefined) value[k] = text(body[k], 120) || null
  }
  for (const k of ['starts_at', 'ends_at'] as const) {
    if (!partial || body[k] !== undefined) {
      const t = when(body[k] ?? null)
      if (t === undefined) return { ok: false, error: 'Pick a valid date and time' }
      value[k] = t
    }
  }
  const s = value.starts_at ?? null
  const e = value.ends_at ?? null
  if (s && e && Date.parse(e) <= Date.parse(s)) return { ok: false, error: 'The end time has to be after the start' }
  return { ok: true, value }
}

/** Allowed status moves. An ended event can go live again (rescheduled night). */
export function canMove(from: EventStatus, to: EventStatus): boolean {
  if (from === to) return false
  if (to === 'draft') return from === 'live'
  return true
}

export interface PublicEvent {
  slug: string
  name: string
  venue: string | null
  location: string | null
  starts_at: string | null
  ends_at: string | null
  status: EventStatus
  games: string[]
  mature: boolean
  timers: EventSettings['timers']
}

/** What guests see. Drafts are never public. */
export function toPublicEvent(row: EventRow): PublicEvent | null {
  if (row.status === 'draft') return null
  const s = normalizeSettings(row.settings)
  return {
    slug: row.slug, name: row.name, venue: row.venue, location: row.location,
    starts_at: row.starts_at, ends_at: row.ends_at, status: row.status,
    games: GAMES.filter(g => g.status !== 'soon' && !s.off.includes(g.id)).map(g => g.id),
    mature: s.mature, timers: s.timers,
  }
}
