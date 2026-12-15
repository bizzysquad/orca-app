'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Lightbulb, Star } from 'lucide-react'
import { BOOKING_URL, GAMES } from '@/lib/gameroom/registry'
import { Shell, NicknameSheet } from './_components/Shell'
import { GameCard, gameHref } from './_components/GameCard'
import { useNickname } from './_components/guest'

const QUICK = ['four-in-a-row', 'tic-tac-throwdown', 'spades']

export default function GameRoomHome() {
  const [nick] = useNickname()
  const [naming, setNaming] = useState(false)
  const playable = GAMES.filter(g => g.status !== 'soon')
  const soon = GAMES.filter(g => g.status === 'soon')

  return (
    <Shell active="home">
      {/* hero */}
      <section className="gr-wrap pt-10 pb-8 md:pt-16">
        <p className="gr-eyebrow">DJ Maskoff Presents</p>
        <h1 className="gr-marquee mt-3" style={{ fontSize: 'clamp(54px, 15vw, 120px)' }}>
          Game<span className="gr-lime">Room</span>
        </h1>
        <p className="mt-4 font-bold" style={{ fontSize: 'clamp(19px, 4.6vw, 24px)' }}>Good Music. Good People. Good Games.</p>
        <p className="gr-muted mt-2 max-w-xl">Free games on your phone. No app, no account. Pick a nickname and play solo, with your crew, or against the computer.</p>

        <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap">
          {nick ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-bold" style={{ fontSize: 18 }}>You&apos;re in, <span className="gr-lime">{nick}</span>.</p>
              <button type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => setNaming(true)}>Change</button>
            </div>
          ) : (
            <button type="button" className="gr-btn gr-btn-go" onClick={() => setNaming(true)}>Pick a nickname</button>
          )}
        </div>

        <div className="mt-6">
          <p className="gr-eyebrow mb-3">Quick play</p>
          <div className="flex flex-wrap gap-2">
            {QUICK.map(id => {
              const g = GAMES.find(x => x.id === id)!
              return <Link key={id} href={gameHref(g)} className="gr-btn gr-btn-soft gr-btn-sm">{g.name}</Link>
            })}
          </div>
        </div>
      </section>

      {/* games */}
      <section className="gr-wrap py-6" aria-labelledby="gr-games-h">
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2 id="gr-games-h" className="gr-marquee" style={{ fontSize: 30 }}>Play now</h2>
          <Link href="/gameroom/games" className="gr-muted font-bold text-sm">All games</Link>
        </div>
        <div className="gr-grid">
          {playable.map(g => <GameCard key={g.id} game={g} />)}
        </div>
      </section>

      <section className="gr-wrap py-6" aria-labelledby="gr-soon-h">
        <h2 id="gr-soon-h" className="gr-marquee mb-1" style={{ fontSize: 24 }}>On the way</h2>
        <p className="gr-muted mb-4">More games are landing soon. Tell us what you want next.</p>
        <div className="flex flex-wrap gap-2">
          {soon.map(g => <span key={g.id} className="gr-chip" style={{ fontSize: 14, padding: '8px 14px' }}>{g.name}</span>)}
        </div>
      </section>

      {/* review + suggestions */}
      <section className="gr-wrap py-6 grid gap-4 md:grid-cols-2">
        <div className="gr-card gr-card-pad grid gap-3">
          <Star className="gr-lime" size={26} />
          <h2 className="gr-marquee" style={{ fontSize: 22 }}>Enjoying the night?</h2>
          <p className="gr-muted">Tell people about the music, the vibe and the games. It takes a minute.</p>
          <Link href="/gameroom/review" className="gr-btn gr-btn-line justify-self-start">Leave a review</Link>
        </div>
        <div className="gr-card gr-card-pad grid gap-3">
          <Lightbulb className="gr-lime" size={26} />
          <h2 className="gr-marquee" style={{ fontSize: 22 }}>Help us level up</h2>
          <p className="gr-muted">Got a game you want, an idea, or something that broke? Send it straight to DJ Maskoff.</p>
          <Link href="/gameroom/level-up" className="gr-btn gr-btn-line justify-self-start">Send a suggestion</Link>
        </div>
      </section>

      <section className="gr-wrap py-6">
        <div className="gr-card gr-card-pad text-center grid gap-3 justify-items-center" style={{ background: 'var(--gr-lime)', color: 'var(--gr-lime-ink)', border: 0 }}>
          <p className="gr-marquee" style={{ fontSize: 'clamp(24px, 6vw, 34px)' }}>Bring GameRoom to your next event</p>
          <p className="max-w-lg font-medium">Birthdays, lounges, corporate nights and private parties. Music, games and entertainment in one booking.</p>
          <a href={BOOKING_URL} className="gr-btn" style={{ background: 'var(--gr-ink)', color: 'var(--gr-text)' }}>Book DJ Maskoff</a>
        </div>
      </section>

      {naming && <NicknameSheet onClose={() => setNaming(false)} />}
    </Shell>
  )
}
