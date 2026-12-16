'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Globe, Lightbulb, Music, Shuffle, Star } from 'lucide-react'
import { BOOKING_URL, CATEGORIES, GAMES, gameById, type GameInfo } from '@/lib/gameroom/registry'
import { Shell, NicknameSheet } from './_components/Shell'
import { gameHref } from './_components/GameCard'
import { GameIcon } from './_components/GameIcon'
import { GameTile } from './_components/GameTile'
import { useNickname, useRecent } from './_components/guest'

const PLAYABLE = GAMES.filter(g => g.status !== 'soon')
// Shown as Popular until enough real plays come in.
const HOUSE_PICKS = ['spades', 'domino-lounge', 'culture-check', 'pick-your-poison', 'dice-district', 'hot-seat']
// One featured game a day, in this rotation.
const FEATURED = ['truth-or-dare', 'maze-rush', 'couples-compatibility', 'pitty-pat', 'most-likely-to', 'block-district', 'never-have-i-ever', 'finish-the-story', 'two-truths-and-a-lie', 'domino-lounge', 'who-am-i', 'solitaire', 'pick-your-poison', 'spades', 'culture-check', 'one-doesnt-belong', 'dice-district', 'hot-seat', 'word-rush', 'table-talk', 'memory-mix', 'four-in-a-row']

export default function GameRoomHome() {
  const router = useRouter()
  const [nick] = useNickname()
  const [naming, setNaming] = useState(false)
  const recentIds = useRecent()
  const [popularIds, setPopularIds] = useState<string[]>([])

  useEffect(() => {
    fetch('/api/gameroom/stats').then(r => r.json()).then(d => { if (Array.isArray(d.popular)) setPopularIds(d.popular) }).catch(() => {})
  }, [])

  const recent = recentIds.map(gameById).filter((g): g is GameInfo => !!g && g.status !== 'soon')
  const popular = useMemo(() => {
    const ids = [...popularIds, ...HOUSE_PICKS].filter((id, i, a) => a.indexOf(id) === i)
    return ids.map(gameById).filter((g): g is GameInfo => !!g && g.status !== 'soon').slice(0, 6)
  }, [popularIds])
  const featured = gameById(FEATURED[Math.floor(Date.now() / 86_400_000) % FEATURED.length])!

  const quickPlay = () => {
    const pool = PLAYABLE.filter(g => g.status === 'ready')
    const g = pool[Math.floor(Math.random() * pool.length)]
    if (g) router.push(gameHref(g))
  }

  return (
    <Shell active="home" bare cta={false}>
      {/* logo + main actions */}
      <section className="gr-wrap pt-1 pb-6 md:pt-4">
        <Logo />
        <div className="gr-hero-cta mt-6">
          <button type="button" className="gr-btn gr-btn-go gr-btn-caps gr-slant" onClick={quickPlay}><span className="flex items-center gap-2"><Shuffle size={20} />Quick play</span></button>
          <Link href="/gameroom/multiplayer" className="gr-btn gr-btn-line gr-btn-caps gr-slant"><span className="flex items-center gap-2"><Globe size={20} />Play friends</span></Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 text-center">
          {nick ? (
            <>
              <p className="font-bold">You&apos;re in, <span className="gr-lime">{nick}</span>.</p>
              <button type="button" className="font-bold underline underline-offset-4 gr-muted" style={{ minHeight: 44 }} onClick={() => setNaming(true)}>Change</button>
            </>
          ) : (
            <>
              <p className="gr-muted">Free games, no account needed.</p>
              <button type="button" className="font-bold gr-lime underline underline-offset-4" style={{ minHeight: 44 }} onClick={() => setNaming(true)}>Pick a nickname</button>
            </>
          )}
        </div>
      </section>

      {/* featured */}
      <section className="gr-wrap pb-6" aria-label="Featured game">
        <Link href={gameHref(featured)} className="gr-feature" style={{ ['--tile' as string]: featured.accent }}>
          <div className="relative min-w-0">
            <p className="gr-eyebrow" style={{ color: 'var(--gr-gold)' }}>Featured today</p>
            <p className="gr-marquee gr-italic mt-2" style={{ fontSize: 'clamp(30px, 8.5vw, 48px)' }}>{featured.name}</p>
            <p className="gr-muted mt-2 text-sm" style={{ maxWidth: 420 }}>{featured.hook}</p>
            <span className="gr-btn gr-btn-go gr-btn-sm mt-4">Play now<ArrowRight size={16} /></span>
          </div>
          <GameIcon id={featured.id} className="gr-feature-icon" />
        </Link>
      </section>

      {recent.length > 0 && <Row title="Recently played" games={recent} />}
      <Row title="Popular" games={popular} />
      {CATEGORIES.map(c => (
        <Row key={c.id} title={c.label} href={`/gameroom/${c.slug}`} games={PLAYABLE.filter(g => g.cats.includes(c.id))} />
      ))}

      {/* book + review + request + suggest */}
      <section className="gr-wrap pt-4 pb-8 grid gap-3">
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
        <Link href="/gameroom/request" className="gr-promo" style={{ minHeight: 84 }}>
          <Music size={34} className="gr-lime flex-none" style={{ filter: 'drop-shadow(0 0 10px rgba(244,192,90,.6))' }} />
          <span className="gr-promo-title flex-none" style={{ fontSize: 'clamp(18px, 5vw, 28px)' }}>Request a song</span>
          <span className="hidden sm:block flex-1 min-w-0 pl-4 text-sm" style={{ borderLeft: '1px solid rgba(244,192,90,.3)', color: '#efe6da' }}>Tell the DJ what to play, or tip the DJ.</span>
          <span className="flex-1 sm:hidden" />
          <span className="gr-go-dot"><ArrowRight size={20} /></span>
        </Link>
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

function Row({ title, href, games }: { title: string; href?: string; games: GameInfo[] }) {
  if (!games.length) return null
  return (
    <section className="gr-wrap pb-5" aria-label={title}>
      <div className="gr-row-head">
        <h2>{title}</h2>
        {href && <Link href={href}>See all</Link>}
      </div>
      {/* Keyed on its contents: a reorder remounts it, so scroll snap cannot chase a moved tile. */}
      <div className="gr-row" key={games.map(g => g.id).join()}>{games.map(g => <GameTile key={g.id} game={g} />)}</div>
    </section>
  )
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
