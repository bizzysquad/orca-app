import { NextRequest } from 'next/server'
import { parseReview, toPublic, type ReviewRow } from '@/lib/gameroom/reviews'
import { checkWrite, db, ipHash, isMissingTable, json, overLimit, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Shared reviews for the DJ Maskoff website and GameRoom.
// GET: approved reviews the guest allowed to be public. POST: a new review,
// which waits for approval in the DJ admin (ORCA > DJ Maskoff > Settings).

const PUBLIC_LIMIT = 60

export async function GET() {
  try {
    const { data, error } = await db()
      .from('dj_reviews')
      .select('*')
      .eq('status', 'approved')
      .eq('public_ok', true)
      .order('created_at', { ascending: false })
      .limit(PUBLIC_LIMIT)
    if (error) throw error
    return json({ reviews: toPublic((data || []) as ReviewRow[]) })
  } catch (err) {
    // Before the migration runs, keep showing the approved reviews the DJ
    // site stored in profiles.local_data, read only.
    if (isMissingTable(err)) return json({ reviews: await legacyReviews() })
    return serverError('reviews', err)
  }
}

async function legacyReviews() {
  try {
    const { data } = await db().from('profiles').select('local_data').not('local_data->orca-dj-testimonials', 'is', null).limit(1)
    const list = (data?.[0]?.local_data as any)?.['orca-dj-testimonials']
    if (!Array.isArray(list)) return []
    return list
      .filter((t: any) => t && t.status === 'approved' && t.review)
      .map((t: any) => ({ id: String(t.id), name: t.name || 'Guest', rating: Number(t.rating) || 5, review: String(t.review), event_name: t.event_type || null, created_at: t.created_at || null }))
  } catch {
    return []
  }
}

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)

  // Hidden form field people never see. Bots fill it; pretend it worked.
  if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true })

  const source = body.source === 'gameroom' ? 'gameroom' : 'website'
  const parsed = parseReview(body, source)
  if (!parsed.ok) return json({ error: parsed.error }, 400)

  try {
    const hash = ipHash(req)
    if (await overLimit('dj_reviews', hash, 3, 60 * 60 * 1000)) {
      return json({ error: 'Thanks! We already got a few reviews from you. Try again later.' }, 429)
    }
    const { error } = await db().from('dj_reviews').insert({ ...parsed.row, ip_hash: hash })
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('reviews', err)
  }
}
