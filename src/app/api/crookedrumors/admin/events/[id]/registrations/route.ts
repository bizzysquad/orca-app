import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { ATTENDANCE, PAYMENT_STATUSES, REG_STATUSES, type Registration } from '@/lib/crooked/events'
import { getEventById, PRIVATE_BUCKET, recordManualPayment, REG_COLUMNS, sendToApplicant, setRegistrationStatus } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// One endpoint for every change to registrations, single or bulk:
// { ids: [...], action, ...fields }. Returns the updated rows.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  try {
    const body = await req.json()
    const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 1000) : []
    if (!ids.length) return NextResponse.json({ error: 'Nothing selected' }, { status: 400 })
    const ev = await getEventById(params.id)
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    const supabase = getCrAdmin()
    const { data: rows, error } = await supabase.from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).in('id', ids)
    if (error) throw new Error(error.message)
    const regs = (rows || []) as unknown as Registration[]
    const origin = req.nextUrl.origin
    const now = new Date().toISOString()
    const updated: Registration[] = []
    const failed: string[] = []

    const simple = async (r: Registration, patch: Record<string, unknown>) => {
      const { data, error } = await supabase.from('cr_event_registrations').update({ ...patch, updated_at: now }).eq('id', r.id).select(REG_COLUMNS).single()
      if (error) throw new Error(error.message)
      updated.push(data as unknown as Registration)
    }

    for (const r of regs) {
      try {
        switch (body.action) {
          case 'status': {
            if (!(REG_STATUSES as readonly string[]).includes(body.status)) throw new Error('Invalid status')
            updated.push(await setRegistrationStatus(ev, r, body.status, { email: body.email !== false, origin }))
            break
          }
          case 'notes':
            await simple(r, { admin_notes: String(body.admin_notes ?? '').slice(0, 5000) })
            break
          case 'slot':
            await simple(r, {
              ...(body.slot_time !== undefined ? { slot_time: String(body.slot_time).slice(0, 40) } : {}),
              ...(body.slot_order !== undefined ? { slot_order: body.slot_order === null ? null : Math.round(Number(body.slot_order)) } : {}),
            })
            break
          case 'lineup': {
            // body.order = registration ids in performance order
            const order: string[] = Array.isArray(body.order) ? body.order.map(String) : []
            const i = order.indexOf(r.id)
            await simple(r, { slot_order: i < 0 ? null : i + 1 })
            break
          }
          case 'attendance':
            if (!(ATTENDANCE as readonly string[]).includes(body.attendance)) throw new Error('Invalid attendance')
            await simple(r, { attendance: body.attendance })
            break
          case 'fee': {
            const fee = Math.max(0, Math.round(Number(body.fee_cents) || 0))
            const settled = r.payment_status === 'paid' || r.payment_status === 'waived' || r.payment_status === 'refunded'
            const payment_status = settled ? r.payment_status : fee <= 0 ? 'not_required' : r.status === 'approved' ? 'requested' : r.payment_status === 'due' ? 'due' : 'not_required'
            await simple(r, { fee_cents: fee, payment_status: fee > 0 && r.amount_paid_cents >= fee ? 'paid' : payment_status })
            break
          }
          case 'payment_status':
            if (!(PAYMENT_STATUSES as readonly string[]).includes(body.payment_status)) throw new Error('Invalid payment status')
            await simple(r, { payment_status: body.payment_status })
            break
          case 'manual_payment': {
            const cents = Math.round(Number(body.amount_cents) || 0)
            if (cents <= 0) throw new Error('Enter an amount')
            const res = await recordManualPayment(r.id, cents, String(body.note || 'Recorded by admin'))
            if (res) updated.push(res)
            break
          }
          case 'request_payment': {
            if (r.fee_cents <= 0) throw new Error(`${r.name} has no fee`)
            if (r.payment_status === 'paid' || r.payment_status === 'waived') throw new Error(`${r.name} is already settled`)
            const { data } = await supabase.from('cr_event_registrations').update({ payment_status: 'requested', updated_at: now }).eq('id', r.id).select(REG_COLUMNS).single()
            const fresh = (data || r) as unknown as Registration
            const sent = await sendToApplicant(ev, fresh, 'payment_request', origin)
            if (!sent.ok) throw new Error(`${r.email}: ${sent.error}`)
            updated.push(fresh)
            break
          }
          case 'delete': {
            const paths = (r.tracks || []).map(t => t.path).filter(Boolean)
            if (paths.length) await supabase.storage.from(PRIVATE_BUCKET).remove(paths)
            const { error } = await supabase.from('cr_event_registrations').delete().eq('id', r.id)
            if (error) throw new Error(error.message)
            break
          }
          default:
            throw new Error('Unknown action')
        }
      } catch (err: any) {
        failed.push(err.message || `${r.name}: failed`)
      }
    }
    return NextResponse.json({ registrations: updated, deleted: body.action === 'delete' ? regs.map(r => r.id) : [], failed })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Update failed' }, { status: 500 })
  }
}
