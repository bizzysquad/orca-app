import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { defaultEventData, slugify } from '@/lib/crooked/events'
import { getEventById, isMissingTable, rowToEvent } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'

export interface EventSummary {
  artists: Record<string, number>
  team: Record<string, number>
  paidCents: number
}

// Every event (archived too) with registration totals per status.
export async function GET(req: NextRequest) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  const supabase = getCrAdmin()
  const { data, error } = await supabase.from('cr_events').select('*').order('event_date', { ascending: false, nullsFirst: true }).limit(500)
  if (error) return NextResponse.json({ events: [], dbReady: !isMissingTable(error), error: error.message })
  const { data: regs } = await supabase.from('cr_event_registrations').select('event_id, kind, status, amount_paid_cents').limit(20000)
  const summary: Record<string, EventSummary> = {}
  for (const r of regs || []) {
    const s = (summary[r.event_id] ||= { artists: {}, team: {}, paidCents: 0 })
    const bucket = r.kind === 'artist' ? s.artists : s.team
    bucket[r.status] = (bucket[r.status] || 0) + 1
    s.paidCents += r.amount_paid_cents || 0
  }
  return NextResponse.json({ events: (data || []).map(rowToEvent), summary, dbReady: true })
}

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base)
  const { data } = await getCrAdmin().from('cr_events').select('slug').like('slug', `${root}%`)
  const taken = new Set((data || []).map((x: any) => x.slug))
  if (!taken.has(root)) return root
  for (let i = 2; ; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`
}

// Create a blank event, or duplicate one (settings, forms, and messages are
// copied; registrations are not; the copy starts as a draft).
export async function POST(req: NextRequest) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  try {
    const body = await req.json().catch(() => ({}))
    let row: Record<string, unknown>
    if (body.duplicateOf) {
      const src = await getEventById(String(body.duplicateOf))
      if (!src) return NextResponse.json({ error: 'Event not found' }, { status: 404 })
      const name = `${src.name} (copy)`
      row = { name, slug: await uniqueSlug(name), status: 'draft', visibility: src.visibility, archived: false, event_date: null, data: { ...src.data, deadline: '' } }
    } else {
      const name = String(body.name || '').trim().slice(0, 120) || 'New event'
      row = { name, slug: await uniqueSlug(name), status: 'draft', visibility: 'public', archived: false, event_date: null, data: defaultEventData() }
    }
    const { data, error } = await getCrAdmin().from('cr_events').insert(row).select('*').single()
    if (error) throw new Error(isMissingTable(error) ? 'Run supabase-migration-crookedrumor-events.sql in Supabase first.' : error.message)
    return NextResponse.json({ event: rowToEvent(data) })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not create event' }, { status: 500 })
  }
}
