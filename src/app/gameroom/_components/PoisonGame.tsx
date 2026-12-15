'use client'

// Pick Your Poison: each player picks A or B in secret, passing the phone, then
// the table sees the split. At the end: who sided with the crowd the most and
// who went their own way.

import { useEffect, useState } from 'react'
import { RotateCcw, Settings2 } from 'lucide-react'
import { POISON_CARDS, POISON_DECKS, type PoisonCard } from '@/lib/gameroom/content/poison'
import { shuffle } from '@/lib/gameroom/quiz'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { DeckPicker, EndLinks, GameIntro, Handoff, useDecks } from './Common'
import { countPlay, useNickname, useSound } from './guest'

const COUNTS = [10, 15, 20]

export function PoisonGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const deckState = useDecks(POISON_DECKS)

  const [phase, setPhase] = useState<'setup' | 'pick' | 'cover' | 'reveal' | 'done'>('setup')
  const [names, setNames] = useState<string[]>(['', ''])
  const [count, setCount] = useState(10)
  const [players, setPlayers] = useState<string[]>([])
  const [cards, setCards] = useState<PoisonCard[]>([])
  const [index, setIndex] = useState(0)
  const [who, setWho] = useState(0)
  const [picks, setPicks] = useState<(0 | 1)[]>([])
  /** Per player, how many times they landed with the majority. */
  const [withCrowd, setWithCrowd] = useState<number[]>([])

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    if (!deckState.chosen.length) return deckState.setError('Pick at least one deck')
    const check = cleanPlayers(names)
    if (!check.ok) return deckState.setError(check.error)
    const pool = shuffle(POISON_CARDS.filter(c => deckState.chosen.includes(c.deck)), Math.random)
    setPlayers(check.players)
    setCards(pool.slice(0, count))
    setIndex(0)
    setWho(0)
    setPicks([])
    setWithCrowd(check.players.map(() => 0))
    setPhase('pick')
    countPlay(game.id, 'plays')
  }

  const choose = (side: 0 | 1) => {
    const next = [...picks, side]
    setPicks(next)
    sfx('tap')
    if (next.length >= players.length) {
      const a = next.filter(x => x === 0).length
      const b = next.length - a
      if (a !== b) {
        const major: 0 | 1 = a > b ? 0 : 1
        setWithCrowd(w => w.map((n, i) => n + (next[i] === major ? 1 : 0)))
      }
      setPhase('reveal')
      sfx('right')
    } else {
      setWho(next.length)
      setPhase('cover')
    }
  }

  const nextCard = () => {
    if (index + 1 >= cards.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setIndex(index + 1)
    setPicks([])
    setWho(0)
    setPhase('pick')
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={deckState} />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); deckState.setError('') }} min={2} max={12} />
            <p className="gr-hint">Everyone picks in secret, then the phone shows the split.</p>
          </div>
          <div className="gr-field">
            <span className="gr-label">How many cards?</span>
            <div className="gr-seg">{COUNTS.map(n => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}</div>
          </div>
          {deckState.error && <p className="gr-error" role="alert">{deckState.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const top = Math.max(...withCrowd)
    const low = Math.min(...withCrowd)
    const crowd = players.filter((_, i) => withCrowd[i] === top)
    const rebels = players.filter((_, i) => withCrowd[i] === low)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>That&apos;s a wrap</h1>
          {top !== low ? (
            <div className="grid gap-3 w-full">
              <div className="gr-card gr-card-pad"><p className="gr-eyebrow">Crowd pleaser</p><p className="font-black mt-1 gr-lime" style={{ fontSize: 22 }}>{crowd.join(', ')}</p><p className="gr-muted text-sm">Sided with the majority {top} times</p></div>
              <div className="gr-card gr-card-pad"><p className="gr-eyebrow">Wild card</p><p className="font-black mt-1" style={{ fontSize: 22, color: 'var(--gr-red)' }}>{rebels.join(', ')}</p><p className="gr-muted text-sm">Went their own way the most</p></div>
            </div>
          ) : <p className="gr-muted">Nobody stood out. This table thinks alike.</p>}
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={begin as any}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  const card = cards[index]
  const progress = `${index + 1} of ${cards.length}`

  if (phase === 'cover') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[who]} note="No peeking at the last pick." onReady={() => setPhase('pick')} /></Shell>
  }

  if (phase === 'reveal') {
    const sides: [string, string] = [card.a, card.b]
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-6 grid gap-4">
          <div className="flex justify-between"><span className="gr-eyebrow">The split</span><span className="gr-muted text-sm font-bold gr-num">{progress}</span></div>
          {sides.map((text, side) => {
            const who = players.filter((_, i) => picks[i] === side)
            const pct = Math.round((who.length / players.length) * 100)
            return (
              <div key={side} className="gr-frame rounded-[18px] p-5 grid gap-3 gr-result" style={{ boxShadow: `0 0 28px -14px ${side ? 'var(--gr-red)' : 'var(--gr-gold)'}` }}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-extrabold" style={{ fontSize: 20, lineHeight: 1.25 }}>{text}</p>
                  <span className="gr-marquee gr-num" style={{ fontSize: 34, color: side ? 'var(--gr-red)' : 'var(--gr-gold)' }}>{pct}%</span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: side ? 'var(--gr-red)' : 'var(--gr-gold)', transition: 'width .5s ease' }} />
                </div>
                <p className="text-sm gr-muted">{who.length ? who.join(', ') : 'Nobody'}</p>
              </div>
            )
          })}
          <p className="text-center gr-muted">Now defend your pick.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={nextCard} autoFocus>{index + 1 >= cards.length ? 'See results' : 'Next card'}</button>
        </section>
      </Shell>
    )
  }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-4">
        <div className="flex justify-between"><span className="gr-eyebrow">{POISON_DECKS.find(d => d.id === card.deck)?.label}</span><span className="gr-muted text-sm font-bold gr-num">{progress}</span></div>
        <p className="font-black gr-lime" style={{ fontSize: 20 }}>{players[who]}, pick your poison</p>
        <button type="button" className="gr-frame rounded-[20px] p-6 text-left font-extrabold gr-result" style={{ minHeight: 140, fontSize: 'clamp(21px, 6vw, 28px)', lineHeight: 1.25, color: 'var(--gr-text)', boxShadow: '0 0 30px -14px var(--gr-gold)' }} onClick={() => choose(0)}>{card.a}</button>
        <div className="flex items-center gap-3"><span className="flex-1 h-px" style={{ background: 'var(--gr-line-hi)' }} /><span className="gr-marquee gr-italic" style={{ fontSize: 22, color: 'var(--gr-red)' }}>Or</span><span className="flex-1 h-px" style={{ background: 'var(--gr-line-hi)' }} /></div>
        <button type="button" className="gr-frame rounded-[20px] p-6 text-left font-extrabold gr-result" style={{ minHeight: 140, fontSize: 'clamp(21px, 6vw, 28px)', lineHeight: 1.25, color: 'var(--gr-text)', boxShadow: '0 0 30px -14px var(--gr-red)' }} onClick={() => choose(1)}>{card.b}</button>
        <p className="gr-hint text-center">Pick {who + 1} of {players.length}. Your pick stays hidden until everyone is in.</p>
      </section>
    </Shell>
  )
}
