import { NextRequest } from 'next/server'
import { canMove, type RequestKind, type RequestStatus } from '@/lib/gameroom/requests'
import { moderationFlags } from '@/lib/gameroom/filter'
import { isOwner, REQUESTS_NOT_SET_UP, REQUESTS_TABLE } from '@/lib/gameroom/payments'
import { checkWrite, db, isMissingTable, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// The DJ's song request queue and tips, in ORCA > DJ Maskoff > Songs.
// Owner only (ADMIN_EMAIL), because it shows payments and guest names.

const COLUMNS = 'id, kind, amount_cents, song, artist, name, note, status, paid_at, done_at, created_at'

export async function GET() {
  if (!(await isOwner())) return json({ error: 'Not allowed' }, 401)
  try {
    const supabase = db()
    const since = new Date(Date.now() - 14 * 86400000).toISOString()
    // Everything still waiting (any age: paid requests are owed a play),
    // plus the last two weeks of played, skipped and tips.
    const [open, recent] = await Promise.all([
      supabase.from(REQUESTS_TABLE).select(COLUMNS).eq('status', 'queued').order('created_at').limit(500),
      supabase.from(REQUESTS_TABLE).select(COLUMNS).in('status', ['played', 'skipped']).gte('created_at', since).order('created_at', { ascending: false }).limit(500),
    ])
    if (open.error) throw open.error
    if (recent.error) throw recent.error
    const rows = [...(open.data || []), ...(recent.data || [])].map(r => ({ ...r, flags: moderationFlags(`${r.song || ''} ${r.artist || ''} ${r.note || ''}`) }))
    return json({ rows })
  } catch (err) {
    if (isMissingTable(err)) return json({ error: REQUESTS_NOT_SET_UP }, 503)
    return serverError('gameroom requests admin', err)
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isOwner())) return json({ error: 'Not allowed' }, 401)
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const id = typeof body?.id === 'string' ? body.id : ''
  const to = String(body?.status || '') as RequestStatus
  if (!id || !['queued', 'played', 'skipped'].includes(to)) return json({ error: 'Pick a request and a status' }, 400)
  try {
    const supabase = db()
    const { data: row, error } = await supabase.from(REQUESTS_TABLE).select('kind, status').eq('id', id).maybeSingle()
    if (error) throw error
    if (!row) return json({ error: 'That request is gone' }, 404)
    if (!canMove(row.kind as RequestKind, row.status as RequestStatus, to)) {
      return json({ error: row.kind !== 'free' && to === 'skipped' ? 'Paid requests have to be played' : 'Cannot do that to this request' }, 400)
    }
    const { error: upErr } = await supabase
      .from(REQUESTS_TABLE)
      .update({ status: to, done_at: to === 'queued' ? null : new Date().toISOString() })
      .eq('id', id)
      .eq('status', row.status)
    if (upErr) throw upErr
    return json({ ok: true })
  } catch (err) {
    if (isMissingTable(err)) return json({ error: REQUESTS_NOT_SET_UP }, 503)
    return serverError('gameroom requests admin', err)
  }
}
