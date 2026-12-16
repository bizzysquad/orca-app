// Server only helpers for /api/reviews/* and /api/gameroom/*.

import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient as createSessionClient } from '@/lib/supabase/server'

// Service role client. The gr_* and dj_reviews tables give the browser roles
// no access at all, so every read and write goes through here.
// cache: 'no-store' keeps Next from caching supabase-js GETs.
export function db() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
}

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store, max-age=0' } })
}

/** Salted hash of the caller's IP, for rate limits. Raw IPs are never stored. */
export function ipHash(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for')
  const ip = (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || '0.0.0.0').trim()
  const salt = process.env.GAMEROOM_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'gameroom'
  return createHash('sha256').update(`gameroom:${salt}:${ip}`).digest('hex').slice(0, 32)
}

/**
 * Writes must be same-site JSON. A form on another site cannot send this
 * content type without a CORS preflight, and the Origin check catches the rest.
 */
export function checkWrite(req: NextRequest): NextResponse | null {
  const ct = req.headers.get('content-type') || ''
  if (!ct.toLowerCase().startsWith('application/json')) return json({ error: 'JSON body required' }, 415)
  const origin = req.headers.get('origin')
  if (origin) {
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || ''
    try {
      if (new URL(origin).host !== host) return json({ error: 'Cross site request blocked' }, 403)
    } catch {
      return json({ error: 'Cross site request blocked' }, 403)
    }
  }
  return null
}

export async function readBody(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

/** True when this many rows from the same IP hash landed in the window. */
export async function overLimit(table: string, hash: string, max: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs).toISOString()
  const { count, error } = await db().from(table).select('id', { count: 'exact', head: true }).eq('ip_hash', hash).gte('created_at', since)
  if (error) throw error
  return (count || 0) >= max
}

export function isMissingTable(err: unknown): boolean {
  const msg = String((err as any)?.message || '')
  return (err as any)?.code === '42P01' || /relation .* does not exist|Could not find the table/i.test(msg)
}

export const NOT_SET_UP = 'GameRoom is not set up yet. Run supabase-migration-gameroom.sql.'

export function serverError(tag: string, err: unknown): NextResponse {
  if (isMissingTable(err)) return json({ error: NOT_SET_UP }, 503)
  console.error(`[${tag}]`, err)
  return json({ error: 'Something went wrong. Try again.' }, 500)
}

/**
 * True only for the ORCA owner (signed in with ADMIN_EMAIL). ORCA signup is
 * open to anyone, so "has an ORCA login" is not enough for owner tools like
 * review moderation or the song request queue.
 */
export async function isOwner(): Promise<boolean> {
  const owner = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  if (!owner) return false
  try {
    const supabase = await createSessionClient()
    const { data: { user } } = await supabase.auth.getUser()
    return !!user?.email && user.email.toLowerCase() === owner
  } catch {
    return false
  }
}

/** 401 response unless the caller is the ORCA owner. */
export async function requireOwner(): Promise<NextResponse | null> {
  return (await isOwner()) ? null : json({ error: 'Not allowed' }, 401)
}
