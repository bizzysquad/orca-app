'use client'

// Culture Check and Cap or Facts: timed questions, solo or Pass & Play.
// Runs on the phone; nothing is saved. Event timers apply when the guest
// joined an event.

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, RotateCcw, Settings2, Timer, Trophy, User, Users, X } from 'lucide-react'
import { TRIVIA_CATEGORIES } from '@/lib/gameroom/content/trivia'
import { answer, capFactsItems, createQuiz, next, standings, triviaItems, turnOf, type QuizState } from '@/lib/gameroom/quiz'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { countPlay, DEFAULT_TIMERS, useGuestEvent, useNickname, useSound } from './guest'

type Mode = 'solo' | 'pass'
const COUNTS = [10, 15, 20]
const CAT_LABEL: Record<string, string> = Object.fromEntries(TRIVIA_CATEGORIES.map(c => [c.id, c.label]))

export function QuizGame({ game }: { game: GameInfo }) {
  const capFacts = game.id === 'cap-or-facts'
  const [nick] = useNickname()
  const [event] = useGuestEvent()
  const { play: sfx } = useSound()
  const seconds = (event?.timers || DEFAULT_TIMERS)[capFacts ? 'capFacts' : 'trivia']
  const totalMs = seconds * 1000

  const [phase, setPhase] = useState<'setup' | 'handoff' | 'question' | 'done'>('setup')
  const [mode, setMode] = useState<Mode>('solo')
  const [cats, setCats] = useState<string[]>(TRIVIA_CATEGORIES.map(c => c.id))
  const [count, setCount] = useState(10)
  const [names, setNames] = useState<string[]>(['', ''])
  const [error, setError] = useState('')
  const [quiz, setQuiz] = useState<QuizState | null>(null)
  const [deadline, setDeadline] = useState(0)
  const [now, setNow] = useState(0)
  const finished = useRef(false)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const ask = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setDeadline(t + totalMs)
    setPhase('question')
  }, [totalMs])

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    let players = [nick || 'You']
    if (mode === 'pass') {
      const check = cleanPlayers(names)
      if (!check.ok) return setError(check.error)
      players = check.players
    }
    if (!capFacts && cats.length === 0) return setError('Pick at least one category')
    const items = capFacts ? capFactsItems(count, Math.random) : triviaItems(cats, count, Math.random)
    setQuiz(createQuiz(items, players))
    finished.current = false
    setError('')
    countPlay(game.id, 'plays')
    if (mode === 'pass') setPhase('handoff')
    else ask()
  }

  // Clock: tick while a question is open; out of time counts as a miss.
  useEffect(() => {
    if (phase !== 'question' || !quiz || quiz.answered) return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= deadline) {
        clearInterval(t)
        setQuiz(q => (q ? answer(q, null, 0, totalMs) : q))
        sfx('wrong')
      }
    }, 100)
    return () => clearInterval(t)
  }, [phase, quiz, deadline, totalMs, sfx])

  const pick = (choice: number) => {
    if (!quiz || quiz.answered) return
    const left = Math.max(0, deadline - Date.now())
    const nextState = answer(quiz, choice, left, totalMs)
    setQuiz(nextState)
    sfx(nextState.answered?.correct ? 'right' : 'wrong')
  }

  const advance = () => {
    if (!quiz) return
    const n = next(quiz)
    setQuiz(n)
    if (n.done) {
      setPhase('done')
      if (!finished.current) { finished.current = true; countPlay(game.id, 'finishes'); sfx('win') }
    } else if (mode === 'pass') setPhase('handoff')
    else ask()
  }

  // ─── setup ───
  if (phase === 'setup' || !quiz) {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <div>
            <p className="gr-eyebrow">{game.players} players</p>
            <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
            <p className="gr-muted mt-3">{game.about}</p>
            <p className="gr-hint mt-2 flex items-center gap-1.5"><Timer size={14} />{seconds} seconds a question{event ? ` at ${event.name}` : ''}</p>
          </div>

          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={mode === 'solo'} onClick={() => setMode('solo')}><User size={16} className="inline mr-1.5 -mt-0.5" />Just me</button>
              <button type="button" aria-pressed={mode === 'pass'} onClick={() => setMode('pass')}><Users size={16} className="inline mr-1.5 -mt-0.5" />Pass & Play</button>
            </div>
          </div>

          {mode === 'pass' && (
            <div className="gr-field">
              <span className="gr-label">Players</span>
              <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={8} />
              <p className="gr-hint">Everyone takes turns, one question each.</p>
            </div>
          )}

          {!capFacts && (
            <fieldset className="gr-field">
              <legend className="gr-label mb-2">Categories</legend>
              <div className="flex flex-wrap gap-2">
                {TRIVIA_CATEGORIES.map(c => {
                  const on = cats.includes(c.id)
                  return (
                    <button key={c.id} type="button" aria-pressed={on} className={`gr-btn gr-btn-sm ${on ? 'gr-btn-go' : 'gr-btn-soft'}`}
                      onClick={() => { setCats(on ? cats.filter(x => x !== c.id) : [...cats, c.id]); setError('') }}>
                      {on && <Check size={15} />}{c.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="gr-field">
            <span className="gr-label">How many questions?</span>
            <div className="gr-seg">
              {COUNTS.map(n => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
            </div>
          </div>

          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  const item = quiz.items[quiz.index]
  const player = quiz.players[turnOf(quiz)]
  const progress = `${quiz.index + 1} of ${quiz.items.length}`

  // ─── hand the phone over ───
  if (phase === 'handoff') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-16 grid gap-6 justify-items-center text-center">
          <p className="gr-eyebrow">Question {progress}</p>
          <p className="gr-muted">Pass the phone to</p>
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 64px)' }}>{player}</h1>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ maxWidth: 360 }} onClick={ask}>I&apos;m ready</button>
          <Scores quiz={quiz} />
        </section>
      </Shell>
    )
  }

  // ─── finished ───
  if (phase === 'done') {
    const table = standings(quiz)
    const solo = quiz.players.length === 1
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-8 grid gap-5">
          <div className="text-center grid gap-2 justify-items-center">
            <Trophy size={40} className="gr-lime" />
            <h1 className="gr-marquee" style={{ fontSize: 36 }} aria-live="polite">
              {solo ? `${table[0].score} points` : table.filter(r => r.place === 1).length > 1 ? 'It\'s a tie!' : `${table[0].name} wins!`}
            </h1>
            <p className="gr-muted">{solo ? `${table[0].correct} of ${quiz.items.length} right` : 'Final scores'}</p>
          </div>
          {!solo && (
            <ol className="gr-card grid">
              {table.map((r, i) => (
                <li key={r.name + i} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                  <span className="gr-num font-black w-6" style={{ color: r.place === 1 ? 'var(--gr-lime)' : 'var(--gr-muted)' }}>{r.place}</span>
                  <span className="flex-1 font-bold truncate">{r.name}</span>
                  <span className="gr-muted text-sm">{r.correct} right</span>
                  <span className="gr-num font-black">{r.score}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin({ preventDefault() {} } as React.FormEvent)}><RotateCcw size={18} />Play again</button>
          </div>
          <div className="gr-card gr-card-pad grid gap-3">
            <p className="font-bold">Having a good time?</p>
            <p className="gr-muted text-sm">A quick review helps DJ Maskoff bring the GameRoom to more events.</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/gameroom/review" className="gr-btn gr-btn-soft gr-btn-sm">Leave a review</Link>
              <a href={BOOKING_URL} className="gr-btn gr-btn-line gr-btn-sm">Book DJ Maskoff</a>
            </div>
          </div>
        </section>
      </Shell>
    )
  }

  // ─── question ───
  const left = quiz.answered ? 0 : Math.max(0, deadline - now)
  const res = quiz.answered
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-5 grid gap-5">
        <div className="flex items-center justify-between gap-3">
          <span className="gr-eyebrow">{capFacts ? 'Cap or Facts' : CAT_LABEL[item.cat]}</span>
          <span className="gr-muted text-sm font-bold gr-num">{progress}</span>
        </div>
        <div className="grid gap-2">
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--gr-surface-2)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={seconds} aria-valuenow={Math.ceil(left / 1000)}>
            <div className="h-full rounded-full" style={{ width: `${(left / totalMs) * 100}%`, background: left < totalMs * 0.25 ? 'var(--gr-pink)' : 'var(--gr-lime)', transition: 'width 0.1s linear' }} />
          </div>
          <div className="flex justify-between text-sm">
            <span className="font-bold">{quiz.players.length > 1 ? player : `${quiz.scores[0]} points`}</span>
            <span className="gr-num gr-muted font-bold">{res ? '' : `${Math.ceil(left / 1000)}s`}</span>
          </div>
        </div>

        <h1 className="font-extrabold" style={{ fontSize: 'clamp(22px, 6vw, 30px)', lineHeight: 1.25 }}>{item.prompt}</h1>

        <div className={capFacts ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
          {item.choices.map((c, i) => {
            const isAnswer = i === item.answer
            const picked = res?.choice === i
            const state = !res ? 'idle' : isAnswer ? 'right' : picked ? 'wrong' : 'dim'
            const bg = state === 'right' ? 'var(--gr-good)' : state === 'wrong' ? 'var(--gr-red)'
              : capFacts ? (i === 0 ? 'linear-gradient(180deg, #4a1119, #2a0a0f)' : 'linear-gradient(180deg, #123a22, #0a2414)') : 'linear-gradient(180deg, #221815, #130d0b)'
            return (
              <button
                key={i}
                type="button"
                disabled={!!res}
                onClick={() => pick(i)}
                className="gr-btn text-left justify-start"
                style={{
                  borderRadius: 16, minHeight: capFacts ? 120 : 60, fontSize: capFacts ? 26 : 17,
                  justifyContent: capFacts ? 'center' : 'flex-start',
                  fontFamily: capFacts ? 'var(--gr-font-display)' : undefined,
                  background: bg,
                  color: state === 'right' || state === 'wrong' ? 'var(--gr-ink)' : 'var(--gr-text)',
                  border: `1px solid ${state === 'idle' ? 'var(--gr-line-hi)' : 'transparent'}`,
                  opacity: state === 'dim' ? 0.45 : 1,
                }}
              >
                {state === 'right' && <Check size={20} />}{state === 'wrong' && <X size={20} />}{c}
              </button>
            )
          })}
        </div>

        {res && (
          <div className="grid gap-3" aria-live="polite">
            <p className="font-extrabold" style={{ fontSize: 22, color: res.correct ? 'var(--gr-good)' : '#ff5a6c' }}>
              {res.correct ? `Correct! +${res.points}` : res.choice === null ? 'Time\'s up' : 'Not quite'}
            </p>
            {item.why && <p className="gr-muted">{item.why}</p>}
            {!res.correct && !item.why && <p className="gr-muted">The answer was {item.choices[item.answer]}.</p>}
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={advance} autoFocus>
              {quiz.index + 1 >= quiz.items.length ? 'See results' : 'Next'}
            </button>
          </div>
        )}
      </section>
    </Shell>
  )
}

function Scores({ quiz }: { quiz: QuizState }) {
  if (quiz.players.length < 2) return null
  return (
    <div className="flex flex-wrap justify-center gap-2 mt-2">
      {quiz.players.map((p, i) => (
        <span key={p + i} className="gr-chip" style={{ fontSize: 13 }}>{p} <b className="gr-num" style={{ color: 'var(--gr-text)' }}>{quiz.scores[i]}</b></span>
      ))}
    </div>
  )
}
