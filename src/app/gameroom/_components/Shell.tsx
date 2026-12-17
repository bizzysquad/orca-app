'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, ChevronDown, Compass, Gamepad2, Headphones, House, Lightbulb, Menu, Music, Star, Users, Volume2, VolumeX, X } from 'lucide-react'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import { BOOKING_URL, CATEGORIES, MULTIPLAYER, type CategoryId } from '@/lib/gameroom/registry'
import { useNickname, useSound } from './guest'
import { IconDefs } from './GameIcon'
import { CAT_ICON } from './CategoryStrip'

export type Tab = 'home' | CategoryId | 'multiplayer' | 'games' | 'review' | 'levelup' | 'request'

type NavItem = { id: Tab; label: string; href: string; icon: typeof House }

// Desktop header links.
const TOP: NavItem[] = [
  { id: 'games', label: 'Explore', href: '/gameroom/games', icon: Compass },
  { id: 'multiplayer', label: MULTIPLAYER.label, href: `/gameroom/${MULTIPLAYER.slug}`, icon: Users },
]

// Phone tab bar.
const TABS: NavItem[] = [
  { id: 'home', label: 'Home', href: '/gameroom', icon: House },
  { id: 'games', label: 'Games', href: '/gameroom/games', icon: Gamepad2 },
  { id: 'multiplayer', label: 'Multiplayer', href: `/gameroom/${MULTIPLAYER.slug}`, icon: Users },
  { id: 'request', label: 'Request Song', href: '/gameroom/request', icon: Music },
]

// Footer row, and the bottom of the menu.
const LINKS: { id: Tab | 'book'; label: string; href: string; icon: typeof House }[] = [
  { id: 'request', label: 'Request a song', href: '/gameroom/request', icon: Music },
  { id: 'book', label: 'Book DJ Maskoff', href: BOOKING_URL, icon: CalendarDays },
  { id: 'levelup', label: 'Suggest a game', href: '/gameroom/level-up', icon: Gamepad2 },
  { id: 'review', label: 'Leave a review', href: '/gameroom/review', icon: Star },
]

/** Category pages light up the Explore / Games tab. */
function isOn(id: Tab, active?: Tab) {
  if (id === active) return true
  return id === 'games' && CATEGORIES.some(c => c.id === active)
}

/**
 * Page frame. `focus` is for screens with a game in progress: no tab bar and
 * no footer, so nothing (booking links included) gets in the way of play.
 * `cta={false}`: drop the footer booking card when the page has its own.
 */
export function Shell({ active, focus, back, cta = true, children }: { active?: Tab; focus?: boolean; back?: string; bare?: boolean; cta?: boolean; children: React.ReactNode }) {
  const [nick] = useNickname()
  const sound = useSound()
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState(false)

  return (
    <>
      <IconDefs />
      <header className="gr-top">
        <div className="gr-wrap gr-top-inner">
          {back && (
            <Link href={back} className="gr-iconbtn" aria-label="Back">
              <ArrowLeft size={20} />
            </Link>
          )}
          <Link href="/gameroom" className="gr-minilogo" aria-label="GameRoom home">
            <small>DJ Maskoff <i>presents</i></small>
            <b><span className="gr-cream">Game</span><span className="gr-red">Room</span></b>
          </Link>
          {!focus && (
            <nav className="gr-desknav" aria-label="GameRoom">
              {TOP.map(n => (
                <Link key={n.id} href={n.href} aria-current={isOn(n.id, active) ? 'page' : undefined}>{n.label}</Link>
              ))}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2 md:gap-4">
            <button type="button" className="gr-iconbtn gr-sound" onClick={sound.toggle} aria-pressed={sound.on} aria-label={sound.on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'}>
              {sound.on ? <Volume2 size={22} /> : <VolumeX size={22} />}
            </button>
            <button type="button" className="gr-nick" onClick={() => setEditing(true)} aria-label={nick ? `Nickname ${nick}. Change nickname` : 'Pick a nickname'}>
              <span>{nick || 'Nickname'}</span>
              <ChevronDown size={16} />
            </button>
            <button type="button" className="gr-iconbtn gr-burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(true)}>
              <Menu size={24} />
            </button>
          </div>
        </div>
      </header>

      <main className="pb-6">{children}</main>

      {!focus && (
        <>
          <footer className="gr-wrap pb-10">
            {cta && (
              <div className="gr-panel p-5 mb-6 grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <p className="gr-head" style={{ fontSize: 24 }}>Planning a party?</p>
                  <p className="gr-muted mt-1">Book DJ Maskoff for music, games and entertainment. GameRoom can come with him.</p>
                </div>
                <a href={BOOKING_URL} className="gr-btn gr-btn-go">Book DJ Maskoff</a>
              </div>
            )}
            <nav className="gr-footlinks" aria-label="More from DJ Maskoff">
              {LINKS.map(({ id, label, href, icon: Icon }) => {
                const body = <><Icon size={20} strokeWidth={1.7} /><span>{label}</span></>
                return id === 'book' ? <a key={id} href={href}>{body}</a> : <Link key={id} href={href}>{body}</Link>
              })}
            </nav>
            <p className="text-xs mt-5 text-center" style={{ color: 'var(--gr-dim)' }}>
              Free to play. No accounts. Points are just for fun and have no cash value. Your nickname stays on this phone.
            </p>
          </footer>
          <div className="gr-tabbar-space" />
          <nav className="gr-tabbar" aria-label="GameRoom sections">
            {TABS.map(({ id, label, href, icon: Icon }) => (
              <Link key={id} href={href} aria-current={isOn(id, active) ? 'page' : undefined}>
                <Icon size={22} strokeWidth={1.8} />
                {label}
              </Link>
            ))}
          </nav>
        </>
      )}

      {menu && <MenuSheet active={active} sound={sound} onClose={() => setMenu(false)} />}
      {editing && <NicknameSheet onClose={() => setEditing(false)} />}
    </>
  )
}

function MenuSheet({ active, sound, onClose }: { active?: Tab; sound: ReturnType<typeof useSound>; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const row = (id: string, label: string, href: string, Icon: typeof House, external = false) => {
    const body = <><Icon size={20} /><span>{label}</span></>
    return external
      ? <a key={id} href={href} className="gr-menu-row">{body}</a>
      : <Link key={id} href={href} className="gr-menu-row" aria-current={id === active ? 'page' : undefined} onClick={onClose}>{body}</Link>
  }
  return (
    <div className="gr-menu-bg" onClick={onClose}>
      <nav className="gr-menu" aria-label="GameRoom menu" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <span className="gr-minilogo"><small>DJ Maskoff <i>presents</i></small><b><span className="gr-cream">Game</span><span className="gr-red">Room</span></b></span>
          <button type="button" className="gr-iconbtn" aria-label="Close menu" onClick={onClose} autoFocus><X size={20} /></button>
        </div>
        {row('home', 'Home', '/gameroom', House)}
        {row('games', 'Explore all games', '/gameroom/games', Compass)}
        {CATEGORIES.map(c => row(c.id, c.label, `/gameroom/${c.slug}`, CAT_ICON[c.id]))}
        {row('multiplayer', MULTIPLAYER.label, `/gameroom/${MULTIPLAYER.slug}`, Users)}
        <div className="my-2 h-px" style={{ background: 'var(--gr-line-hi)' }} />
        {LINKS.map(m => row(m.id, m.label, m.href, m.id === 'book' ? Headphones : m.id === 'levelup' ? Lightbulb : m.icon, m.id === 'book'))}
        <button type="button" className="gr-menu-row w-full" onClick={sound.toggle} aria-pressed={sound.on}>
          {sound.on ? <Volume2 size={20} /> : <VolumeX size={20} />}<span>{sound.on ? 'Sound on' : 'Sound off'}</span>
        </button>
      </nav>
    </div>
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
