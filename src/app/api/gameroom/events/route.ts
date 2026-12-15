import { NextRequest } from 'next/server'
import { toPublicEvent, type EventRow } from '@/lib/gameroom/events'
import { db, isMissingTable, json, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Public: GET ?slug=<slug> for one event (QR landing), or no slug for the
// events that are live right now. Drafts never show.

export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get('slug') || '').trim().toLowerCase()
  try {
    if (slug) {
      const { data, error } = await db().from('gr_events').select('*').eq('slug', slug).limit(1)
      if (error) throw error
      const event = data?.[0] ? toPublicEvent(data[0] as EventRow) : null
      return event ? json({ event }) : json({ error: 'We could not find that event' }, 404)
    }
    const { data, error } = await db().from('gr_events').select('*').eq('status', 'live').order('starts_at', { ascending: true, nullsFirst: false }).limit(20)
    if (error) throw error
    return json({ events: ((data || []) as EventRow[]).map(toPublicEvent).filter(Boolean) })
  } catch (err) {
    if (isMissingTable(err)) return json({ events: [] })
    return serverError('gameroom events', err)
  }
}
