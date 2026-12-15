import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { STAFF_SESSION_COOKIE, verifyStaffSession } from '@/lib/rsvp/session'
import { CR_ADMIN_COOKIE, verifyCrAdmin } from '@/lib/crooked/session'
import { GR_HOST_COOKIE, verifyHost } from '@/lib/gameroom/hostSession'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // URLs are case-sensitive, but real people typing /rsvp by hand (off a
  // flyer, from memory, autocapitalize-off phones, etc.) shouldn't 404 —
  // redirect any casing of the /rsvp segment to the canonical /RSVP.
  const rsvpCasingMatch = pathname.match(/^\/rsvp(\/.*)?$/i)
  if (rsvpCasingMatch && !pathname.startsWith('/RSVP')) {
    const rest = rsvpCasingMatch[1] || ''
    const correctedUrl = new URL(`/RSVP${rest}${request.nextUrl.search}`, request.url)
    return NextResponse.redirect(correctedUrl)
  }

  // Same idea for Crooked Rumor: the canonical path is /crookedrumor. Old
  // /crookedrumors links (early emails, Stripe returns) and any casing or
  // dash variant redirect to it. Files (logos under /crookedrumors/*.webp)
  // are left alone.
  const crMatch = pathname.match(/^\/crooked-?rumors?(\/.*)?$/i)
  if (crMatch && !/^\/crookedrumor(\/|$)/.test(pathname) && !pathname.includes('.')) {
    return NextResponse.redirect(new URL(`/crookedrumor${crMatch[1] || ''}${request.nextUrl.search}`, request.url))
  }

  // DJ Maskoff's booking site lives at /maskoffdadj. /djmaskoff (any casing,
  // with or without a dash) is the address on GameRoom and printed material.
  if (/^\/dj-?maskoff(\/.*)?$/i.test(pathname)) {
    return NextResponse.redirect(new URL(`/maskoffdadj${request.nextUrl.search}`, request.url))
  }

  // GameRoom's canonical path is lowercase /gameroom.
  const grMatch = pathname.match(/^\/game-?room(\/.*)?$/i)
  if (grMatch && !/^\/gameroom(\/|$)/.test(pathname) && !pathname.includes('.')) {
    return NextResponse.redirect(new URL(`/gameroom${grMatch[1] || ''}${request.nextUrl.search}`, request.url))
  }
  // Live Events were retired; old links and printed QR codes land on the home page.
  if (/^\/gameroom\/(events|e)(\/|$)/.test(pathname)) {
    return NextResponse.redirect(new URL('/gameroom', request.url))
  }

  // Skip middleware entirely for static assets and API routes
  // (API routes handle their own auth)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/admin') ||
    pathname.includes('.') // static files (images, fonts, etc.)
  ) {
    return NextResponse.next()
  }

  // RSVP staff-gated pages (event admin dashboard, door check-in tools) use
  // their own shared-password-per-role session, separate from core ORCA auth.
  const isRsvpStaffPage =
    (pathname.startsWith('/RSVP/admin') && pathname !== '/RSVP/admin/login') ||
    pathname.startsWith('/RSVP/check-in') ||
    pathname.startsWith('/RSVP/scan')
  if (isRsvpStaffPage) {
    const secret = process.env.RSVP_STAFF_SESSION_SECRET
    const token = request.cookies.get(STAFF_SESSION_COOKIE)?.value
    const staff = secret ? await verifyStaffSession(token, secret) : null
    if (!staff) {
      const loginUrl = new URL('/RSVP/admin/login', request.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next()
  }

  // Crooked Rumor admin has its own password session (see lib/crooked/session.ts).
  if (pathname.startsWith('/crookedrumor/admin') && pathname !== '/crookedrumor/admin/login') {
    const ok = await verifyCrAdmin(request.cookies.get(CR_ADMIN_COOKIE)?.value)
    if (!ok) return NextResponse.redirect(new URL('/crookedrumor/admin/login', request.url))
    return NextResponse.next()
  }

  // GameRoom host controls have their own password session (lib/gameroom/hostSession.ts).
  if (pathname.startsWith('/gameroom/host') && pathname !== '/gameroom/host/login') {
    const ok = await verifyHost(request.cookies.get(GR_HOST_COOKIE)?.value)
    if (!ok) return NextResponse.redirect(new URL('/gameroom/host/login', request.url))
    return NextResponse.next()
  }

  // Public pages — always accessible without auth
  const isPublicPage =
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/maskoffdadj') ||
    pathname.startsWith('/bizzyplug') ||
    pathname.startsWith('/RSVP') ||
    pathname.startsWith('/crookedrumor') ||
    // Spades HQ has its own invitation / director sessions, enforced by
    // /api/spades/* (see src/lib/spades/service.ts).
    pathname === '/spades' ||
    pathname.startsWith('/spades/') ||
    // GameRoom is guest only (nickname, no account).
    pathname === '/gameroom' ||
    pathname.startsWith('/gameroom/')
  if (isPublicPage) {
    return NextResponse.next()
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  })

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            )
            response = NextResponse.next({
              request: { headers: request.headers },
            })
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    // getUser() validates the JWT locally — no network round-trip to Supabase
    const { data: { user } } = await supabase.auth.getUser()

    // Redirect root based on auth state
    if (pathname === '/') {
      return NextResponse.redirect(
        new URL(user ? '/dashboard' : '/auth/login', request.url)
      )
    }

    // Protect app routes
    if (!user) {
      const loginUrl = new URL('/auth/login', request.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }

    return response
  } catch {
    // If Supabase is unreachable, don't block the user — let auth pages through
    // and redirect everything else to login gracefully
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/auth/login', request.url))
    }
    return NextResponse.next()
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.png|.*\\.jpg|.*\\.svg|.*\\.ico).*)',
  ],
}
