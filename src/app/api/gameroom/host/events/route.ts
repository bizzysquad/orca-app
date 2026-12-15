import { NextRequest } from 'next/server'
import { requireHost } from '@/lib/gameroom/hostAuth'
import { canMove, EVENT_STATUSES, normalizeSettings, parseEventInput, slugify, type EventRow, type EventStatus } from '@/lib/gameroom/events'
import { checkWrite, db, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Host only: list, create, edit (fields, settings, status) and delete events.

export async function GET(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  try {
    const { data, error } = await db().from('gr_events').select('*').order('created_at', { ascending: false }).limit(200)
    if (error) throw error
    return json({ events: ((data || []) as EventRow[]).map(e => ({ ...e, settings: normalizeSettings(e.settings) })) })
  } catch (err) {
    return serverError('gameroom host events', err)
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)
  const parsed = parseEventInput(body)
  if (!parsed.ok) return json({ error: parsed.error }, 400)
  const base = slugify(parsed.value.name!) || 'event'
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      const slug = attempt === 0 ? base : `${base.slice(0, 40)}-${Math.random().toString(36).slice(2, 6)}`
      const { data, error } = await db().from('gr_events')
        .insert({ ...parsed.value, slug, status: 'draft', settings: normalizeSettings(body.settings) })
        .select('*').limit(1)
      if (!error) return json({ event: { ...data![0], settings: normalizeSettings(data![0].settings) } })
      if ((error as any).code !== '23505') throw error // anything but a taken slug
    }
    return json({ error: 'Could not save that event. Try a slightly different name.' }, 409)
  } catch (err) {
    return serverError('gameroom host events', err)
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!body || !id) return json({ error: 'Pick an event' }, 400)
  try {
    const { data: rows, error: readErr } = await db().from('gr_events').select('*').eq('id', id).limit(1)
    if (readErr) throw readErr
    const current = rows?.[0] as EventRow | undefined
    if (!current) return json({ error: 'That event no longer exists' }, 404)

    const parsed = parseEventInput(body, true)
    if (!parsed.ok) return json({ error: parsed.error }, 400)
    const patch: Record<string, unknown> = { ...parsed.value, updated_at: new Date().toISOString() }
    if (body.settings !== undefined) patch.settings = normalizeSettings({ ...normalizeSettings(current.settings), ...(body.settings as object) })
    if (body.status !== undefined) {
      const to = body.status as EventStatus
      if (!EVENT_STATUSES.includes(to) || !canMove(current.status, to)) return json({ error: 'That status change is not allowed' }, 400)
      patch.status = to
      // Ending an event schedules its temporary data for cleanup.
      if (to === 'ended') {
        const hours = normalizeSettings(current.settings).retentionHours
        const expires = new Date(Date.now() + hours * 3600000).toISOString()
        await db().from('gr_rooms').update({ expires_at: expires }).eq('event_id', id)
        await db().from('gr_scores').update({ expires_at: expires }).eq('event_id', id)
        if (!current.ends_at && patch.ends_at === undefined) patch.ends_at = new Date().toISOString()
      }
    }
    const { data, error } = await db().from('gr_events').update(patch).eq('id', id).select('*').limit(1)
    if (error) throw error
    return json({ event: { ...data![0], settings: normalizeSettings(data![0].settings) } })
  } catch (err) {
    return serverError('gameroom host events', err)
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!id) return json({ error: 'Pick an event' }, 400)
  try {
    // Rooms, scores, questions and reports cascade; suggestions keep their text.
    const { error } = await db().from('gr_events').delete().eq('id', id)
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('gameroom host events', err)
  }
}
