import { NextRequest, NextResponse } from 'next/server'
import { getCrAdmin } from '@/lib/crooked/db'
import { getStripe } from '@/lib/crooked/stripe'
import { amountDue, getEventById, handleEventPayment, REG_COLUMNS } from '@/lib/crooked/eventsDb'
import type { Registration } from '@/lib/crooked/events'

export const dynamic = 'force-dynamic'

// Applicant facing view of one registration (the token is the secret).
// When Stripe sends them back with ?session_id=..., verify it here so the
// page shows "paid" right away even if the webhook hasn't landed yet.
export async function GET(req: NextRequest, { params }: { params: { token: string } }) {
  if (!params.token || params.token.length < 16) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data } = await getCrAdmin().from('cr_event_registrations').select(REG_COLUMNS).eq('token', params.token).maybeSingle()
  let reg = data as unknown as Registration | null
  if (!reg) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const sessionId = req.nextUrl.searchParams.get('session_id')
  if (sessionId && /^cs_\w+$/.test(sessionId)) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(sessionId)
      if (session.metadata?.registrationId === reg.id) reg = (await handleEventPayment(session as any, req.nextUrl.origin)) || reg
    } catch (err) {
      console.error('[cr events verify]', err)
    }
  }

  const ev = await getEventById(reg.event_id)
  if (!ev) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({
    registration: {
      kind: reg.kind,
      status: reg.status,
      name: reg.name,
      email: reg.email,
      payment_status: reg.payment_status,
      fee_cents: reg.fee_cents,
      amount_paid_cents: reg.amount_paid_cents,
      amount_due_cents: reg.status === 'declined' || reg.status === 'withdrawn' ? 0 : amountDue(reg),
      slot_time: reg.status === 'approved' ? reg.slot_time : '',
      created_at: reg.created_at,
    },
    event: {
      slug: ev.slug,
      name: ev.name,
      status: ev.status,
      event_date: ev.event_date,
      startTime: ev.data.startTime,
      endTime: ev.data.endTime,
      checkInTime: ev.data.checkInTime,
      venueName: ev.data.venueName,
      venueAddress: ev.data.venueAddress,
      flyerUrl: ev.data.flyerUrl,
      autoApprove: reg.kind === 'artist' ? ev.data.autoApproveArtists : ev.data.autoApproveTeam,
    },
  })
}
