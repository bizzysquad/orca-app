import { NextRequest } from 'next/server'
import { requireUser } from '@/lib/supabase/requireUser'
import { moderationFlags } from '@/lib/gameroom/filter'
import { REVIEW_STATUSES, type ReviewRow, type ReviewStatus } from '@/lib/gameroom/reviews'
import { checkWrite, db, json, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Review moderation for the owner (ORCA login required). Used by the
// Customer reviews panel in ORCA > DJ Maskoff > Settings.

export async function GET() {
  const denied = await requireUser()
  if (denied) return denied
  try {
    const { data, error } = await db()
      .from('dj_reviews')
      .select('id, name, rating, review, event_name, rating_music, rating_entertainment, rating_games, public_ok, status, source, created_at, reviewed_at')
      .order('created_at', { ascending: false })
      .limit(500)
    if (error) throw error
    const reviews = ((data || []) as ReviewRow[]).map(r => ({ ...r, flags: moderationFlags(`${r.name || ''} ${r.review}`) }))
    return json({ reviews })
  } catch (err) {
    return serverError('reviews admin', err)
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireUser()
  if (denied) return denied
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  const id = typeof body?.id === 'string' ? body.id : ''
  const status = body?.status as ReviewStatus
  if (!id || !REVIEW_STATUSES.includes(status)) return json({ error: 'Pick a review and a status' }, 400)
  try {
    const { error } = await db().from('dj_reviews').update({ status, reviewed_at: new Date().toISOString() }).eq('id', id)
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('reviews admin', err)
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireUser()
  if (denied) return denied
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!id) return json({ error: 'Pick a review' }, 400)
  try {
    const { error } = await db().from('dj_reviews').delete().eq('id', id)
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('reviews admin', err)
  }
}
