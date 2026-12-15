'use client'

// The Hot Seat: one player takes the seat, somebody else holds the phone and
// reads. Each question has a clock; an answer scores, a dodge (or time) does
// not. Everyone takes a turn and the most answers wins.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Flame, RotateCcw, Settings2, Trophy } from 'lucide-react'
import { HOT_CARDS, HOT_DECKS, type HotCard } from '@/lib/gameroom/content/hotseat'
import { shuffle } from '@/lib/gameroom/quiz'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { DeckPicker, EndLinks, GameIntro, useDecks } from './Common'
import { countPlay, useNickname, useSound } from './guest'

const PER_TURN = [3, 5, 7]
const SECONDS = [8, 10, 15]

export function HotSeatGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const deckState = useDecks(HOT_DECKS)

  const [phase, setPhase] = useState<'setup' | 'seat' | 'ask' | 'done'>('setup')
  const [names, setNames] = useState<string[]>(['', ''])
  const [perTurn, setPerTurn] = useState(5)
  const [seconds, setSeconds] = useState(10)
  const [players, setPlayers] = useState<string[]>([])
  const [scores, setScores] = useState<number[]>([])
  const [pool, setPool] = useState<HotCard[]>([])
  const [seat, setSeat] = useState(0)
  const [asked, setAsked] = useState(0)
  const [left, setLeft] = useState(0)
  const deadline = useRef(0)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!deckState.chosen.length) return deckState.setError('Pick at least one deck')
    const check = cleanPlayers(names)
    if (!check.ok) return deckState.setError(check.error)
    setPlayers(check.players)
    setScores(check.players.map(() => 0))
    setPool(shuffle(HOT_CARDS.filter(c => deckState.chosen.includes(c.deck)), Math.random))
    setSeat(0)
    setAsked(0)
    setPhase('seat')
    countPlay(game.id, 'plays')
  }

  const card = pool.length ? pool[(seat * perTurn + asked) % pool.length] : null

  const resolve = useCallback((answered: boolean) => {
    if (answered) setScores(s => s.map((n, i) => (i === seat ? n + 1 : n)))
    sfx(answered ? 'right' : 'wrong')
    if (asked + 1 < perTurn) { setAsked(asked + 1); deadline.current = Date.now() + seconds * 1000; setLeft(seconds * 1000); return }
    if (seat + 1 < players.length) { setSeat(seat + 1); setAsked(0); setPhase('seat'); return }
    setPhase('done')
    countPlay(game.id, 'finishes')
    sfx('win')
  }, [asked, perTurn, seat, players.length, seconds, sfx, game.id])

  // The clock. Running out counts as a dodge.
  useEffect(() => {
    if (phase !== 'ask') return
    const t = setInterval(() => {
      const ms = Math.max(0, deadline.current - Date.now())
      setLeft(ms)
      if (ms === 0) { clearInterval(t); resolve(false) }
    }, 100)
    return () => clearInterval(t)
  }, [phase, asked, seat, resolve])

  const startTurn = () => {
    deadline.current = Date.now() + seconds * 1000
    setLeft(seconds * 1000)
    setPhase('ask')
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
          </div>
          <div className="gr-field">
            <span className="gr-label">Questions per turn</span>
            <div className="gr-seg">{PER_TURN.map(n => <button key={n} type="button" aria-pressed={perTurn === n} onClick={() => setPerTurn(n)}>{n}</button>)}</div>
          </div>
          <div className="gr-field">
            <span className="gr-label">Seconds per question</span>
            <div className="gr-seg">{SECONDS.map(n => <button key={n} type="button" aria-pressed={seconds === n} onClick={() => setSeconds(n)}>{n}s</button>)}</div>
          </div>
          {deckState.error && <p className="gr-error" role="alert">{deckState.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const ranked = players.map((p, i) => ({ p, s: scores[i] })).sort((a, b) => b.s - a.s)
    const top = ranked[0].s
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{ranked.filter(r => r.s === top).map(r => r.p).join(' and ')} kept it real</h1>
          <div className="gr-card w-full text-left">
            {ranked.map((r, i) => (
              <div key={r.p} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                <span className="font-bold">{r.p}</span><span className="gr-num font-black">{r.s} of {perTurn}</span>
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

  if (phase === 'seat') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-14 grid gap-5 text-center justify-items-center">
          <Flame size={44} style={{ color: 'var(--gr-red)', filter: 'drop-shadow(0 0 14px rgba(255,48,73,.7))' }} />
          <p className="gr-eyebrow">In the hot seat</p>
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 64px)' }}>{players[seat]}</h1>
          <p className="gr-muted">Hand the phone to someone else to read. {perTurn} questions, {seconds} seconds each. Answer or dodge.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={startTurn} autoFocus>Start the clock</button>
        </section>
      </Shell>
    )
  }

  const pct = (left / (seconds * 1000)) * 100
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        <div className="flex justify-between"><span className="gr-eyebrow">{players[seat]}</span><span className="gr-muted text-sm font-bold gr-num">{asked + 1} of {perTurn}</span></div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(left / 1000)}>
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct < 30 ? 'var(--gr-red)' : 'var(--gr-gold)', transition: 'width .1s linear' }} />
        </div>
        <div key={`${seat}-${asked}`} className="gr-frame rounded-[20px] grid content-center p-7 gr-result" style={{ minHeight: 260, boxShadow: '0 0 32px -14px var(--gr-red)' }}>
          <p className="gr-marquee gr-num text-center" style={{ fontSize: 46, color: pct < 30 ? 'var(--gr-red)' : 'var(--gr-gold)' }}>{Math.ceil(left / 1000)}</p>
          <p className="font-extrabold text-center mt-3" style={{ fontSize: 'clamp(22px, 6.4vw, 30px)', lineHeight: 1.25 }} aria-live="polite">{card?.text}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="gr-btn gr-btn-line" style={{ minHeight: 64 }} onClick={() => resolve(false)}>Dodged</button>
          <button type="button" className="gr-btn gr-btn-go" style={{ minHeight: 64 }} onClick={() => resolve(true)}>Answered</button>
        </div>
      </section>
    </Shell>
  )
}
