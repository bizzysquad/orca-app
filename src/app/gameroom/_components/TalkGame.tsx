'use client'

// Table Talk: draw a card, answer it, pass the phone. No scores. After Dark
// (mature) stays off unless the guest turns it on, and is hidden entirely
// when the guest's event has mature content turned off.

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Check, RotateCcw, Settings2, Shuffle } from 'lucide-react'
import { TALK_CARDS, TALK_DECKS } from '@/lib/gameroom/content/tabletalk'
import { shuffle } from '@/lib/gameroom/quiz'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { countPlay, useGuestEvent, useNickname, useSound } from './guest'

export function TalkGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const [event] = useGuestEvent()
  const { play: sfx } = useSound()
  const matureAllowed = !event || event.mature
  const decks = useMemo(() => TALK_DECKS.filter(d => !d.mature || matureAllowed), [matureAllowed])

  const [phase, setPhase] = useState<'setup' | 'play'>('setup')
  const [chosen, setChosen] = useState<string[]>(TALK_DECKS.filter(d => !d.mature).map(d => d.id))
  const [adultOk, setAdultOk] = useState(false)
  const [names, setNames] = useState<string[]>(['', ''])
  const [error, setError] = useState('')
  const [players, setPlayers] = useState<string[]>([])
  const [cards, setCards] = useState<typeof TALK_CARDS>([])
  const [index, setIndex] = useState(0)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])
  // A finished deck counts once.
  useEffect(() => {
    if (phase === 'play' && cards.length > 0 && index === cards.length) countPlay(game.id, 'finishes')
  }, [phase, index, cards.length, game.id])
  // If the event blocks mature content, drop After Dark from the picks.
  useEffect(() => { if (!matureAllowed) setChosen(c => c.filter(id => id !== 'afterdark')) }, [matureAllowed])

  const toggle = (id: string, mature: boolean) => {
    if (chosen.includes(id)) return setChosen(chosen.filter(x => x !== id))
    if (mature && !adultOk) return setError('After Dark is for grown folks. Confirm everyone at the table is 21 or older first.')
    setChosen([...chosen, id])
    setError('')
  }

  const deal = () => setCards(shuffle(TALK_CARDS.filter(c => chosen.includes(c.deck)), Math.random))

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chosen.length) return setError('Pick at least one deck')
    const named = names.some(n => n.trim())
    if (named) {
      const check = cleanPlayers(names)
      if (!check.ok) return setError(check.error)
      setPlayers(check.players)
    } else setPlayers([])
    deal()
    setIndex(0)
    setError('')
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <div>
            <p className="gr-eyebrow">{game.players} players</p>
            <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
            <p className="gr-muted mt-3">{game.about}</p>
          </div>

          <fieldset className="gr-field">
            <legend className="gr-label mb-2">Pick your decks</legend>
            <div className="grid gap-2">
              {decks.map(d => {
                const on = chosen.includes(d.id)
                return (
                  <button key={d.id} type="button" aria-pressed={on} onClick={() => toggle(d.id, d.mature)}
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
            {matureAllowed ? (
              <label className="flex items-center gap-3 mt-3 cursor-pointer">
                <input type="checkbox" className="gr-check" checked={adultOk} onChange={e => { setAdultOk(e.target.checked); if (!e.target.checked) setChosen(c => c.filter(id => id !== 'afterdark')); setError('') }} />
                <span className="text-sm">Everyone at this table is 21 or older (unlocks After Dark)</span>
              </label>
            ) : (
              <p className="gr-hint mt-2">Mature questions are turned off for {event?.name}.</p>
            )}
          </fieldset>

          <div className="gr-field">
            <span className="gr-label">Names <span className="gr-hint">(optional)</span></span>
            <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={10} />
            <p className="gr-hint">Add names and each card says whose turn it is. Leave them blank to just pass it around.</p>
          </div>

          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Deal the cards</button>
        </form>
      </Shell>
    )
  }

  const done = index >= cards.length
  const card = cards[index]
  const deck = card ? TALK_DECKS.find(d => d.id === card.deck) : null
  const who = players.length ? players[index % players.length] : null

  if (done) {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-12 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 36 }}>That&apos;s the deck</h1>
          <p className="gr-muted">You went through all {cards.length} cards. Shuffle up and go again, or try another game.</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => { deal(); setIndex(0); countPlay(game.id, 'plays') }}><RotateCcw size={18} />Shuffle</button>
          </div>
          <div className="gr-card gr-card-pad grid gap-3 w-full text-left">
            <p className="font-bold">Good conversation?</p>
            <p className="gr-muted text-sm">Tell DJ Maskoff how the night went, or bring the GameRoom to your next party.</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/gameroom/review" className="gr-btn gr-btn-soft gr-btn-sm">Leave a review</Link>
              <a href={BOOKING_URL} className="gr-btn gr-btn-line gr-btn-sm">Book DJ Maskoff</a>
            </div>
          </div>
        </section>
      </Shell>
    )
  }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        <div className="flex items-center justify-between">
          <span className="gr-eyebrow">{deck?.label}</span>
          <span className="gr-muted text-sm font-bold gr-num">{index + 1} of {cards.length}</span>
        </div>
        <div key={card.id} className="gr-card gr-result grid content-center gap-4 p-7" style={{ minHeight: 300, borderColor: 'var(--gr-line-hi)', background: deck?.mature ? '#24131c' : 'var(--gr-surface)' }}>
          {who && <p className="font-black gr-lime" style={{ fontSize: 18 }}>{who}</p>}
          <p className="font-extrabold" style={{ fontSize: 'clamp(24px, 7vw, 34px)', lineHeight: 1.25 }} aria-live="polite">{card.text}</p>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="gr-btn gr-btn-line" aria-label="Shuffle the deck" onClick={() => { deal(); setIndex(0) }}><Shuffle size={18} /></button>
          <button type="button" className="gr-btn gr-btn-go" onClick={() => { setIndex(i => i + 1); sfx('tap') }} autoFocus>Next card</button>
        </div>
        <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-center" onClick={() => setPhase('setup')}><Settings2 size={16} />Change decks</button>
      </section>
    </Shell>
  )
}
