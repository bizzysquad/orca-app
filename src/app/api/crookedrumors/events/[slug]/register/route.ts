import { NextRequest, NextResponse } from 'next/server'
import { getCrAdmin } from '@/lib/crooked/db'
import { registrationWindow, validateRegistration, type RegKind, type Registration } from '@/lib/crooked/events'
import {
  autoStatus,
  createRegistrationCheckout,
  feeFor,
  getEventBySlug,
  isMissingTable,
  newToken,
  notifyAdminNewRegistration,
  REG_COLUMNS,
  sendToApplicant,
  statusUrl,
} from '@/lib/crooked/eventsDb'
import { getClientIp, hashIp } from '@/lib/rsvp/request'

export const dynamic = 'force-dynamic'

// Same layered spam controls as the Join the Team form: honeypot, minimum
// fill time, per IP limit counted from the table, strict validation. The
// unique (event, form, email) index stops duplicate registrations.
const MIN_FILL_MS = 3000
const IP_WINDOW_MIN = 60
const IP_MAX = 6

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    if (body.website) return NextResponse.json({ ok: true, statusUrl: null })
    const startedAt = Number(body.startedAt)
    if (!startedAt || Date.now() - startedAt < MIN_FILL_MS) return NextResponse.json({ ok: true, statusUrl: null })

    const kind: RegKind = body.kind === 'team' ? 'team' : 'artist'
    const ev = await getEventBySlug(params.slug)
    if (!ev || ev.status === 'draft') return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    const win = registrationWindow(ev, kind)
    if (!win.open) return NextResponse.json({ error: win.reason }, { status: 400 })

    const { value, errors } = validateRegistration(ev, kind, body, `tracks/${ev.id}/`)
    if (Object.keys(errors).length) return NextResponse.json({ error: 'Please fix the highlighted fields', fieldErrors: errors }, { status: 400 })

    const supabase = getCrAdmin()
    const ipHash = await hashIp(getClientIp(req))
    const { count: byIp, error: countErr } = await supabase
      .from('cr_event_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', new Date(Date.now() - IP_WINDOW_MIN * 60_000).toISOString())
    if (countErr) {
      console.error('[cr events register] db', countErr.message)
      return NextResponse.json({ error: 'Registration is temporarily unavailable. Please try again soon.' }, { status: 503 })
    }
    if ((byIp || 0) >= IP_MAX) return NextResponse.json({ error: 'Too many sign ups from this connection. Please try again later.' }, { status: 429 })

    const fee = feeFor(ev, kind)
    const payNow = fee > 0 && ev.data.paymentTiming === 'on_register'
    // When the fee is due up front, approval waits for the payment.
    const status = payNow ? 'pending' : await autoStatus(ev, kind)
    const payment_status = fee <= 0 ? 'not_required' : payNow ? 'due' : status === 'approved' ? 'requested' : 'not_required'

    const { data: row, error } = await supabase
      .from('cr_event_registrations')
      .insert({
        ...value,
        event_id: ev.id,
        kind,
        status,
        token: newToken(),
        fee_cents: fee,
        payment_status,
        ip_hash: ipHash,
        user_agent: (req.headers.get('user-agent') || '').slice(0, 300),
      })
      .select(`${REG_COLUMNS}, checkout_session_id, checkout_created_at`)
      .single()
    if (error?.code === '23505') {
      return NextResponse.json(
        { error: `You already ${kind === 'artist' ? 'applied' : 'signed up'} for this event with ${value.email}. Check your email for your status link, or reach out to us directly.` },
        { status: 409 }
      )
    }
    if (isMissingTable(error)) {
      console.error('[cr events register] tables missing: run supabase-migration-crookedrumor-events.sql')
      return NextResponse.json({ error: 'Registration is temporarily unavailable. Please try again soon.' }, { status: 503 })
    }
    if (error || !row) throw new Error(error?.message || 'Could not save registration')
    const reg = row as unknown as Registration

    const origin = req.nextUrl.origin
    // Emails never fail the submission.
    const message = status === 'approved' ? 'approved' : status === 'waitlisted' ? 'waitlisted' : 'submitted'
    await Promise.all([sendToApplicant(ev, reg, message, origin), notifyAdminNewRegistration(ev, reg, origin)])

    let checkoutUrl: string | null = null
    if (payNow) {
      try {
        checkoutUrl = await createRegistrationCheckout(ev, reg as any, origin)
      } catch (err) {
        console.error('[cr events register] checkout', err)
      }
    }
    return NextResponse.json({ ok: true, status, statusUrl: statusUrl(origin, reg.token), checkoutUrl })
  } catch (err: any) {
    console.error('[cr events register]', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
