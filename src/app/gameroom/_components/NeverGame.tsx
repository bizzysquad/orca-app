'use client'

// Never Have I Ever: read the card, tap everyone who HAS done it, and they
// lose a life. Last one standing (or the cleanest record when the deck runs
// out) takes it. No drinking needed.

import { useState } from 'react'
import { RotateCcw, Settings2, SkipForward } from 'lucide-react'
import { NEVER, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { dealFrom, leaders, loseLives, neverOver, rankBy, stillIn } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const LIVES = [3, 5, 10]

export function NeverGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(3)
  const [maxLives, setMaxLives] = useState<number>(5)

  const [phase, setPhase] = useState<'setup' | 'play' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [lives, setLives] = useState<number[]>([])
  const [cards, setCards] = useState<SocialCard[]>([])
  const [index, setIndex] = useState(0)
  const [did, setDid] = useState<boolean[]>([])
  const [outOrder, setOutOrder] = useState<number[]>([])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    setPlayers(check.players)
    setLives(check.players.map(() => maxLives))
    setDid(check.players.map(() => false))
    setCards(dealFrom(NEVER, decks.chosen, Math.random))
    setIndex(0)
    setOutOrder([])
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  const next = (skip = false) => {
    const after = skip ? lives : loseLives(lives, did)
    const newlyOut = lives.flatMap((n, i) => (n > 0 && after[i] === 0 ? [i] : []))
    if (newlyOut.length) sfx('wrong')
    else sfx('tap')
    setLives(after)
    setOutOrder(o => [...o, ...newlyOut])
    setDid(players.map(() => false))
    const left = cards.length - (index + 1)
    if (neverOver(after, left)) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setIndex(index + 1)
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={2} max={12} />
            <p className="gr-hint">Each card, tap everyone who has done it. They lose a life.</p>
          </div>
          <Seg label="Lives each" value={maxLives} options={LIVES} onChange={setMaxLives} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const rows = rankBy(players, lives)
    const top = leaders(lives)
    // Most stories: the first one out, or the fewest lives left.
    const wild = outOrder.length ? [outOrder[0]] : leaders(lives, true)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{top.length === 1 ? `${players[top[0]]} wins` : 'Game over'}</h1>
          <div className="grid gap-3 w-full">
            <Award label="Cleanest record" names={top.map(i => players[i]).join(', ')} note={`${lives[top[0]]} of ${maxLives} lives left`} />
            {wild.some(i => !top.includes(i)) && <Award label="Most stories to tell" names={wild.map(i => players[i]).join(', ')} note="Ask them about it" color="var(--gr-red)" />}
          </div>
          <Ranking rows={rows} unit={n => `${n} ${n === 1 ? 'life' : 'lives'}`} />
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
  const alive = stillIn(lives)
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        <div className="flex items-center justify-between">
          <span className="gr-eyebrow">{vibe?.label}</span>
          <span className="gr-muted text-sm font-bold gr-num">{alive.length} still in</span>
        </div>
        <div key={card.id} className="gr-card gr-pop grid content-center gap-3 p-7" style={{ minHeight: 230, borderColor: 'var(--gr-line-hi)', background: vibe?.mature ? '#24131c' : 'var(--gr-surface)' }}>
          <p className="gr-marquee gr-italic" style={{ fontSize: 22, color: 'var(--gr-gold)' }}>Never have I ever</p>
          <p className="font-extrabold" style={{ fontSize: 'clamp(24px, 7vw, 32px)', lineHeight: 1.25 }} aria-live="polite">{card.text}</p>
        </div>
        <div className="grid gap-2">
          <p className="gr-label">Tap everyone who has</p>
          <div className="gr-picks">
            {players.map((p, i) => {
              const out = lives[i] === 0
              return (
                <button key={i} type="button" className="gr-pick" aria-pressed={did[i]} disabled={out}
                  onClick={() => { setDid(d => d.map((x, j) => (j === i ? !x : x))); sfx('tap') }}>
                  <span className="truncate">{p}</span>
                  <span className="gr-lives" aria-label={`${lives[i]} lives`}>
                    {out ? 'Out' : Array.from({ length: Math.min(lives[i], 10) }, (_, k) => <i key={k} data-lose={did[i] && k === lives[i] - 1 ? '' : undefined} />)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="gr-btn gr-btn-line" aria-label="Skip this card" onClick={() => next(true)}><SkipForward size={18} /></button>
          <button type="button" className="gr-btn gr-btn-go" onClick={() => next()}>{did.some(Boolean) ? 'Take the hit' : 'Nobody has, next'}</button>
        </div>
      </section>
    </Shell>
  )
}
