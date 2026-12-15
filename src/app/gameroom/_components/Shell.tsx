'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Disc3, Gamepad2, House, Lightbulb, Star, UserRound, Volume2, VolumeX } from 'lucide-react'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import { BOOKING_URL } from '@/lib/gameroom/registry'
import { useNickname, useSound } from './guest'

type Tab = 'home' | 'games' | 'review' | 'levelup'

const NAV: { id: Tab | 'book'; label: string; href: string; icon: typeof House }[] = [
  { id: 'home', label: 'Home', href: '/gameroom', icon: House },
  { id: 'games', label: 'Games', href: '/gameroom/games', icon: Gamepad2 },
  { id: 'review', label: 'Review', href: '/gameroom/review', icon: Star },
  { id: 'levelup', label: 'Level Up', href: '/gameroom/level-up', icon: Lightbulb },
  { id: 'book', label: 'Book DJ', href: BOOKING_URL, icon: Disc3 },
]

const DESK_LABEL: Record<string, string> = { home: 'GameRoom Home', games: 'All Games', review: 'Leave a Review', levelup: 'Suggest a Game', book: 'Book DJ Maskoff' }

/**
 * Page frame. `focus` is for screens with a game in progress: no tab bar and
 * no footer, so nothing (booking links included) gets in the way of play.
 */
export function Shell({ active, focus, back, children }: { active?: Tab; focus?: boolean; back?: string; children: React.ReactNode }) {
  const [nick] = useNickname()
  const sound = useSound()
  const [editing, setEditing] = useState(false)

  return (
    <>
      <header className="gr-top">
        <div className="gr-wrap gr-top-inner">
          {back && (
            <Link href={back} className="gr-iconbtn" aria-label="Back">
              <ArrowLeft size={20} />
            </Link>
          )}
          <Link href="/gameroom" className="flex flex-col leading-none no-underline" style={{ color: 'inherit' }} aria-label="GameRoom home">
            <span className="gr-eyebrow whitespace-nowrap" style={{ fontSize: 9, letterSpacing: back ? '0.12em' : '0.24em' }}>DJ Maskoff Presents</span>
            <span className="gr-marquee" style={{ fontSize: 22 }}>Game<span className="gr-lime">Room</span></span>
          </Link>
          {!focus && (
            <nav className="gr-desknav ml-4" aria-label="GameRoom">
              {NAV.map(n => (
                <Link key={n.id} href={n.href} aria-current={n.id === active ? 'page' : undefined}>{DESK_LABEL[n.id]}</Link>
              ))}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className="gr-iconbtn" onClick={sound.toggle} aria-pressed={sound.on} aria-label={sound.on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'}>
              {sound.on ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            <button type="button" className="gr-nick" onClick={() => setEditing(true)} aria-label={nick ? `Nickname ${nick}. Change nickname` : 'Pick a nickname'}>
              <UserRound size={16} />
              <span>{nick || 'Nickname'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="pb-10">{children}</main>

      {!focus && (
        <>
          <footer className="gr-wrap pb-10">
            <div className="gr-card gr-card-pad grid gap-4 md:grid-cols-[1fr_auto] md:items-center" style={{ borderColor: 'var(--gr-line-hi)' }}>
              <div>
                <p className="gr-eyebrow">Planning a party?</p>
                <p className="gr-marquee mt-2" style={{ fontSize: 26 }}>Let&apos;s make it an experience</p>
                <p className="gr-muted mt-2">Book DJ Maskoff for music, games and entertainment. GameRoom can come with him.</p>
              </div>
              <a href={BOOKING_URL} className="gr-btn gr-btn-go">Book DJ Maskoff</a>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 mt-6 text-sm gr-muted">
              <Link href="/gameroom/games">All games</Link>
              <Link href="/gameroom/review">Leave a review</Link>
              <Link href="/gameroom/level-up">Suggest a game</Link>
              <a href={BOOKING_URL}>Book DJ Maskoff</a>
            </div>
            <p className="text-xs mt-4" style={{ color: 'var(--gr-dim)' }}>
              Free to play. No accounts. Points are just for fun and have no cash value. Your nickname stays on this phone.
            </p>
          </footer>
          <div className="gr-tabbar-space" />
          <nav className="gr-tabbar" aria-label="GameRoom">
            {NAV.map(({ id, label, href, icon: Icon }) => (
              <Link key={id} href={href} aria-current={id === active ? 'page' : undefined}>
                <Icon size={22} />
                {label}
              </Link>
            ))}
          </nav>
        </>
      )}

      {editing && <NicknameSheet onClose={() => setEditing(false)} />}
    </>
  )
}

export function NicknameSheet({ onClose, onSaved, title = 'What should we call you?' }: { onClose: () => void; onSaved?: (nick: string) => void; title?: string }) {
  const [nick, setNick] = useNickname()
  const [value, setValue] = useState(nick)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const check = checkNickname(value)
    if (!check.ok) return setError(check.error)
    setNick(check.nick)
    onSaved?.(check.nick)
    onClose()
  }

  return (
    <div className="gr-sheet-bg" onClick={onClose}>
      <form className="gr-sheet grid gap-4" role="dialog" aria-modal="true" aria-labelledby="gr-nick-title" onClick={e => e.stopPropagation()} onSubmit={save}>
        <h2 id="gr-nick-title" className="gr-marquee" style={{ fontSize: 24 }}>{title}</h2>
        <div className="gr-field">
          <input
            ref={input}
            className="gr-input"
            value={value}
            maxLength={NICK_MAX}
            onChange={e => { setValue(e.target.value); setError('') }}
            placeholder="Nickname"
            autoComplete="nickname"
            enterKeyHint="done"
            aria-describedby="gr-nick-hint"
          />
          <p id="gr-nick-hint" className="gr-hint">Just a nickname, no account. It stays on this phone.</p>
          {error && <p className="gr-error" role="alert">{error}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {nick ? (
            <button type="button" className="gr-btn gr-btn-line" onClick={() => { setNick(''); onClose() }}>Clear</button>
          ) : (
            <button type="button" className="gr-btn gr-btn-line" onClick={onClose}>Not now</button>
          )}
          <button type="submit" className="gr-btn gr-btn-go">Save</button>
        </div>
      </form>
    </div>
  )
}
