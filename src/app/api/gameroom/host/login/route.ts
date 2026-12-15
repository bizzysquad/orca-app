import { NextRequest, NextResponse } from 'next/server'
import { hostPassword, hostPasswordMatches } from '@/lib/gameroom/hostAuth'
import { GR_HOST_COOKIE, GR_HOST_MAX_AGE, signHost, verifyHost } from '@/lib/gameroom/hostSession'
import { checkWrite, readBody } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const blocked = checkWrite(req)
  if (blocked) return blocked
  const body = await readBody(req)
  if (!hostPassword()) return NextResponse.json({ error: 'Host password is not configured' }, { status: 503 })
  if (!hostPasswordMatches(String(body?.password || ''))) {
    await new Promise(r => setTimeout(r, 700)) // slow down guessing
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 })
  }
  const token = await signHost()
  if (!token) return NextResponse.json({ error: 'Host sessions are not configured' }, { status: 503 })
  const res = NextResponse.json({ ok: true })
  res.cookies.set(GR_HOST_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: GR_HOST_MAX_AGE,
  })
  return res
}

export async function GET(req: NextRequest) {
  const ok = await verifyHost(req.cookies.get(GR_HOST_COOKIE)?.value)
  return NextResponse.json({ authenticated: ok }, { status: ok ? 200 : 401 })
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(GR_HOST_COOKIE)
  return res
}
