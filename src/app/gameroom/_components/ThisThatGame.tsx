'use client'

// This or That: a speed round. Each player gets the same quick picks with a
// few seconds each (no time to overthink), then the phone shows who matched
// who. Solo shows your picks and how fast you decided.

import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw, Settings2, Zap } from 'lucide-react'
import { THIS_THAT, VIBES, type PairCard } from '@/lib/gameroom/content/social'
import { dealFrom, pairings } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const COUNTS = [10, 15, 20]
const SECONDS = [3, 5, 0]

export function ThisThatGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(1)
  const [count, setCount] = useState(10)
  const [seconds, setSeconds] = useState(5)

  const [phase, setPhase] = useState<'setup' | 'ready' | 'pick' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [cards, setCards] = useState<PairCard[]>([])
  const [who, setWho] = useState(0)
  const [index, setIndex] = useState(0)
  /** picks[player][card]: 0, 1 or -1 when the clock ran out. */
  const [picks, setPicks] = useState<number[][]>([])
  const [spent, setSpent] = useState<number[]>([])
  const [left, setLeft] = useState(0)
  const started = useRef(0)

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    const deal = dealFrom(THIS_THAT, decks.chosen, Math.random).slice(0, count)
    setPlayers(check.players)
    setCards(deal)
    setPicks(check.players.map(() => []))
    setSpent(check.players.map(() => 0))
    setWho(0)
    setIndex(0)
    setPhase('ready')
    countPlay(game.id, 'plays')
  }

  const startRun = () => {
    setIndex(0)
    started.current = Date.now()
    setLeft(seconds * 1000)
    setPhase('pick')
    sfx('go')
  }

  const choose = useCallback((side: number) => {
    const took = Date.now() - started.current
    // A double tap must not record the same card twice.
    setPicks(p => p.map((row, i) => (i === who && row.length === index ? [...row, side] : row)))
    setSpent(s => s.map((n, i) => (i === who ? n + took : n)))
    sfx(side < 0 ? 'wrong' : 'tap')
    if (index + 1 < cards.length) {
      setIndex(index + 1)
      started.current = Date.now()
      setLeft(seconds * 1000)
      return
    }
    if (who + 1 < players.length) { setWho(who + 1); setPhase('ready'); return }
    setPhase('done')
    countPlay(game.id, 'finishes')
    sfx('win')
  }, [who, index, cards.length, players.length, seconds, sfx, game.id])

  // The shot clock. Out of time counts as no pick.
  useEffect(() => {
    if (phase !== 'pick' || !seconds) return
    const t = setInterval(() => {
      const ms = Math.max(0, seconds * 1000 - (Date.now() - started.current))
      setLeft(ms)
      if (ms === 0) { clearInterval(t); choose(-1) }
    }, 100)
    return () => clearInterval(t)
  }, [phase, seconds, index, who, choose])

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={1} max={8} />
            <p className="gr-hint">Add more players and the phone shows who thinks alike.</p>
          </div>
          <Seg label="How many picks?" value={count} options={COUNTS} onChange={setCount} />
          <Seg label="Shot clock" value={seconds} options={SECONDS} onChange={setSeconds} show={n => (n ? `${n}s` : 'Off')} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'ready') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-14 grid gap-5 text-center justify-items-center">
          <Zap size={44} className="gr-lime" />
          {players.length > 1 && <p className="gr-eyebrow">Pass the phone to</p>}
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 64px)' }}>{players[who]}</h1>
          <p className="gr-muted">{cards.length} picks{seconds ? `, ${seconds} seconds each` : ''}. Go with your gut.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={startRun} autoFocus>I&apos;m ready</button>
        </section>
      </Shell>
    )
  }

  if (phase === 'done') {
    const solo = players.length === 1
    const pairs = pairings(picks)
    const best = pairs[0]
    const worst = pairs[pairs.length - 1]
    const avg = (i: number) => (spent[i] / Math.max(1, cards.length) / 1000).toFixed(1)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{solo ? 'Your picks' : 'Who thinks alike'}</h1>
          {solo ? (
            <Award label="Decision speed" names={`${avg(0)} seconds a pick`} note={`${picks[0].filter(x => x < 0).length} left hanging`} />
          ) : (
            <div className="grid gap-3 w-full">
              <Award label="Twins tonight" names={`${players[best.a]} and ${players[best.b]}`} note={`Same pick ${best.pct}% of the time`} />
              {pairs.length > 1 && <Award label="Total opposites" names={`${players[worst.a]} and ${players[worst.b]}`} note={`Same pick only ${worst.pct}% of the time`} color="var(--gr-red)" />}
            </div>
          )}
          <div className="gr-card w-full text-left">
            {cards.map((c, k) => (
              <div key={c.id} className="px-5 py-3 grid gap-1" style={{ borderTop: k ? '1px solid var(--gr-line)' : undefined }}>
                <p className="font-bold">{c.a} <span className="gr-muted">or</span> {c.b}</p>
                <p className="text-sm gr-muted">
                  {players.map((p, i) => {
                    const v = picks[i][k]
                    return `${solo ? '' : `${p}: `}${v === 0 ? c.a : v === 1 ? c.b : 'no pick'}`
                  }).join(' · ')}
                </p>
              </div>
            ))}
          </div>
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
  const pct = seconds ? (left / (seconds * 1000)) * 100 : 100
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-4">
        <div className="flex justify-between"><span className="gr-eyebrow">{players[who]}</span><span className="gr-muted text-sm font-bold gr-num">{index + 1} of {cards.length}</span></div>
        {seconds > 0 && (
          <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(left / 1000)}>
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct < 35 ? 'var(--gr-red)' : 'var(--gr-gold)', transition: 'width .1s linear' }} />
          </div>
        )}
        <div key={card.id} className="grid gap-3 gr-pop">
          <button type="button" className="gr-tt" data-side="a" onClick={() => choose(0)}>{card.a}</button>
          <span className="gr-marquee gr-italic text-center" style={{ fontSize: 22, color: 'var(--gr-red)' }}>Or</span>
          <button type="button" className="gr-tt" data-side="b" onClick={() => choose(1)}>{card.b}</button>
        </div>
      </section>
    </Shell>
  )
}
