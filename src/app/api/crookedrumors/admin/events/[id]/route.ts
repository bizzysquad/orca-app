import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { EVENT_STATUSES, normalizeEventData, slugify, type Registration } from '@/lib/crooked/events'
import { getEventById, REG_COLUMNS, rowToEvent, sendToMany } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  const ev = await getEventById(params.id)
  if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  const supabase = getCrAdmin()
  const [{ data: regs }, { data: messages }] = await Promise.all([
    supabase.from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).order('created_at', { ascending: true }).limit(5000),
    supabase.from('cr_event_messages').select('id, registration_id, template, to_email, subject, ok, error, created_at').eq('event_id', ev.id).order('created_at', { ascending: false }).limit(300),
  ])
  return NextResponse.json({ event: ev, registrations: regs || [], messages: messages || [] })
}

// Save the event. notify: 'updated' emails approved applicants about the
// new details; 'cancelled' emails everyone still in the running.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  try {
    const body = await req.json()
    const current = await getEventById(params.id)
    if (!current) return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    if (body.expectedUpdatedAt && body.expectedUpdatedAt !== current.updated_at && !body.force) {
      return NextResponse.json({ error: 'This event was changed somewhere else since you opened it. Reload, or overwrite.', conflict: true }, { status: 409 })
    }
    const e = body.event || {}
    const name = String(e.name ?? current.name).trim().slice(0, 120)
    if (!name) return NextResponse.json({ error: 'Give the event a name' }, { status: 400 })
    const slug = slugify(String(e.slug ?? current.slug))
    const status = (EVENT_STATUSES as readonly string[]).includes(e.status) ? e.status : current.status
    const event_date = typeof e.event_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.event_date) ? e.event_date : e.event_date === null || e.event_date === '' ? null : current.event_date
    const patch = {
      name,
      slug,
      status,
      visibility: e.visibility === 'private' ? 'private' : 'public',
      archived: typeof e.archived === 'boolean' ? e.archived : current.archived,
      event_date,
      data: normalizeEventData(e.data ?? current.data),
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await getCrAdmin().from('cr_events').update(patch).eq('id', current.id).select('*').single()
    if (error?.code === '23505') return NextResponse.json({ error: 'Another event already uses that link. Pick a different one.' }, { status: 409 })
    if (error || !data) throw new Error(error?.message || 'Save failed')
    const ev = rowToEvent(data)

    let notified: { sent: number; failed: string[] } | null = null
    if (body.notify === 'updated' || body.notify === 'cancelled') {
      const statuses = body.notify === 'cancelled' ? ['approved', 'pending', 'waitlisted'] : ['approved']
      const { data: regs } = await getCrAdmin().from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).in('status', statuses)
      notified = await sendToMany(ev, (regs || []) as unknown as Registration[], body.notify, req.nextUrl.origin)
    }
    return NextResponse.json({ event: ev, notified })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Save failed' }, { status: 500 })
  }
}

// Only events nobody has signed up for can be deleted; archive the rest.
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  const supabase = getCrAdmin()
  const { count } = await supabase.from('cr_event_registrations').select('id', { count: 'exact', head: true }).eq('event_id', params.id)
  if (count) return NextResponse.json({ error: 'This event has registrations. Archive it instead.' }, { status: 400 })
  const { error } = await supabase.from('cr_events').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
