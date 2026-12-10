import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { MESSAGE_KEYS, type MessageKey, type Registration } from '@/lib/crooked/events'
import { getEventById, REG_COLUMNS, sendDueReminders, sendToMany } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Individual or mass email to applicants.
//  { ids, subject, body }  custom message (placeholders work)
//  { ids, template }       one of the event's saved templates
//  { reminders: true }     send the reminder now to approved applicants who
//                          have not had one yet
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  try {
    const body = await req.json()
    const ev = await getEventById(params.id)
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 })

    if (body.reminders) {
      const report = await sendDueReminders(req.nextUrl.origin, ev.id)
      const sent = report.reduce((s, r) => s + r.sent, 0)
      return NextResponse.json({ sent, failed: report.reduce((s, r) => s + r.failed, 0) ? ['Some reminders failed. See the message log.'] : [] })
    }

    const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 1000) : []
    if (!ids.length) return NextResponse.json({ error: 'Pick at least one person' }, { status: 400 })
    let message: MessageKey | { subject: string; body: string }
    if (body.template) {
      if (!(MESSAGE_KEYS as readonly string[]).includes(body.template)) return NextResponse.json({ error: 'Unknown template' }, { status: 400 })
      message = body.template
    } else {
      const subject = String(body.subject || '').trim().slice(0, 200)
      const text = String(body.body || '').trim().slice(0, 10000)
      if (!subject || !text) return NextResponse.json({ error: 'Add a subject and a message' }, { status: 400 })
      message = { subject, body: text }
    }
    const { data: regs, error } = await getCrAdmin().from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).in('id', ids)
    if (error) throw new Error(error.message)
    const result = await sendToMany(ev, (regs || []) as unknown as Registration[], message, req.nextUrl.origin)
    return NextResponse.json(result)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Send failed' }, { status: 500 })
  }
}
