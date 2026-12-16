'use client'

// Truth or Dare: on your turn pick truth, dare or let the phone decide. A
// truth that gets answered is worth 1, a dare that gets done is worth 2,
// chickening out is worth nothing. Bravest score after the rounds wins.

import { useState } from 'react'
import { Dices, RotateCcw, Settings2 } from 'lucide-react'
import { DARES, TRUTHS, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { DARE_POINTS, TRUTH_POINTS, dealFrom, leaders, rankBy, truthDarePoints } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const ROUNDS = [3, 5, 7]
type Kind = 'truth' | 'dare'

export function TruthDareGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(2)
  const [rounds, setRounds] = useState(5)

  const [phase, setPhase] = useState<'setup' | 'choose' | 'card' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [scores, setScores] = useState<number[]>([])
  const [chickens, setChickens] = useState<number[]>([])
  const [truths, setTruths] = useState<SocialCard[]>([])
  const [dares, setDares] = useState<SocialCard[]>([])
  const [used, setUsed] = useState({ truth: 0, dare: 0 })
  const [turn, setTurn] = useState(0)
  const [kind, setKind] = useState<Kind>('truth')

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    setPlayers(check.players)
    setScores(check.players.map(() => 0))
    setChickens(check.players.map(() => 0))
    setTruths(dealFrom(TRUTHS, decks.chosen, Math.random))
    setDares(dealFrom(DARES, decks.chosen, Math.random))
    setUsed({ truth: 0, dare: 0 })
    setTurn(0)
    setPhase('choose')
    countPlay(game.id, 'plays')
  }

  const pick = (k: Kind) => { setKind(k); setPhase('card'); sfx('go') }

  const resolve = (done: boolean) => {
    const who = turn % players.length
    const pts = truthDarePoints(kind, done)
    setScores(s => s.map((n, i) => (i === who ? n + pts : n)))
    if (!done) setChickens(c => c.map((n, i) => (i === who ? n + 1 : n)))
    setUsed(u => ({ ...u, [kind]: u[kind] + 1 }))
    sfx(done ? 'right' : 'wrong')
    if (turn + 1 >= rounds * players.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setTurn(turn + 1)
    setPhase('choose')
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
            <p className="gr-hint">Truths are worth {TRUTH_POINTS}, dares are worth {DARE_POINTS}. Chicken out and you get nothing.</p>
          </div>
          <Seg label="Rounds" value={rounds} options={ROUNDS} onChange={setRounds} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const top = leaders(scores)
    const scared = leaders(chickens)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{top.map(i => players[i]).join(' and ')} {top.length > 1 ? 'tie' : 'wins'}</h1>
          <div className="grid gap-3 w-full">
            <Award label="Bravest at the table" names={top.map(i => players[i]).join(', ')} note={`${scores[top[0]]} points`} />
            {chickens[scared[0]] > 0 && <Award label="Biggest chicken" names={scared.map(i => players[i]).join(', ')} note={`Backed out ${chickens[scared[0]]} ${chickens[scared[0]] === 1 ? 'time' : 'times'}`} color="var(--gr-red)" />}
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

  const who = players[turn % players.length]
  const round = Math.floor(turn / players.length) + 1

  if (phase === 'choose') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <p className="gr-eyebrow">Round {round} of {rounds}</p>
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 60px)' }}>{who}</h1>
          <p className="gr-muted">Truth or dare?</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-td gr-td-truth" onClick={() => pick('truth')}><span className="gr-marquee">Truth</span><small>{TRUTH_POINTS} point</small></button>
            <button type="button" className="gr-td gr-td-dare" onClick={() => pick('dare')}><span className="gr-marquee">Dare</span><small>{DARE_POINTS} points</small></button>
          </div>
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={() => pick(Math.random() < 0.5 ? 'truth' : 'dare')}><Dices size={16} />Let the phone pick</button>
        </section>
      </Shell>
    )
  }

  const deck = kind === 'truth' ? truths : dares
  const card = deck[used[kind] % deck.length]
  const vibe = VIBES.find(v => v.id === card.deck)
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        <div className="flex items-center justify-between">
          <span className="gr-eyebrow">{who} · {vibe?.label}</span>
          <span className="gr-muted text-sm font-bold gr-num">Round {round} of {rounds}</span>
        </div>
        <div key={card.id} className="gr-frame rounded-[20px] grid content-center gap-3 p-7 gr-pop" style={{ minHeight: 280, boxShadow: `0 0 32px -14px ${kind === 'dare' ? 'var(--gr-red)' : 'var(--gr-gold)'}` }}>
          <p className="gr-marquee gr-italic" style={{ fontSize: 26, color: kind === 'dare' ? 'var(--gr-red)' : 'var(--gr-gold)' }}>{kind === 'dare' ? 'Dare' : 'Truth'}</p>
          <p className="font-extrabold" style={{ fontSize: 'clamp(22px, 6.4vw, 30px)', lineHeight: 1.25 }} aria-live="polite">{card.text}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="gr-btn gr-btn-line" style={{ minHeight: 64 }} onClick={() => resolve(false)}>Chickened out</button>
          <button type="button" className="gr-btn gr-btn-go" style={{ minHeight: 64 }} onClick={() => resolve(true)}>{kind === 'dare' ? 'Did it' : 'Told it'}</button>
        </div>
        <p className="gr-hint text-center">Everyone plays it safe and only with people who say yes.</p>
      </section>
    </Shell>
  )
}
