'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { money, tierFor, type RequestKind } from '@/lib/gameroom/requests'
import { Shell } from '../../_components/Shell'

type Result =
  | { state: 'checking' }
  | { state: 'paid'; kind: RequestKind; cents: number; song: string | null; artist: string | null }
  | { state: 'pending' }
  | { state: 'error'; message: string }

// Stripe sends guests here after paying. The server checks the payment with
// Stripe and puts the request in the DJ's queue.
export default function RequestThanksPage() {
  const [result, setResult] = useState<Result>({ state: 'checking' })

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get('session_id') || ''
    let tries = 0
    let stop = false
    const check = async () => {
      try {
        const res = await fetch(`/api/gameroom/requests/confirm?session_id=${encodeURIComponent(sessionId)}`, { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (stop) return
        if (!res.ok) return setResult({ state: 'error', message: data.error || 'We could not check that payment.' })
        if (data.paid) return setResult({ state: 'paid', kind: data.kind, cents: data.cents, song: data.song, artist: data.artist })
        // Some cards take a moment to settle.
        if (++tries < 5) setTimeout(check, 2000)
        else setResult({ state: 'pending' })
      } catch {
        if (!stop) setResult({ state: 'error', message: 'We could not check that payment. Your request is safe if you were charged.' })
      }
    }
    check()
    return () => { stop = true }
  }, [])

  return (
    <Shell active="request">
      <section className="gr-narrow pt-12 grid gap-5 justify-items-start">
        {result.state === 'checking' && <p className="gr-muted">Checking your payment...</p>}

        {result.state === 'paid' && (
          <>
            <span className="grid place-items-center rounded-full" style={{ width: 64, height: 64, background: 'var(--gr-lime)', color: 'var(--gr-lime-ink)' }}><Check size={34} /></span>
            {result.kind === 'tip' ? (
              <>
                <h1 className="gr-marquee" style={{ fontSize: 40 }}>Thank you!</h1>
                <p className="gr-muted">Your {money(result.cents)} tip went straight to DJ Maskoff. Much love.</p>
              </>
            ) : (
              <>
                <h1 className="gr-marquee" style={{ fontSize: 40 }}>You&apos;re locked in</h1>
                <p className="gr-muted">
                  <b style={{ color: 'var(--gr-text)' }}>{result.song}</b>{result.artist ? ` by ${result.artist}` : ''} is a {tierFor(result.kind)?.label} ({money(result.cents)}). It will be played.
                </p>
              </>
            )}
          </>
        )}

        {result.state === 'pending' && (
          <>
            <h1 className="gr-marquee" style={{ fontSize: 36 }}>Almost there</h1>
            <p className="gr-muted">Your payment is still processing. Once it clears, your request goes to the DJ on its own. No need to pay again.</p>
          </>
        )}

        {result.state === 'error' && (
          <>
            <h1 className="gr-marquee" style={{ fontSize: 36 }}>Hmm</h1>
            <p className="gr-muted">{result.message}</p>
          </>
        )}

        {result.state !== 'checking' && (
          <div className="flex flex-wrap gap-3">
            <Link href="/gameroom/request" className="gr-btn gr-btn-line">Request another</Link>
            <Link href="/gameroom" className="gr-btn gr-btn-go">Back to the games</Link>
          </div>
        )}
      </section>
    </Shell>
  )
}
