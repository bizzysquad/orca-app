'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useSpades } from './_components/useSpades'
import { Shell, SpadeIcon } from './_components/ui'
import { SignupCard } from './_components/Signup'
import { QUICK_KEY } from '@/lib/spades/quickgame'

// Home: three ways in. Play spades, keep score for a real game, or join or
// create a tournament. Draws right away; a sign up card for this phone shows
// up when the server answers.
export default function Home() {
  const { data, online, act } = useSpades<any>('public', { events: '1' })
  const [resume, setResume] = useState(false)
  useEffect(() => {
    try { setResume(!!localStorage.getItem(QUICK_KEY)) } catch {}
  }, [])
  const mine = data?.mySignup || null

  return (
    <Shell active="home" online={online} viewer={data?.viewer}>
      <div className="sp-wrap-narrow grid gap-5">
        <header className="text-center pt-2">
          <span className="inline-grid place-items-center rounded-full mx-auto" style={{ width: 72, height: 72, background: 'var(--sp-gold)', color: 'var(--sp-wine)' }}><SpadeIcon size={40} /></span>
          <h1 className="sp-display mt-3" style={{ fontSize: 'clamp(40px, 10vw, 64px)' }}>Spades HQ</h1>
          <p className="sp-display text-base mt-1 tracking-widest" style={{ color: 'var(--sp-gold)' }}>Powered by DJ MASKOFF</p>
        </header>

        {resume && (
          <Link href="/spades/start" className="sp-btn sp-btn-gold sp-btn-block" style={{ minHeight: 64, fontSize: 19 }}>Resume your game in progress</Link>
        )}

        {mine && <SignupCard s={mine} act={act} />}

        <nav className="grid gap-3" aria-label="Spades HQ">
          <Link href="/spades/game" className="sp-btn sp-btn-gold sp-btn-block" style={{ minHeight: 72, fontSize: 21 }}>Play spades</Link>
          <Link href="/spades/start" className="sp-btn sp-btn-wine sp-btn-block" style={{ minHeight: 72, fontSize: 21 }}>Score keeper</Link>
          <Link href="/spades/tournaments" className="sp-btn sp-btn-block" style={{ minHeight: 72, fontSize: 21 }}>Join or create tournament</Link>
        </nav>
      </div>
    </Shell>
  )
}
