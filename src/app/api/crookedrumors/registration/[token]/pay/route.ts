import { NextRequest, NextResponse } from 'next/server'
import { getCrAdmin } from '@/lib/crooked/db'
import { createRegistrationCheckout, getEventById, REG_COLUMNS } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'

// Starts (or reuses) a Stripe Checkout for the registration fee. The amount
// always comes from the stored registration, never the browser.
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  try {
    if (!params.token || params.token.length < 16) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const { data: reg } = await getCrAdmin()
      .from('cr_event_registrations')
      .select(`${REG_COLUMNS}, checkout_session_id, checkout_created_at`)
      .eq('token', params.token)
      .maybeSingle()
    if (!reg) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const ev = await getEventById((reg as any).event_id)
    if (!ev) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (ev.status === 'cancelled') return NextResponse.json({ error: 'This event was cancelled.' }, { status: 400 })
    const url = await createRegistrationCheckout(ev, reg as any, req.nextUrl.origin)
    return NextResponse.json({ url })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not start payment' }, { status: 400 })
  }
}
