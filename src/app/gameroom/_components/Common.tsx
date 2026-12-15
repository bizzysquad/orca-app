'use client'

// Shared pieces for the party game screens: the intro header, the deck picker
// with the 21+ gate for After Dark, and the end of game card.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { useGuestEvent } from './guest'

export function GameIntro({ game, extra }: { game: GameInfo; extra?: React.ReactNode }) {
  return (
    <div>
      <p className="gr-eyebrow">{game.players} players</p>
      <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
      <p className="gr-muted mt-3">{game.about}</p>
      {extra}
    </div>
  )
}

export interface Deck { id: string; label: string; blurb: string; mature: boolean }

/**
 * Deck choice with the After Dark rules: hidden when the guest's event turns
 * mature content off, and locked until the table confirms everyone is 21+.
 */
export function useDecks(all: readonly Deck[]) {
  const [event] = useGuestEvent()
  const matureAllowed = !event || event.mature
  const decks = all.filter(d => !d.mature || matureAllowed)
  const [chosen, setChosen] = useState<string[]>(all.filter(d => !d.mature).map(d => d.id))
  const [adultOk, setAdultOk] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!matureAllowed) setChosen(c => c.filter(id => !all.find(d => d.id === id)?.mature))
  }, [matureAllowed, all])
  const setAdult = (on: boolean) => {
    setAdultOk(on)
    if (!on) setChosen(c => c.filter(id => !all.find(d => d.id === id)?.mature))
    setError('')
  }
  const toggle = (d: Deck) => {
    if (chosen.includes(d.id)) return setChosen(chosen.filter(x => x !== d.id))
    if (d.mature && !adultOk) return setError('After Dark is for grown folks. Confirm everyone at the table is 21 or older first.')
    setChosen([...chosen, d.id])
    setError('')
  }
  return { decks, chosen, toggle, adultOk, setAdult, matureAllowed, eventName: event?.name, error, setError }
}

export function DeckPicker({ state }: { state: ReturnType<typeof useDecks> }) {
  const { decks, chosen, toggle, adultOk, setAdult, matureAllowed, eventName } = state
  return (
    <fieldset className="gr-field">
      <legend className="gr-label mb-2">Pick your decks</legend>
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
      {decks.some(d => d.mature) ? (
        <label className="flex items-center gap-3 mt-3 cursor-pointer">
          <input type="checkbox" className="gr-check" checked={adultOk} onChange={e => setAdult(e.target.checked)} />
          <span className="text-sm">Everyone at this table is 21 or older (unlocks After Dark)</span>
        </label>
      ) : !matureAllowed ? (
        <p className="gr-hint mt-2">Mature questions are turned off for {eventName}.</p>
      ) : null}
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
