import { NextRequest } from 'next/server'
import { checkRequest, checkTip } from '@/lib/gameroom/requests'
import { createCheckout, REQUESTS_NOT_SET_UP, REQUESTS_TABLE, stripeOrNull } from '@/lib/gameroom/payments'
import { checkWrite, db, ipHash, isMissingTable, json, overLimit, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Song requests and tips from guests. Always open (Hero, 2026-12-15).
// Free requests are saved straight to the queue. Paid requests and tips are
// saved as 'unpaid' and sent to Stripe Checkout; they join the queue once
// the payment is confirmed (thanks page or webhook).

const PER_HOUR = 10

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)
  if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true, queued: true })

  const checked = body.kind === 'tip' ? checkTip(body) : checkRequest(body)
  if (!checked.ok) return json({ error: checked.error }, 400)
  const input = checked.value
  const paid = input.cents > 0

  const stripe = paid ? stripeOrNull() : null
  if (paid && !stripe) return json({ error: 'Payments are not set up yet. Free requests still work.' }, 503)

  try {
    const hash = ipHash(req)
    if (await overLimit(REQUESTS_TABLE, hash, PER_HOUR, 60 * 60 * 1000)) {
      return json({ error: 'That is a lot of requests. Give the DJ a minute and try again later.' }, 429)
    }
    const supabase = db()
    const { data: row, error } = await supabase
      .from(REQUESTS_TABLE)
      .insert({
        kind: input.kind,
        amount_cents: input.cents,
        song: 'song' in input ? input.song : null,
        artist: 'artist' in input ? input.artist : null,
        name: input.name,
        note: input.note,
        status: paid ? 'unpaid' : 'queued',
        ip_hash: hash,
      })
      .select('id, kind, amount_cents, song, artist')
      .single()
    if (error) throw error
    if (!paid) return json({ ok: true, queued: true })

    const origin = req.nextUrl.origin
    try {
      const session = await createCheckout(stripe!, row, origin)
      const { error: saveErr } = await supabase.from(REQUESTS_TABLE).update({ stripe_session_id: session.id }).eq('id', row.id)
      if (saveErr) throw saveErr
      return json({ ok: true, url: session.url })
    } catch (err) {
      await supabase.from(REQUESTS_TABLE).delete().eq('id', row.id).eq('status', 'unpaid')
      console.error('[gameroom requests checkout]', err)
      return json({ error: 'Could not start the payment. Try again.' }, 502)
    }
  } catch (err) {
    if (isMissingTable(err)) return json({ error: REQUESTS_NOT_SET_UP }, 503)
    return serverError('gameroom requests', err)
  }
}
