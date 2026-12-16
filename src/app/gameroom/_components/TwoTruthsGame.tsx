'use client'

// Two Truths and a Lie: the teller types three statements in private and marks
// the lie. The phone shuffles them for the table, everyone points at the lie
// on three, then the reveal. Catch the lie for a point; tellers score for
// everyone they fooled. What gets typed never leaves the phone.

import { useState } from 'react'
import { Eye, RefreshCw, RotateCcw, Settings2 } from 'lucide-react'
import { TRUTH_IDEAS, VIBES } from '@/lib/gameroom/content/social'
import { arrange, dealFrom, leaders, rankBy, scoreTelling } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Handoff, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const ROUNDS = [1, 2]
const MAX = 120

export function TwoTruthsGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(3)
  const [rounds, setRounds] = useState(1)

  const [phase, setPhase] = useState<'setup' | 'cover' | 'write' | 'show' | 'reveal' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [turn, setTurn] = useState(0)
  const [lines, setLines] = useState(['', '', ''])
  const [lie, setLie] = useState(-1)
  const [order, setOrder] = useState<number[]>([0, 1, 2])
  const [caught, setCaught] = useState<boolean[]>([])
  const [scores, setScores] = useState<{ caught: number[]; fooled: number[] }>({ caught: [], fooled: [] })
  const [ideas, setIdeas] = useState<string[]>([])
  const [error, setError] = useState('')

  const freshIdeas = () => setIdeas(dealFrom(TRUTH_IDEAS, decks.chosen, Math.random).slice(0, 3).map(c => c.text))

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    setPlayers(check.players)
    setScores({ caught: check.players.map(() => 0), fooled: check.players.map(() => 0) })
    setTurn(0)
    startTelling()
    countPlay(game.id, 'plays')
  }

  const startTelling = () => {
    setLines(['', '', ''])
    setLie(-1)
    setError('')
    freshIdeas()
    setPhase('cover')
  }

  const teller = players.length ? turn % players.length : 0

  const lockIn = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = lines.map(l => l.replace(/\s+/g, ' ').trim())
    if (clean.some(l => l.length < 3)) return setError('Write all three')
    if (lie < 0) return setError('Mark which one is the lie')
    setLines(clean)
    setOrder(arrange(clean, lie, Math.random).order)
    setCaught(players.map(() => false))
    setPhase('show')
    sfx('go')
  }

  const next = () => {
    setScores(s => scoreTelling(s, teller, caught))
    sfx('right')
    if (turn + 1 >= rounds * players.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setTurn(turn + 1)
    startTelling()
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe for ideas" />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={2} max={10} />
            <p className="gr-hint">Catch a lie for a point. Fool someone and the point is yours.</p>
          </div>
          <Seg label="Turns each" value={rounds} options={ROUNDS} onChange={setRounds} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const total = players.map((_, i) => scores.caught[i] + scores.fooled[i])
    const liar = leaders(scores.fooled)
    const detector = leaders(scores.caught)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>Truth be told</h1>
          <div className="grid gap-3 w-full">
            {scores.fooled[liar[0]] > 0 && <Award label="Smoothest liar" names={liar.map(i => players[i]).join(', ')} note={`Fooled ${scores.fooled[liar[0]]} ${scores.fooled[liar[0]] === 1 ? 'time' : 'times'}`} color="var(--gr-red)" />}
            {scores.caught[detector[0]] > 0 && <Award label="Lie detector" names={detector.map(i => players[i]).join(', ')} note={`Caught ${scores.caught[detector[0]]} ${scores.caught[detector[0]] === 1 ? 'lie' : 'lies'}`} color="var(--gr-good)" />}
          </div>
          <Ranking rows={rankBy(players, total)} unit={n => `${n} pts`} />
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  if (phase === 'cover') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[teller]} note="Write two truths and one lie. Nobody else looks." onReady={() => setPhase('write')} /></Shell>
  }

  if (phase === 'write') {
    return (
      <Shell back="/gameroom/games" focus>
        <form className="gr-narrow pt-6 grid gap-4" onSubmit={lockIn}>
          <div className="flex justify-between"><span className="gr-eyebrow">{players[teller]}</span><span className="gr-muted text-sm font-bold">Keep it to yourself</span></div>
          <div className="gr-card gr-card-pad grid gap-2">
            <div className="flex items-center justify-between"><p className="gr-label">Stuck? Try one about</p><button type="button" className="gr-iconbtn" style={{ width: 40, height: 40 }} aria-label="New ideas" onClick={freshIdeas}><RefreshCw size={16} /></button></div>
            <p className="font-bold gr-lime">{ideas.join(' · ')}</p>
          </div>
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2">
              <textarea className="gr-input" rows={2} maxLength={MAX} value={l} placeholder={`Statement ${i + 1}`} aria-label={`Statement ${i + 1}`}
                onChange={e => { const next = lines.slice(); next[i] = e.target.value; setLines(next); setError('') }} style={{ resize: 'none' }} />
              <button type="button" className="gr-pick justify-self-start" aria-pressed={lie === i} onClick={() => { setLie(i); setError('') }}>{lie === i ? 'This one is the lie' : 'Mark as the lie'}</button>
            </div>
          ))}
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Lock it in</button>
        </form>
      </Shell>
    )
  }

  const revealed = phase === 'reveal'
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-4">
        <div className="text-center">
          <p className="gr-eyebrow">{players[teller]} says</p>
          <p className="gr-muted mt-1">{revealed ? 'There it is.' : 'Everyone point at the lie on three.'}</p>
        </div>
        {order.map((src, k) => {
          const isLie = src === lie
          return (
            <div key={k} className="gr-tt-line gr-pop" data-state={revealed ? (isLie ? 'lie' : 'truth') : undefined}>
              <span className="gr-marquee gr-num">{k + 1}</span>
              <p className="font-extrabold">{lines[src]}</p>
              {revealed && <small>{isLie ? 'Lie' : 'Truth'}</small>}
            </div>
          )
        })}
        {!revealed ? (
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => { setPhase('reveal'); sfx('right') }}><Eye size={18} />Reveal the lie</button>
        ) : (
          <>
            <p className="gr-label text-center">Who caught it?</p>
            <div className="gr-picks">
              {players.map((p, i) => i !== teller && (
                <button key={i} type="button" className="gr-pick" aria-pressed={caught[i]} onClick={() => { setCaught(c => c.map((x, j) => (j === i ? !x : x))); sfx('tap') }}><span className="truncate">{p}</span></button>
              ))}
            </div>
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={next}>{turn + 1 >= rounds * players.length ? 'See the results' : 'Next teller'}</button>
          </>
        )}
      </section>
    </Shell>
  )
}
