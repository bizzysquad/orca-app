// The one review system for the DJ Maskoff website and GameRoom (table
// dj_reviews). Pure rules here; the API routes do the database work.

import { looksLikeSpam } from './filter.ts'

export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'spam'
export type ReviewSource = 'website' | 'gameroom' | 'legacy'
export const REVIEW_STATUSES: ReviewStatus[] = ['pending', 'approved', 'rejected', 'spam']

export interface ReviewRow {
  id: string
  name: string | null
  rating: number
  review: string
  event_name: string | null
  rating_music: number | null
  rating_entertainment: number | null
  rating_games: number | null
  public_ok: boolean
  status: ReviewStatus
  source: ReviewSource
  created_at: string
  reviewed_at: string | null
}

export type NewReview = Omit<ReviewRow, 'id' | 'created_at' | 'reviewed_at'>

export const REVIEW_MAX = 1500

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function stars(v: unknown, required: boolean): number | null | undefined {
  if (v === undefined || v === null || v === '' || v === 0) return required ? undefined : null
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : undefined
}

/** Checks a guest's review. Everything new starts pending; obvious spam is filed as spam. */
export function parseReview(body: Record<string, unknown>, source: 'website' | 'gameroom'): { ok: true; row: NewReview } | { ok: false; error: string } {
  const review = typeof body.review === 'string' ? body.review.trim() : ''
  if (review.length < 3) return { ok: false, error: 'Write a few words about your experience' }
  if (review.length > REVIEW_MAX) return { ok: false, error: `Keep the review under ${REVIEW_MAX} characters` }
  const rating = stars(body.rating, true)
  if (rating == null) return { ok: false, error: 'Pick a star rating from 1 to 5' }
  const sub = { music: stars(body.rating_music, false), entertainment: stars(body.rating_entertainment, false), games: stars(body.rating_games, false) }
  if (sub.music === undefined || sub.entertainment === undefined || sub.games === undefined) return { ok: false, error: 'Ratings go from 1 to 5 stars' }
  const name = text(body.name, 40) || null
  const eventName = text(body.event_name ?? body.event_type, 80) || null
  return {
    ok: true,
    row: {
      name, rating, review, event_name: eventName,
      rating_music: sub.music, rating_entertainment: sub.entertainment, rating_games: sub.games,
      public_ok: body.public_ok !== false,
      status: looksLikeSpam(`${name || ''} ${review}`) ? 'spam' : 'pending',
      source,
    },
  }
}

export interface PublicReview {
  id: string
  name: string
  rating: number
  review: string
  event_name: string | null
  created_at: string
}

/** What the public sees: approved reviews the guest allowed us to show. */
export function toPublic(rows: ReviewRow[]): PublicReview[] {
  return rows
    .filter(r => r.status === 'approved' && r.public_ok)
    .map(r => ({ id: r.id, name: r.name || 'Guest', rating: r.rating, review: r.review, event_name: r.event_name, created_at: r.created_at }))
}
