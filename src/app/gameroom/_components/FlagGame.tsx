'use client'

// Red Flag or Green Flag: a behavior on the card, everybody calls it. Quick
// mode is one screen where you tap each person's call; secret mode passes the
// phone. Solo works too. The end crowns the pickiest and the most forgiving.

import { useState } from 'react'
import { Flag, RotateCcw, Settings2 } from 'lucide-react'
import { FLAGS, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { dealFrom, leaders, pairings, sideCounts } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Handoff, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const COUNTS = [10, 15, 20]
const GREEN = 0
const RED = 1
type Style = 'quick' | 'secret'

export function FlagGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny', 'date'])
  const [names, setNames] = useNames(2)
  const [count, setCount] = useState(10)
  const [style, setStyle] = useState<Style>('quick')

  const [phase, setPhase] = useState<'setup' | 'call' | 'cover' | 'reveal' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [cards, setCards] = useState<SocialCard[]>([])
  const [index, setIndex] = useState(0)
  /** calls[player][card]: GREEN, RED or -1. */
  const [calls, setCalls] = useState<number[][]>([])
  const [who, setWho] = useState(0)

  const solo = players.length === 1

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    const deal = dealFrom(FLAGS, decks.chosen, Math.random).slice(0, count)
    setPlayers(check.players)
    setCards(deal)
    setCalls(check.players.map(() => deal.map(() => -1)))
    setIndex(0)
    setWho(0)
    setPhase('call')
    countPlay(game.id, 'plays')
  }

  const setCall = (p: number, side: number) => setCalls(c => c.map((row, i) => (i === p ? row.map((x, k) => (k === index ? side : x)) : row)))

  /** Secret and solo: one call, then the next person (or the reveal). */
  const callAndPass = (side: number) => {
    setCall(who, side)
    sfx('tap')
    if (who + 1 < players.length) { setWho(who + 1); setPhase('cover') }
    else { setPhase('reveal'); sfx('right') }
  }

  const nextCard = () => {
    if (index + 1 >= cards.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setIndex(index + 1)
    setWho(0)
    setPhase('call')
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={1} max={12} />
            <p className="gr-hint">Playing alone? Remove the second seat.</p>
          </div>
          {names.length > 1 && (
            <div className="gr-field">
              <span className="gr-label">How do you call it?</span>
              <div className="gr-seg">
                <button type="button" aria-pressed={style === 'quick'} onClick={() => setStyle('quick')}>Out loud</button>
                <button type="button" aria-pressed={style === 'secret'} onClick={() => setStyle('secret')}>Secret</button>
              </div>
            </div>
          )}
          <Seg label="How many cards?" value={count} options={COUNTS} onChange={setCount} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const reds = sideCounts(calls, RED)
    const greens = sideCounts(calls, GREEN)
    const picky = leaders(reds)
    const easy = leaders(greens)
    const twins = players.length > 2 ? pairings(calls)[0] : null
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>Flags counted</h1>
          {solo ? (
            <Award label="Your verdict" names={`${reds[0]} red, ${greens[0]} green`} note={reds[0] > greens[0] ? 'High standards. We respect it.' : reds[0] < greens[0] ? 'You give people a chance.' : 'Perfectly balanced.'} />
          ) : (
            <div className="grid gap-3 w-full">
              <Award label="Pickiest" names={picky.map(i => players[i]).join(', ')} note={`${reds[picky[0]]} red flags`} color="var(--gr-red)" />
              <Award label="Most forgiving" names={easy.map(i => players[i]).join(', ')} note={`${greens[easy[0]]} green flags`} color="var(--gr-good)" />
              {twins && <Award label="Same standards" names={`${players[twins.a]} and ${players[twins.b]}`} note={`Called it the same ${twins.pct}% of the time`} />}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  const card = cards[index]
  const vibe = VIBES.find(v => v.id === card.deck)
  const progress = `${index + 1} of ${cards.length}`

  if (phase === 'cover') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[who]} note="Make your call in secret." onReady={() => setPhase('call')} /></Shell>
  }

  const cardView = (
    <div key={card.id} className="gr-card gr-pop grid content-center p-7" style={{ minHeight: 190, borderColor: 'var(--gr-line-hi)', background: vibe?.mature ? '#24131c' : 'var(--gr-surface)' }}>
      <p className="font-extrabold" style={{ fontSize: 'clamp(23px, 6.6vw, 30px)', lineHeight: 1.25 }} aria-live="polite">{card.text}</p>
    </div>
  )

  if (phase === 'reveal') {
    const red = players.filter((_, i) => calls[i][index] === RED)
    const green = players.filter((_, i) => calls[i][index] === GREEN)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-6 grid gap-4">
          <div className="flex justify-between"><span className="gr-eyebrow">The calls</span><span className="gr-muted text-sm font-bold gr-num">{progress}</span></div>
          {cardView}
          <div className="grid grid-cols-2 gap-3">
            <div className="gr-flag-tally" data-side="red"><Flag size={22} /><b className="gr-marquee gr-num">{red.length}</b><span>{red.join(', ') || 'Nobody'}</span></div>
            <div className="gr-flag-tally" data-side="green"><Flag size={22} /><b className="gr-marquee gr-num">{green.length}</b><span>{green.join(', ') || 'Nobody'}</span></div>
          </div>
          {!solo && red.length && green.length ? <p className="text-center gr-muted">Split decision. Make your case.</p> : null}
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={nextCard} autoFocus>{index + 1 >= cards.length ? 'See the results' : 'Next card'}</button>
        </section>
      </Shell>
    )
  }

  const quick = style === 'quick' && !solo
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-4">
        <div className="flex justify-between"><span className="gr-eyebrow">{vibe?.label}</span><span className="gr-muted text-sm font-bold gr-num">{progress}</span></div>
        {cardView}
        {quick ? (
          <>
            <p className="gr-label">Make each person's call</p>
            <div className="grid gap-2">
              {players.map((p, i) => {
                const c = calls[i][index]
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="font-bold flex-1 truncate">{p}</span>
                    <button type="button" className="gr-flag-btn" data-side="green" aria-pressed={c === GREEN} onClick={() => { setCall(i, GREEN); sfx('tap') }}>Green</button>
                    <button type="button" className="gr-flag-btn" data-side="red" aria-pressed={c === RED} onClick={() => { setCall(i, RED); sfx('tap') }}>Red</button>
                  </div>
                )
              })}
            </div>
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" disabled={calls.some(row => row[index] < 0)} onClick={() => { setPhase('reveal'); sfx('right') }}>Show the calls</button>
          </>
        ) : (
          <>
            {!solo && <p className="font-black gr-lime" style={{ fontSize: 20 }}>{players[who]}, make the call</p>}
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="gr-flag-big" data-side="red" onClick={() => callAndPass(RED)}><Flag size={30} />Red flag</button>
              <button type="button" className="gr-flag-big" data-side="green" onClick={() => callAndPass(GREEN)}><Flag size={30} />Green flag</button>
            </div>
          </>
        )}
      </section>
    </Shell>
  )
}
