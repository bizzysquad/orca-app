'use client'

// Two games on one screen, both built on the About Me cards:
// - How Well Do You Know Me: one player answers about themself in secret, then
//   everybody else guesses their answers. Everyone can take a turn as the star.
// - Couples Compatibility: two players each answer for themself AND guess the
//   other. The result is how much you match and how well you read each other.

import { useRef, useState } from 'react'
import { Heart, RotateCcw, Settings2, Sparkles } from 'lucide-react'
import { ABOUT, VIBES, type AboutCard } from '@/lib/gameroom/content/social'
import { compatVerdict, dealFrom, guessScore, leaders, percent, rankBy } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Handoff, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

interface Step { card: AboutCard; prompt: string }

/** One player working through a list of picks in private. */
function Sheet({ who, steps, onDone }: { who: string; steps: Step[]; onDone: (answers: number[]) => void }) {
  const { play: sfx } = useSound()
  const [answers, setAnswers] = useState<number[]>([])
  // A fast double tap on the last pick must not hand the sheet in twice.
  const sent = useRef(false)
  const i = answers.length
  const step = steps[Math.min(i, steps.length - 1)]
  const pick = (o: number) => {
    if (sent.current || answers.length >= steps.length) return
    const next = [...answers, o]
    setAnswers(next)
    sfx('tap')
    if (next.length >= steps.length) { sent.current = true; onDone(next) }
  }
  return (
    <section className="gr-narrow pt-6 grid gap-4">
      <div className="flex justify-between"><span className="gr-eyebrow">{who}</span><span className="gr-muted text-sm font-bold gr-num">{Math.min(i + 1, steps.length)} of {steps.length}</span></div>
      <p className="font-black gr-lime" style={{ fontSize: 18 }}>{step.prompt}</p>
      <div key={i} className="gr-card gr-pop grid gap-4 p-6" style={{ borderColor: 'var(--gr-line-hi)' }}>
        <p className="font-extrabold" style={{ fontSize: 'clamp(23px, 6.6vw, 30px)', lineHeight: 1.2 }} aria-live="polite">{step.card.topic}</p>
        <div className="grid gap-2">
          {step.card.options.map((o, k) => (
            <button key={k} type="button" className="gr-btn gr-btn-soft justify-start text-left" style={{ minHeight: 56, borderRadius: 14 }} onClick={() => pick(k)}>{o}</button>
          ))}
        </div>
      </div>
      {i > 0 && <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-center" onClick={() => setAnswers(answers.slice(0, -1))}>Back one</button>}
    </section>
  )
}

const KNOW_COUNTS = [5, 8, 10]
const COMPAT_COUNTS = [8, 12, 16]

export function KnowMeGame({ game }: { game: GameInfo }) {
  const couples = game.id === 'couples-compatibility'
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, couples ? ['date', 'deep', 'funny'] : ['friendly', 'funny'])
  const [names, setNames] = useNames(2)
  const [count, setCount] = useState(couples ? 12 : 8)
  const [everyone, setEveryone] = useState(true)

  const [phase, setPhase] = useState<'setup' | 'cover' | 'sheet' | 'reveal' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [pool, setPool] = useState<AboutCard[]>([])
  /** Know Me: whose turn in the spotlight (index into stars). */
  const [starTurn, setStarTurn] = useState(0)
  const [stars, setStars] = useState<number[]>([])
  /** Who is filling in a sheet right now. */
  const [filler, setFiller] = useState(0)
  /** sheets[player] = their answers for the current round. */
  const [sheets, setSheets] = useState<number[][]>([])
  const [correct, setCorrect] = useState<number[]>([])
  /** How often each star was read right, as [hits, tries]. */
  const [read, setRead] = useState<[number, number][]>([])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(couples ? names.slice(0, 2) : names)
    if (!check.ok) return decks.setError(check.error)
    if (check.players.length < 2) return decks.setError('This one needs at least 2 players')
    setPlayers(check.players)
    setPool(dealFrom(ABOUT, decks.chosen, Math.random))
    setStars(couples || !everyone ? [0] : check.players.map((_, i) => i))
    setStarTurn(0)
    setFiller(0)
    setSheets(check.players.map(() => []))
    setCorrect(check.players.map(() => 0))
    setRead(check.players.map(() => [0, 0]))
    setPhase('cover')
    countPlay(game.id, 'plays')
  }

  const star = stars[starTurn] ?? 0
  const round = pool.length ? Array.from({ length: Math.min(count, pool.length) }, (_, k) => pool[(starTurn * count + k) % pool.length]) : []
  const guessers = players.map((_, i) => i).filter(i => i !== star)
  /** The order sheets get filled this round. */
  const order = couples ? [0, 1] : [star, ...guessers]
  const other = (i: number) => players[1 - i]

  const stepsFor = (p: number): Step[] => {
    if (couples) return round.flatMap(card => [
      { card, prompt: 'Your answer' },
      { card, prompt: `Now guess ${other(p)}'s answer` },
    ])
    return round.map(card => ({ card, prompt: p === star ? 'Answer for yourself' : `How did ${players[star]} answer?` }))
  }

  const sheetDone = (answers: number[]) => {
    const nextSheets = sheets.map((s, i) => (i === order[filler] ? answers : s))
    setSheets(nextSheets)
    if (filler + 1 < order.length) { setFiller(filler + 1); setPhase('cover'); return }
    // Everyone is in. Score the round.
    if (!couples) {
      const truth = nextSheets[star]
      const got = players.map((_, i) => (i === star ? 0 : guessScore(truth, nextSheets[i])))
      const hits = got.reduce((a, b) => a + b, 0)
      setCorrect(c => c.map((n, i) => n + got[i]))
      const tries = guessers.length * truth.length
      setRead(r => r.map((x, i) => (i === star ? [x[0] + hits, x[1] + tries] : x)))
    }
    setPhase('reveal')
    sfx('right')
  }

  const nextStar = () => {
    if (starTurn + 1 < stars.length) {
      setStarTurn(starTurn + 1)
      setFiller(0)
      setSheets(players.map(() => []))
      setPhase('cover')
      return
    }
    setPhase('done')
    countPlay(game.id, 'finishes')
    sfx('win')
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">{couples ? 'The two of you' : 'Who is playing?'}</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={2} max={couples ? 2 : 8} />
            <p className="gr-hint">{couples ? 'Each of you answers for yourself, then guesses the other. No peeking.' : 'The star answers in secret, then everybody guesses.'}</p>
          </div>
          {!couples && (
            <div className="gr-field">
              <span className="gr-label">Who takes the spotlight?</span>
              <div className="gr-seg">
                <button type="button" aria-pressed={everyone} onClick={() => setEveryone(true)}>Everyone</button>
                <button type="button" aria-pressed={!everyone} onClick={() => setEveryone(false)}>{(names[0] || '').trim() || 'Player 1'} only</button>
              </div>
            </div>
          )}
          <Seg label="Questions" value={count} options={couples ? COMPAT_COUNTS : KNOW_COUNTS} onChange={setCount} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'cover') {
    const p = order[filler]
    const note = couples
      ? `Answer for yourself, then guess ${other(p)}. Keep the screen to yourself.`
      : p === star ? 'You are the star. Answer for yourself, in secret.' : `Guess how ${players[star]} answered. No peeking.`
    return <Shell back="/gameroom/games" focus><Handoff name={players[p]} note={note} onReady={() => setPhase('sheet')} /></Shell>
  }

  if (phase === 'sheet') {
    const p = order[filler]
    return <Shell back="/gameroom/games" focus><Sheet key={`${starTurn}-${filler}`} who={players[p]} steps={stepsFor(p)} onDone={sheetDone} /></Shell>
  }

  const again = (
    <div className="grid grid-cols-2 gap-3 w-full">
      <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
      <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Again</button>
    </div>
  )

  if (couples && phase === 'reveal') {
    const own = (p: number) => sheets[p].filter((_, k) => k % 2 === 0)
    const guess = (p: number) => sheets[p].filter((_, k) => k % 2 === 1)
    const a = own(0)
    const b = own(1)
    const same = guessScore(a, b)
    const match = percent(same, round.length)
    const aReadsB = percent(guessScore(b, guess(0)), round.length)
    const bReadsA = percent(guessScore(a, guess(1)), round.length)
    const verdict = compatVerdict(Math.round((match + (aReadsB + bReadsA) / 2) / 2))
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-8 grid gap-5 text-center justify-items-center">
          <div className="gr-ring gr-pop" style={{ ['--pct' as string]: `${match}%` }}>
            <span className="gr-marquee gr-num">{match}%</span><small>match</small>
          </div>
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(32px, 9vw, 44px)' }}>{verdict.title}</h1>
          <p className="gr-muted">{verdict.line}</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <Award label={`${players[0]} reads ${players[1]}`} names={`${aReadsB}%`} />
            <Award label={`${players[1]} reads ${players[0]}`} names={`${bReadsA}%`} />
          </div>
          <div className="gr-card w-full text-left">
            {round.map((card, k) => {
              const hit = a[k] === b[k]
              return (
                <div key={card.id} className="px-5 py-3 grid gap-1" style={{ borderTop: k ? '1px solid var(--gr-line)' : undefined }}>
                  <p className="font-bold flex items-center gap-2">{hit ? <Heart size={15} fill="currentColor" style={{ color: 'var(--gr-red)' }} /> : <Sparkles size={15} className="gr-muted" />}{card.topic}</p>
                  <p className="text-sm gr-muted">{players[0]}: {card.options[a[k]]} · {players[1]}: {card.options[b[k]]}</p>
                </div>
              )
            })}
          </div>
          <p className="gr-muted text-sm">The sparkles are the ones worth talking about.</p>
          {again}
          <EndLinks title="Good date night?" />
        </section>
      </Shell>
    )
  }

  if (phase === 'reveal') {
    const truth = sheets[star]
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-8 grid gap-5">
          <div className="text-center">
            <p className="gr-eyebrow">The real answers</p>
            <h1 className="gr-marquee gr-lime mt-1" style={{ fontSize: 'clamp(34px, 10vw, 50px)' }}>{players[star]}</h1>
          </div>
          <div className="gr-card w-full">
            {round.map((card, k) => {
              const right = guessers.filter(g => sheets[g][k] === truth[k])
              return (
                <div key={card.id} className="px-5 py-3 grid gap-1" style={{ borderTop: k ? '1px solid var(--gr-line)' : undefined }}>
                  <p className="gr-muted text-sm">{card.topic}</p>
                  <p className="font-extrabold">{card.options[truth[k]]}</p>
                  <p className="text-sm" style={{ color: right.length ? 'var(--gr-good)' : 'var(--gr-muted)' }}>{right.length ? `Got it: ${right.map(g => players[g]).join(', ')}` : 'Nobody got it'}</p>
                </div>
              )
            })}
          </div>
          <div className="grid gap-1">
            {rankBy(guessers.map(g => players[g]), guessers.map(g => guessScore(truth, sheets[g]))).map(r => (
              <p key={r.index} className="flex justify-between"><span className="font-bold">{r.name}</span><span className="gr-num font-black">{r.score} of {round.length}</span></p>
            ))}
          </div>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={nextStar} autoFocus>{starTurn + 1 < stars.length ? `Next star: ${players[stars[starTurn + 1]]}` : 'See the results'}</button>
        </section>
      </Shell>
    )
  }

  // done (Know Me)
  const best = leaders(correct)
  const readable = stars.length > 1 ? leaders(read.map(([h, t]) => percent(h, t))).filter(i => stars.includes(i)) : []
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
        <h1 className="gr-marquee" style={{ fontSize: 36 }}>Who knows who</h1>
        <div className="grid gap-3 w-full">
          <Award label="Knows the crew best" names={best.map(i => players[i]).join(', ')} note={`${correct[best[0]]} right guesses`} />
          {readable.length > 0 && <Award label="Open book" names={readable.map(i => players[i]).join(', ')} note={`Read right ${percent(read[readable[0]][0], read[readable[0]][1])}% of the time`} color="var(--gr-good)" />}
        </div>
        <Ranking rows={rankBy(players, correct)} unit={n => `${n} right`} />
        {again}
        <EndLinks />
      </section>
    </Shell>
  )
}
