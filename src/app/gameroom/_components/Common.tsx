'use client'

// Shared pieces for the party game screens: the intro header, the deck picker
// with the 21+ gate for After Dark, and the end of game card.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check, Wifi } from 'lucide-react'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { useNickname } from './guest'

export function GameIntro({ game, extra }: { game: GameInfo; extra?: React.ReactNode }) {
  return (
    <div>
      <p className="gr-eyebrow">{game.players} players</p>
      <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
      <p className="gr-muted mt-3">{game.about}</p>
      {extra}
      <OnlineLink game={game} />
    </div>
  )
}

/** For games that also run online: a way to put everyone on their own phone. */
export function OnlineLink({ game }: { game: GameInfo }) {
  if (game.status !== 'ready' || !game.modes.includes('online')) return null
  return (
    <Link href={`/gameroom/online/${game.id}`} className="gr-online-link mt-4">
      <Wifi size={18} className="flex-none" />
      <span className="grid"><b>Everyone on their own phone?</b><span>Open an online table and share the code</span></span>
    </Link>
  )
}

export interface Deck { id: string; label: string; blurb: string; mature: boolean }

/**
 * Deck choice with the After Dark rules: locked until the table confirms
 * everyone is 21+.
 */
export function useDecks(all: readonly Deck[], start?: readonly string[]) {
  const decks = all
  const [chosen, setChosen] = useState<string[]>((start ? all.filter(d => start.includes(d.id)) : all).filter(d => !d.mature).map(d => d.id))
  const [adultOk, setAdultOk] = useState(false)
  const [error, setError] = useState('')
  const setAdult = (on: boolean) => {
    setAdultOk(on)
    if (!on) setChosen(c => c.filter(id => !all.find(d => d.id === id)?.mature))
    setError('')
  }
  const toggle = (d: Deck) => {
    if (chosen.includes(d.id)) return setChosen(chosen.filter(x => x !== d.id))
    if (d.mature && !adultOk) return setError(`${d.label} is for grown folks. Confirm everyone at the table is 21 or older first.`)
    setChosen([...chosen, d.id])
    setError('')
  }
  return { decks, chosen, toggle, adultOk, setAdult, error, setError }
}

export function DeckPicker({ state, legend = 'Pick your decks' }: { state: ReturnType<typeof useDecks>; legend?: string }) {
  const { decks, chosen, toggle, adultOk, setAdult } = state
  const mature = decks.find(d => d.mature)
  return (
    <fieldset className="gr-field">
      <legend className="gr-label mb-2">{legend}</legend>
      <div className="grid gap-2">
        {decks.map(d => {
          const on = chosen.includes(d.id)
          return (
            <button key={d.id} type="button" aria-pressed={on} onClick={() => toggle(d)}
              className={`gr-btn ${on ? 'gr-btn-go' : 'gr-btn-soft'} justify-between text-left`} style={{ borderRadius: 16, minHeight: 64 }}>
              <span className="grid">
                <span>{d.label}{d.mature && <span className="ml-2 text-xs font-black opacity-70">21+</span>}</span>
                <span className="text-sm font-medium" style={{ opacity: 0.75 }}>{d.blurb}</span>
              </span>
              {on && <Check size={20} />}
            </button>
          )
        })}
      </div>
      {mature && (
        <label className="flex items-center gap-3 mt-3 cursor-pointer">
          <input type="checkbox" className="gr-check" checked={adultOk} onChange={e => setAdult(e.target.checked)} />
          <span className="text-sm">Everyone at this table is 21 or older (unlocks {mature.label})</span>
        </label>
      )}
    </fieldset>
  )
}

/** After the last round: optional review and booking links (never mid game). */
export function EndLinks({ title = 'Had fun?' }: { title?: string }) {
  return (
    <div className="gr-card gr-card-pad grid gap-3 w-full text-left">
      <p className="font-bold">{title}</p>
      <p className="gr-muted text-sm">Tell DJ Maskoff how the night went, or bring the GameRoom to your next party.</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/gameroom/review" className="gr-btn gr-btn-soft gr-btn-sm">Leave a review</Link>
        <a href={BOOKING_URL} className="gr-btn gr-btn-line gr-btn-sm">Book DJ Maskoff</a>
      </div>
    </div>
  )
}

/** Hand the phone over without showing the next player's screen. */
export function Handoff({ name, note, onReady }: { name: string; note?: string; onReady: () => void }) {
  return (
    <section className="gr-narrow pt-16 grid gap-5 text-center justify-items-center">
      <p className="gr-eyebrow">Pass the phone to</p>
      <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 64px)' }}>{name}</h1>
      {note && <p className="gr-muted">{note}</p>}
      <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={onReady} autoFocus>I&apos;m {name}, let&apos;s go</button>
    </section>
  )
}

/** Pick one of a few numbers (rounds, cards, seconds). */
export function Seg<T extends string | number>({ label, value, options, onChange, show }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void; show?: (v: T) => string }) {
  return (
    <div className="gr-field">
      <span className="gr-label">{label}</span>
      <div className="gr-seg">{options.map(n => <button key={String(n)} type="button" aria-pressed={value === n} onClick={() => onChange(n)}>{show ? show(n) : String(n)}</button>)}</div>
    </div>
  )
}

/** Final standings. Ties share a place. */
export function Ranking({ rows, unit }: { rows: { name: string; score: number; place: number }[]; unit?: (n: number) => string }) {
  return (
    <div className="gr-card w-full text-left">
      {rows.map((r, i) => (
        <div key={r.name + i} className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
          <span className="flex items-center gap-3 min-w-0">
            <span className="gr-num font-black" style={{ width: 22, color: r.place === 1 ? 'var(--gr-gold)' : 'var(--gr-muted)' }}>{r.place}</span>
            <span className="font-bold truncate">{r.name}</span>
          </span>
          <span className="gr-num font-black flex-none">{unit ? unit(r.score) : r.score}</span>
        </div>
      ))}
    </div>
  )
}

/** Big headline card for an end screen award. */
export function Award({ label, names, note, color = 'var(--gr-gold)' }: { label: string; names: string; note?: string; color?: string }) {
  return (
    <div className="gr-card gr-card-pad w-full">
      <p className="gr-eyebrow">{label}</p>
      <p className="font-black mt-1" style={{ fontSize: 22, color }}>{names}</p>
      {note && <p className="gr-muted text-sm">{note}</p>}
    </div>
  )
}

/** Player names for Pass & Play, with the saved nickname in the first seat. */
export function useNames(seats = 2): [string[], (n: string[]) => void] {
  const [nick] = useNickname()
  const [names, setNames] = useState<string[]>(() => Array.from({ length: seats }, () => ''))
  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])
  return [names, setNames]
}
