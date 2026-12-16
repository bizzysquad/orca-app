// Server only: Stripe and owner checks for song requests and tips.
//
// Same Stripe account as RSVP, BizzyPlug and Crooked Rumor (STRIPE_SECRET_KEY).
// A payment is confirmed two ways, and either one is enough: the thanks page
// checks the Checkout session directly, and the shared webhook
// (/api/rsvp/stripe-webhook) routes sessions with metadata.source 'gameroom'
// to markPaid. markPaid only moves an 'unpaid' row, so running twice is safe.

import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { money, tierFor, type RequestKind } from './requests'
import { db } from './server'

export const REQUESTS_TABLE = 'gr_song_requests'
export const REQUESTS_NOT_SET_UP = 'Song requests are not set up yet. Run supabase-migration-gameroom-requests.sql.'

export function stripeOrNull(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  return key ? new Stripe(key) : null
}

interface PayRow { id: string; kind: RequestKind; amount_cents: number; song: string | null; artist: string | null }

export async function createCheckout(stripe: Stripe, row: PayRow, origin: string): Promise<{ id: string; url: string }> {
  const isTip = row.kind === 'tip'
  const what = isTip ? 'Tip for DJ Maskoff' : `${tierFor(row.kind)?.label || 'Song request'}: ${row.song}${row.artist ? ` by ${row.artist}` : ''}`
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: row.amount_cents,
        product_data: {
          name: isTip ? 'Tip the DJ' : `Song request (${tierFor(row.kind)?.label})`,
          description: `${what.slice(0, 200)} · Not refundable`,
        },
      },
    }],
    payment_intent_data: { description: `GameRoom ${isTip ? 'tip' : 'song request'} ${money(row.amount_cents)}` },
    metadata: { source: 'gameroom', requestId: row.id, kind: row.kind },
    success_url: `${origin}/gameroom/request/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/gameroom/request?canceled=${isTip ? 'tip' : 'request'}`,
  })
  if (!session.url) throw new Error('Could not start checkout')
  return { id: session.id, url: session.url }
}

/** Marks the request or tip paid if Stripe says so. Returns the row, or null. */
export async function markPaid(session: any): Promise<{ id: string; kind: RequestKind; amount_cents: number; song: string | null } | null> {
  if (session?.metadata?.source !== 'gameroom') return null
  const id = String(session.metadata.requestId || '')
  if (!id || session.payment_status !== 'paid') return null
  const supabase = db()
  const { error } = await supabase
    .from(REQUESTS_TABLE)
    .update({ status: 'queued', paid_at: new Date().toISOString(), amount_cents: session.amount_total ?? undefined })
    .eq('id', id)
    .eq('stripe_session_id', session.id)
    .eq('status', 'unpaid')
  if (error) throw error
  const { data, error: readErr } = await supabase.from(REQUESTS_TABLE).select('id, kind, amount_cents, song, stripe_session_id').eq('id', id).maybeSingle()
  if (readErr) throw readErr
  // The session must be the one this row was created with.
  if (!data || data.stripe_session_id !== session.id) return null
  return data
}

/** Only the ORCA owner (ADMIN_EMAIL) runs the request queue: ORCA signup is open to anyone. */
export async function isOwner(): Promise<boolean> {
  const owner = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  if (!owner) return false
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    return !!user?.email && user.email.toLowerCase() === owner
  } catch {
    return false
  }
}
