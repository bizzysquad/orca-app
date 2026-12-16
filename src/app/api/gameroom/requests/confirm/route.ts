import { NextRequest } from 'next/server'
import { markPaid, REQUESTS_NOT_SET_UP, REQUESTS_TABLE, stripeOrNull } from '@/lib/gameroom/payments'
import { db, isMissingTable, json, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// The thanks page calls this after Stripe Checkout. It asks Stripe about the
// session directly, so the request joins the queue even if the webhook is
// slow. Returns only what the guest already knows (kind, song, amount).

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get('session_id') || ''
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return json({ error: 'Missing payment' }, 400)
  const stripe = stripeOrNull()
  if (!stripe) return json({ error: 'Payments are not set up yet' }, 503)
  try {
    let session: any
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId)
    } catch {
      return json({ error: 'We could not find that payment' }, 404)
    }
    if (session.metadata?.source !== 'gameroom') return json({ error: 'We could not find that payment' }, 404)
    if (session.payment_status !== 'paid') return json({ paid: false })
    await markPaid(session)
    const { data, error } = await db()
      .from(REQUESTS_TABLE)
      .select('kind, amount_cents, song, artist, status')
      .eq('stripe_session_id', sessionId)
      .maybeSingle()
    if (error) throw error
    if (!data) return json({ error: 'We could not find that payment' }, 404)
    return json({ paid: true, kind: data.kind, cents: data.amount_cents, song: data.song, artist: data.artist })
  } catch (err) {
    if (isMissingTable(err)) return json({ error: REQUESTS_NOT_SET_UP }, 503)
    return serverError('gameroom requests confirm', err)
  }
}
