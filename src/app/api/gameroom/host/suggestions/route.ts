import { NextRequest } from 'next/server'
import { requireHost } from '@/lib/gameroom/hostAuth'
import { checkWrite, db, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Host only: read Help Us Level Up submissions and move them through statuses.

const SUGGESTION_STATUSES = ['new', 'review', 'planned', 'building', 'done', 'archived'] as const

export async function GET(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  try {
    const { data, error } = await db().from('gr_suggestions')
      .select('id, category, nickname, message, status, created_at, updated_at, event_id')
      .order('created_at', { ascending: false }).limit(500)
    if (error) throw error
    return json({ suggestions: data || [] })
  } catch (err) {
    return serverError('gameroom host suggestions', err)
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const id = typeof body?.id === 'string' ? body.id : ''
  const status = String(body?.status || '')
  if (!id || !(SUGGESTION_STATUSES as readonly string[]).includes(status)) return json({ error: 'Pick a suggestion and a status' }, 400)
  try {
    const { error } = await db().from('gr_suggestions').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('gameroom host suggestions', err)
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!id) return json({ error: 'Pick a suggestion' }, 400)
  try {
    const { error } = await db().from('gr_suggestions').delete().eq('id', id)
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('gameroom host suggestions', err)
  }
}
