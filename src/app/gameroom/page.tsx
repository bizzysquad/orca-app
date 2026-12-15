'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight, CalendarDays, Disc3, Gamepad2, Lightbulb, Star, Users, Wifi } from 'lucide-react'
import { BOOKING_URL, GAMES, gameById, type GameInfo } from '@/lib/gameroom/registry'
import { Shell, NicknameSheet, EventBanner } from './_components/Shell'
import { gameHref } from './_components/GameCard'
import { GameIcon } from './_components/GameIcon'
import { useGuestEvent, useNickname } from './_components/guest'

// Lounge order, then Quick Play, then the two headline games on the way.
const ORDER = ['spades', 'culture-check', 'cap-or-facts', 'table-talk', 'four-in-a-row', 'tic-tac-throwdown']
const LOUNGE_SOON = ['domino-lounge', 'dice-district']
const SUB: Record<string, string> = {
  spades: 'House game',
  'culture-check': 'Trivia',
  'cap-or-facts': 'True or false',
  'table-talk': 'Conversation',
  'four-in-a-row': 'Strategy',
  'tic-tac-throwdown': 'Quick rounds',
}

export default function GameRoomHome() {
  const router = useRouter()
  const [nick] = useNickname()
  const [naming, setNaming] = useState(false)
  const [event] = useGuestEvent()
  // At an event, only the games the host left on.
  const playable = GAMES.filter(g => g.status !== 'soon' && (!event || event.games.includes(g.id)))
    .sort((a, b) => rank(a.id) - rank(b.id))
  const soon = LOUNGE_SOON.map(gameById).filter((g): g is GameInfo => !!g)
  const quickPool = playable.filter(g => g.status === 'ready')

  const quickPlay = () => {
    const g = quickPool[Math.floor(Math.random() * quickPool.length)]
    if (g) router.push(gameHref(g))
  }

  return (
    <Shell active="home" bare cta={false}>
      <EventBanner />

      {/* logo + main actions */}
      <section className="gr-wrap pt-2 pb-7 md:pt-6">
        <Logo />
        <div className="gr-hero-cta mt-7">
          <a href="#lounge" className="gr-btn gr-btn-go gr-btn-caps gr-slant"><span className="flex items-center gap-2"><Gamepad2 size={21} />Play games</span></a>
          <Link href="/gameroom/events" className="gr-btn gr-btn-line gr-btn-caps gr-slant"><span className="flex items-center gap-2"><CalendarDays size={20} />Live events</span></Link>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
          {nick ? (
            <>
              <p className="font-bold">You&apos;re in, <span className="gr-lime">{nick}</span>.</p>
              <button type="button" className="font-bold underline underline-offset-4 gr-muted" style={{ minHeight: 44 }} onClick={() => setNaming(true)}>Change</button>
            </>
          ) : (
            <>
              <p className="gr-muted">Free games on your phone. No app, no account.</p>
              <button type="button" className="font-bold gr-lime underline underline-offset-4" style={{ minHeight: 44 }} onClick={() => setNaming(true)}>Pick a nickname</button>
            </>
          )}
        </div>
      </section>

      {/* the lounge */}
      <section id="lounge" className="gr-wrap pb-6" aria-labelledby="gr-lounge-h" style={{ scrollMarginTop: 16 }}>
        <h2 id="gr-lounge-h" className="gr-rule-title mb-5">{event ? 'Tonight' : 'Game Lounge'}</h2>
        <div className="gr-lounge">
          {playable.map(g => (
            <Link key={g.id} href={gameHref(g)} className="gr-tile" style={{ ['--tile' as string]: g.accent }}>
              <span className="gr-tile-in">
                <GameIcon id={g.id} className="gr-tile-icon" />
                <span className="grid">
                  <span className="gr-tile-name">{g.name}</span>
                  {SUB[g.id] && <span className="gr-tile-sub">{SUB[g.id]}</span>}
                </span>
              </span>
            </Link>
          ))}
          {quickPool.length > 0 && (
            <button type="button" className="gr-tile" style={{ ['--tile' as string]: '#ff3049' }} onClick={quickPlay}>
              <span className="gr-tile-in">
                <GameIcon id="quick-play" className="gr-tile-icon" />
                <span className="grid">
                  <span className="gr-tile-name">Quick Play</span>
                  <span className="gr-tile-sub">Random game</span>
                </span>
              </span>
            </button>
          )}
          {soon.map(g => (
            <div key={g.id} className="gr-tile" data-soon="true" style={{ ['--tile' as string]: g.accent }} aria-label={`${g.name}, coming soon`}>
              <span className="gr-tile-flag">Soon</span>
              <span className="gr-tile-in">
                <GameIcon id={g.id} className="gr-tile-icon" />
                <span className="grid">
                  <span className="gr-tile-name">{g.name}</span>
                  <span className="gr-tile-sub">On the way</span>
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 text-center">
          <Link href="/gameroom/games" className="gr-muted font-bold text-sm underline underline-offset-4">See every game</Link>
        </div>
      </section>

      {/* ways to play */}
      <section className="gr-wrap py-4" aria-label="Ways to play">
        <div className="gr-modes">
          <Link href="/gameroom/games"><Gamepad2 size={30} strokeWidth={1.6} />Solo play</Link>
          <Link href="/gameroom/games"><Users size={30} strokeWidth={1.6} />Pass &amp; play</Link>
          <div><Wifi size={30} strokeWidth={1.6} />Private room<em>Soon</em></div>
          <div><Disc3 size={30} strokeWidth={1.6} />Live DJ mode<em>Soon</em></div>
        </div>
      </section>

      {/* book + review + suggest */}
      <section className="gr-wrap pt-5 pb-8 grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <a href={BOOKING_URL} className="gr-promo">
            <Turntable className="gr-promo-art" />
            <span className="relative flex-1 min-w-0 text-right">
              <span className="gr-promo-title"><small>Book</small>DJ Maskoff</span>
            </span>
            <span className="gr-go-dot relative"><ArrowRight size={20} /></span>
          </a>
          <Link href="/gameroom/review" className="gr-promo">
            <span className="relative flex-1 min-w-0 text-center">
              <span className="gr-promo-title"><small>Leave a</small>Review</span>
              <span className="flex justify-center gap-0.5 mt-2" aria-hidden="true">
                {[0, 1, 2, 3, 4].map(i => <Star key={i} size={15} fill="var(--gr-gold)" stroke="var(--gr-gold)" />)}
              </span>
            </span>
            <span className="gr-go-dot relative"><ArrowRight size={20} /></span>
          </Link>
        </div>
        <Link href="/gameroom/level-up" className="gr-promo" style={{ minHeight: 84 }}>
          <Lightbulb size={34} className="gr-lime flex-none" style={{ filter: 'drop-shadow(0 0 10px rgba(244,192,90,.6))' }} />
          <span className="gr-promo-title flex-none" style={{ fontSize: 'clamp(18px, 5vw, 28px)' }}>Suggest a game</span>
          <span className="hidden sm:block flex-1 min-w-0 pl-4 text-sm" style={{ borderLeft: '1px solid rgba(244,192,90,.3)', color: '#efe6da' }}>Got a game idea or feature request? We want to hear from you.</span>
          <span className="flex-1 sm:hidden" />
          <span className="gr-go-dot"><ArrowRight size={20} /></span>
        </Link>
      </section>

      {naming && <NicknameSheet onClose={() => setNaming(false)} />}
    </Shell>
  )
}

function rank(id: string) {
  const i = ORDER.indexOf(id)
  return i === -1 ? ORDER.length : i
}

function Logo() {
  return (
    <div className="gr-logo">
      <p className="gr-logo-dj"><span className="gr-chrome-text">DJ Mask</span><span className="gr-red-text">off</span></p>
      <p className="gr-logo-presents">Presents</p>
      <h1 className="gr-logo-word" aria-label="GameRoom">
        <span className="gr-chrome-text">Game</span><span className="gr-red-text gr-logo-room">Room</span>
        <svg className="gr-logo-crown" viewBox="0 0 64 48" aria-hidden="true" fill="none" stroke="url(#gr-g-gold)" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M8 38 L4 12 L20 24 L32 4 L44 24 L60 12 L56 38 Z" />
          <path d="M9 44 H55" />
          <circle cx="4" cy="10" r="3" fill="url(#gr-g-gold)" stroke="none" />
          <circle cx="32" cy="3" r="3" fill="url(#gr-g-gold)" stroke="none" />
          <circle cx="60" cy="10" r="3" fill="url(#gr-g-gold)" stroke="none" />
        </svg>
      </h1>
      <svg className="gr-logo-swoosh" viewBox="0 0 600 30" aria-hidden="true">
        <path d="M6 26 C150 4 420 -2 594 12 C430 8 190 14 6 26 Z" fill="url(#gr-g-red)" />
        <path d="M120 22 C260 10 420 8 560 14" stroke="#ff8a96" strokeWidth="1.2" fill="none" opacity="0.6" />
      </svg>
      <p className="gr-logo-tag">Good music<i />Good people<i />Good games</p>
    </div>
  )
}

function Turntable({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#0a0606" stroke="#3a2a20" strokeWidth="2" />
      {[48, 42, 36, 30].map(r => <circle key={r} cx="60" cy="60" r={r} fill="none" stroke="#2a1e18" strokeWidth="1.4" />)}
      <path d="M22 40 A44 44 0 0 1 60 16" stroke="rgba(255,255,255,0.16)" strokeWidth="3" fill="none" />
      <circle cx="60" cy="60" r="16" fill="url(#gr-g-gold)" />
      <circle cx="60" cy="60" r="2.5" fill="#1b120f" />
      <path d="M108 14 L84 58" stroke="url(#gr-g-gold)" strokeWidth="4" strokeLinecap="round" />
      <rect x="78" y="56" width="10" height="7" rx="2" fill="#e3112b" transform="rotate(30 83 59)" />
    </svg>
  )
}
