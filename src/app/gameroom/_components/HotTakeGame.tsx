'use client'

// Unpopular Opinions: you get a hot take, say if you agree, then make your
// case before the clock runs out. Everyone you win over is a point. Most
// convincing talker at the end takes it.

import { useEffect, useRef, useState } from 'react'
import { Mic, RotateCcw, Settings2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { TAKES, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { dealFrom, leaders, rankBy, takePoints } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const ROUNDS = [1, 2, 3]
const SECONDS = [20, 30, 45]

export function HotTakeGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(3)
  const [rounds, setRounds] = useState(2)
  const [seconds, setSeconds] = useState(30)

  const [phase, setPhase] = useState<'setup' | 'mic' | 'defend' | 'vote' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [scores, setScores] = useState<number[]>([])
  const [cards, setCards] = useState<SocialCard[]>([])
  const [turn, setTurn] = useState(0)
  const [agree, setAgree] = useState(true)
  const [won, setWon] = useState<boolean[]>([])
  const [left, setLeft] = useState(0)
  const deadline = useRef(0)
  /** The take that won over the fewest people, for the end screen. */
  const [coldest, setColdest] = useState<{ text: string; who: string; n: number } | null>(null)

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    setPlayers(check.players)
    setScores(check.players.map(() => 0))
    setCards(dealFrom(TAKES, decks.chosen, Math.random))
    setTurn(0)
    setColdest(null)
    setPhase('mic')
    countPlay(game.id, 'plays')
  }

  const speaker = players.length ? turn % players.length : 0
  const card = cards.length ? cards[turn % cards.length] : null

  const takeSide = (yes: boolean) => {
    setAgree(yes)
    deadline.current = Date.now() + seconds * 1000
    setLeft(seconds * 1000)
    setPhase('defend')
    sfx('go')
  }

  const toVote = () => {
    setWon(players.map(() => false))
    setPhase('vote')
  }

  useEffect(() => {
    if (phase !== 'defend') return
    const t = setInterval(() => {
      const ms = Math.max(0, deadline.current - Date.now())
      setLeft(ms)
      if (ms === 0) { clearInterval(t); sfx('tick'); setWon(players.map(() => false)); setPhase('vote') }
    }, 100)
    return () => clearInterval(t)
  }, [phase, players, sfx])

  const score = () => {
    const n = takePoints(won.filter(Boolean).length, players.length - 1)
    setScores(s => s.map((x, i) => (i === speaker ? x + n : x)))
    if (card && (!coldest || n < coldest.n)) setColdest({ text: card.text, who: players[speaker], n })
    sfx(n ? 'right' : 'wrong')
    if (turn + 1 >= rounds * players.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setTurn(turn + 1)
    setPhase('mic')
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
            <p className="gr-hint">Every person you bring over to your side is a point.</p>
          </div>
          <Seg label="Turns each" value={rounds} options={ROUNDS} onChange={setRounds} />
          <Seg label="Time to make your case" value={seconds} options={SECONDS} onChange={setSeconds} show={n => `${n}s`} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const top = leaders(scores)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Mic size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 36 }}>Mic drop</h1>
          <div className="grid gap-3 w-full">
            <Award label="Most convincing" names={top.map(i => players[i]).join(', ')} note={`Won over ${scores[top[0]]} ${scores[top[0]] === 1 ? 'person' : 'people'}`} />
            {coldest && <Award label="Hardest sell" names={`"${coldest.text}"`} note={`${coldest.who} won over ${coldest.n === 0 ? 'nobody' : coldest.n}`} color="var(--gr-red)" />}
          </div>
          <Ranking rows={rankBy(players, scores)} unit={n => `${n} pts`} />
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  if (!card) return null
  const vibe = VIBES.find(v => v.id === card.deck)
  const round = Math.floor(turn / players.length) + 1
  const takeCard = (
    <div key={card.id} className="gr-frame rounded-[20px] grid content-center gap-3 p-7 gr-pop" style={{ minHeight: 210, boxShadow: '0 0 32px -14px var(--gr-red)' }}>
      <p className="gr-marquee gr-italic" style={{ fontSize: 20, color: 'var(--gr-red)' }}>Hot take</p>
      <p className="font-extrabold" style={{ fontSize: 'clamp(24px, 7vw, 32px)', lineHeight: 1.22 }} aria-live="polite">{card.text}</p>
    </div>
  )
  const header = (
    <div className="flex items-center justify-between">
      <span className="gr-eyebrow">{players[speaker]} on the mic · {vibe?.label}</span>
      <span className="gr-muted text-sm font-bold gr-num">Round {round} of {rounds}</span>
    </div>
  )

  if (phase === 'mic') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-6 grid gap-5">
          {header}
          {takeCard}
          <p className="font-black gr-lime text-center" style={{ fontSize: 20 }}>{players[speaker]}, where do you stand?</p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="gr-btn gr-btn-line" style={{ minHeight: 64 }} onClick={() => takeSide(false)}><ThumbsDown size={18} />I disagree</button>
            <button type="button" className="gr-btn gr-btn-go" style={{ minHeight: 64 }} onClick={() => takeSide(true)}><ThumbsUp size={18} />I agree</button>
          </div>
        </section>
      </Shell>
    )
  }

  if (phase === 'defend') {
    const pct = (left / (seconds * 1000)) * 100
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-6 grid gap-5">
          {header}
          <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(left / 1000)}>
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct < 25 ? 'var(--gr-red)' : 'var(--gr-gold)', transition: 'width .1s linear' }} />
          </div>
          <p className="gr-marquee gr-num text-center" style={{ fontSize: 56, color: pct < 25 ? 'var(--gr-red)' : 'var(--gr-gold)' }}>{Math.ceil(left / 1000)}</p>
          {takeCard}
          <p className="text-center font-bold">{players[speaker]} says: {agree ? 'facts' : 'no way'}. Make your case.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={toVote}>Done talking</button>
        </section>
      </Shell>
    )
  }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        {header}
        <p className="font-extrabold text-center" style={{ fontSize: 22 }}>Who did {players[speaker]} win over?</p>
        <p className="gr-muted text-center text-sm">Tap everyone who now {agree ? 'agrees' : 'disagrees'} with the take, same as {players[speaker]}.</p>
        <div className="gr-picks">
          {players.map((p, i) => i !== speaker && (
            <button key={i} type="button" className="gr-pick" aria-pressed={won[i]} onClick={() => { setWon(w => w.map((x, j) => (j === i ? !x : x))); sfx('tap') }}><span className="truncate">{p}</span></button>
          ))}
        </div>
        <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={score}>{won.some(Boolean) ? `Score ${won.filter(Boolean).length}` : 'Nobody, next'}</button>
      </section>
    </Shell>
  )
}
