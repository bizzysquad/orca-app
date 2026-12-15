// Node runtime only. Host API routes call requireHost and return the response
// it hands back when the caller is not signed in.
import { NextRequest, NextResponse } from 'next/server'
import { createHash, timingSafeEqual } from 'node:crypto'
import { GR_HOST_COOKIE, verifyHost } from './hostSession'

/** GAMEROOM_HOST_PASSWORD, else the Spades director password, else the RSVP owner password. */
export function hostPassword(): string | null {
  return (process.env.GAMEROOM_HOST_PASSWORD || process.env.SPADES_DIRECTOR_PASSWORD || process.env.RSVP_OWNER_PASSWORD || '').trim() || null
}

export function hostPasswordMatches(attempt: string): boolean {
  const expected = hostPassword()
  if (!expected || !attempt) return false
  return timingSafeEqual(createHash('sha256').update(attempt).digest(), createHash('sha256').update(expected).digest())
}

export async function requireHost(req: NextRequest): Promise<NextResponse | null> {
  const ok = await verifyHost(req.cookies.get(GR_HOST_COOKIE)?.value)
  return ok ? null : NextResponse.json({ error: 'Host login required' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
}
