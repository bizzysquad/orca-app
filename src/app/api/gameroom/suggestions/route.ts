import { NextRequest } from 'next/server'
import { looksLikeSpam } from '@/lib/gameroom/filter'
import { SUGGESTION_CATEGORIES } from '@/lib/gameroom/registry'
import { checkWrite, db, ipHash, json, overLimit, readBody, serverError } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Help Us Level Up. Guests submit; suggestions stay private (no public read).

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!body) return json({ error: 'Invalid request' }, 400)
  if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true })

  const category = String(body.category || '')
  if (!SUGGESTION_CATEGORIES.some(c => c.id === category)) return json({ error: 'Pick what your suggestion is about' }, 400)
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (message.length < 3) return json({ error: 'Tell us a little more' }, 400)
  if (message.length > 1500) return json({ error: 'Keep it under 1500 characters' }, 400)
  const nickname = typeof body.nickname === 'string' ? body.nickname.replace(/\s+/g, ' ').trim().slice(0, 40) || null : null

  try {
    const hash = ipHash(req)
    if (await overLimit('gr_suggestions', hash, 5, 60 * 60 * 1000)) {
      return json({ error: 'Thanks! We got several from you already. Try again later.' }, 429)
    }
    const { error } = await db().from('gr_suggestions').insert({
      category, message, nickname, ip_hash: hash,
      status: looksLikeSpam(message) ? 'archived' : 'new',
    })
    if (error) throw error
    return json({ ok: true })
  } catch (err) {
    return serverError('gameroom suggestions', err)
  }
}
