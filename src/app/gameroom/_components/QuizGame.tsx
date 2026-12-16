'use client'

// Trivia Takeover, Who Am I?, Before or After, One Doesn't Belong, Finish the
// Phrase and Cap or Facts: timed questions, solo or Pass & Play, in Classic,
// Sudden Death or Blitz. Runs on the phone; only seen questions and personal
// bests are kept (in localStorage).

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Flame, Heart, RotateCcw, Settings2, SkipForward, Timer, Trophy, User, Users, X, Zap } from 'lucide-react'
import { eraLabel, TRIVIA, TRIVIA_CATEGORIES } from '@/lib/gameroom/content/trivia'
import {
  answer, applyLifeline, canUse, capFactsItems, clueSpeed, createQuiz, endRun, EXTRA_SECONDS, next, standings, triviaItems, turnOf,
  type DiffPick, type Lifeline, type QuizItem, type QuizMode, type QuizState,
} from '@/lib/gameroom/quiz'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { countPlay, DEFAULT_TIMERS, markSeen, readBest, readSeen, saveBest, useNickname, useSound } from './guest'
import { OnlineLink } from './Common'

type Seats = 'solo' | 'pass'
type Phase = 'setup' | 'handoff' | 'countdown' | 'question' | 'done'

const COUNTS = [10, 15, 20]
const BLITZ_SECONDS = 60
const CLUE_SECONDS = 30
const PAIR_SECONDS = 12
const CAT_LABEL: Record<string, string> = Object.fromEntries(TRIVIA_CATEGORIES.map(c => [c.id, c.label]))
/** Games that play one fixed trivia category. */
const FIXED: Record<string, string> = { 'who-am-i': 'whoami', 'before-or-after': 'beforeafter', 'one-doesnt-belong': 'odd', 'finish-the-phrase': 'phrase' }
const MODES: { id: QuizMode; label: string; hint: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'A set number of questions. Highest score wins.' },
  { id: 'sudden', label: 'Sudden death', hint: 'One miss and you are out. Last one standing wins.' },
  { id: 'blitz', label: 'Blitz', hint: `${BLITZ_SECONDS} seconds each. Answer as many as you can.` },
]
const DIFFS: { id: DiffPick; label: string }[] = [
  { id: 'mixed', label: 'Mixed' }, { id: 'e', label: 'Easy' }, { id: 'm', label: 'Medium' }, { id: 'h', label: 'Hard' },
]
const DIFF_NAME = { e: 'Easy', m: 'Medium', h: 'Hard' }
const LIFELINE_UI: Record<Lifeline, { label: string; icon: typeof Zap }> = {
  fifty: { label: '50/50', icon: Zap },
  skip: { label: 'Skip', icon: SkipForward },
  time: { label: `+${EXTRA_SECONDS}s`, icon: Timer },
}

function secondsFor(item: QuizItem, capFacts: boolean): number {
  if (capFacts) return DEFAULT_TIMERS.capFacts
  if (item.kind === 'clues') return CLUE_SECONDS
  if (item.kind === 'pair') return PAIR_SECONDS
  return DEFAULT_TIMERS.trivia
}

export function QuizGame({ game }: { game: GameInfo }) {
  const capFacts = game.id === 'cap-or-facts'
  const fixed = FIXED[game.id]
  const hub = !capFacts && !fixed
  const [nick] = useNickname()
  const { play: sfx } = useSound()

  const [phase, setPhase] = useState<Phase>('setup')
  const [seats, setSeats] = useState<Seats>('solo')
  const [mode, setMode] = useState<QuizMode>('classic')
  const [cats, setCats] = useState<string[]>(TRIVIA_CATEGORIES.map(c => c.id))
  const [diff, setDiff] = useState<DiffPick>('mixed')
  const [count, setCount] = useState(10)
  const [names, setNames] = useState<string[]>(['', ''])
  const [error, setError] = useState('')
  const [quiz, setQuiz] = useState<QuizState | null>(null)
  const [count321, setCount321] = useState(3)
  const [deadline, setDeadline] = useState(0)
  const [startedAt, setStartedAt] = useState(0)
  const [runDeadline, setRunDeadline] = useState(0)
  const [now, setNow] = useState(0)
  const [manualClues, setManualClues] = useState(1)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [lastOut, setLastOut] = useState('')
  const finished = useRef(false)

  const bestKey = `${game.id}:${mode}`
  useEffect(() => { setBest(readBest(bestKey)) }, [bestKey, phase])
  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const item = quiz && !quiz.done ? quiz.items[quiz.index] : null
  const totalMs = item ? secondsFor(item, capFacts) * 1000 : 0

  // ─── flow ───
  const ask = useCallback((q: QuizState) => {
    const t = Date.now()
    const it = q.items[q.index]
    setNow(t)
    setStartedAt(t)
    setDeadline(t + secondsFor(it, capFacts) * 1000)
    setManualClues(1)
    setPhase('question')
  }, [capFacts])

  const startRun = useCallback(() => { setCount321(3); setPhase('countdown') }, [])

  const finish = useCallback((q: QuizState) => {
    setPhase('done')
    if (finished.current) return
    finished.current = true
    countPlay(game.id, 'finishes')
    sfx('win')
    markSeen(q.items.slice(0, q.index + 1).map(i => i.id))
    setNewBest(q.players.length === 1 ? saveBest(bestKey, q.scores[0]) : false)
  }, [game.id, sfx, bestKey])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    let players = [nick || 'You']
    if (seats === 'pass') {
      const check = cleanPlayers(names)
      if (!check.ok) return setError(check.error)
      players = check.players
    }
    const pick = fixed ? [fixed] : cats
    if (hub && pick.length === 0) return setError('Pick at least one category')
    const seen = readSeen()
    const want = mode === 'classic' ? count + 8 : 999
    const pool = capFacts ? capFactsItems(want, Math.random, { seen }) : triviaItems(pick, want, Math.random, { diff, seen })
    if (!pool.length) return setError('No questions match. Try more categories or Mixed.')
    const head = mode === 'classic' ? pool.slice(0, count) : pool.slice(0, 1)
    const q = createQuiz(head, players, { mode, reserve: pool.slice(head.length) })
    setQuiz(q)
    finished.current = false
    setNewBest(false)
    setLastOut('')
    setError('')
    countPlay(game.id, 'plays')
    if (seats === 'pass') setPhase('handoff')
    else startRun()
  }

  const ready = () => {
    if (!quiz) return
    if (quiz.mode === 'blitz') startRun()
    else ask(quiz)
  }

  // 3, 2, 1, go.
  useEffect(() => {
    if (phase !== 'countdown' || !quiz) return
    if (count321 === 0) {
      sfx('go')
      if (quiz.mode === 'blitz') setRunDeadline(Date.now() + BLITZ_SECONDS * 1000)
      ask(quiz)
      return
    }
    sfx('tick')
    const t = setTimeout(() => setCount321(c => c - 1), 700)
    return () => clearTimeout(t)
  }, [phase, count321, quiz, ask, sfx])

  // Per question clock (Classic, Sudden death): out of time counts as a miss.
  useEffect(() => {
    if (phase !== 'question' || !quiz || quiz.answered || quiz.mode === 'blitz') return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= deadline) {
        clearInterval(t)
        setQuiz(q => (q ? answer(q, null, 0, 1) : q))
        sfx('wrong')
      }
    }, 100)
    return () => clearInterval(t)
  }, [phase, quiz, deadline, sfx])

  // Blitz run clock: when it runs out, hand over or finish.
  useEffect(() => {
    if (phase !== 'question' || !quiz || quiz.mode !== 'blitz') return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= runDeadline) {
        clearInterval(t)
        const after = endRun(quiz)
        setQuiz(after)
        sfx('lose')
        if (after.done) finish(after)
        else setPhase('handoff')
      }
    }, 100)
    return () => clearInterval(t)
  }, [phase, quiz, runDeadline, sfx, finish])

  // Blitz moves on by itself after a quick flash of the answer.
  useEffect(() => {
    if (phase !== 'question' || !quiz?.answered || quiz.mode !== 'blitz') return
    const t = setTimeout(() => {
      const n = next(quiz)
      setQuiz(n)
      if (n.done) finish(n)
      else ask(n)
    }, 650)
    return () => clearTimeout(t)
  }, [phase, quiz, ask, finish])

  // Who Am I: one more clue every few seconds, or sooner on request.
  const autoClues = item?.clues ? Math.min(item.clues.length, 1 + Math.floor(Math.max(0, now - startedAt) / (CLUE_SECONDS * 1000 / item.clues.length))) : 0
  const cluesShown = item?.clues ? (quiz?.mode === 'blitz' || quiz?.answered ? item.clues.length : Math.max(autoClues, manualClues)) : 0

  const pick = (choice: number) => {
    if (!quiz || quiz.answered || !item) return
    let left = Math.max(0, deadline - Date.now())
    let total = Math.max(1, deadline - startedAt)
    if (quiz.mode === 'blitz') { left = 0; total = 1 }
    else if (item.clues) [left, total] = clueSpeed(cluesShown, item.clues.length)
    const n = answer(quiz, choice, left, total)
    setQuiz(n)
    sfx(n.answered?.correct ? 'right' : 'wrong')
  }

  const lifeline = (kind: Lifeline) => {
    if (!quiz || !canUse(quiz, kind)) return
    const n = applyLifeline(quiz, kind, Math.random)
    setQuiz(n)
    sfx('tap')
    if (kind === 'time') setDeadline(d => d + EXTRA_SECONDS * 1000)
    if (kind === 'skip') ask(n)
  }

  const advance = () => {
    if (!quiz) return
    const wasOut = quiz.mode === 'sudden' && quiz.answered && !quiz.answered.correct && quiz.players.length > 1 ? quiz.players[quiz.turn] : ''
    const n = next(quiz)
    setQuiz(n)
    setLastOut(wasOut)
    if (n.done) finish(n)
    else if (seats === 'pass') setPhase('handoff')
    else ask(n)
  }

  const poolSize = useMemo(() => {
    const pick = fixed ? [fixed] : cats
    return capFacts ? 0 : TRIVIA.filter(q => pick.includes(q.cat)).length
  }, [fixed, cats, capFacts])

  // ─── setup ───
  if (phase === 'setup' || !quiz) {
    const modeHint = MODES.find(m => m.id === mode)!.hint
    return (
      <Shell back="/gameroom/trivia">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <div>
            <p className="gr-eyebrow">{game.players} players</p>
            <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
            <p className="gr-muted mt-3">{game.about}</p>
            <OnlineLink game={game} />
            {best > 0 && <p className="gr-hint mt-2 flex items-center gap-1.5"><Trophy size={14} />Your best {MODES.find(m => m.id === mode)!.label.toLowerCase()} score: <b className="gr-lime gr-num">{best}</b></p>}
          </div>

          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={seats === 'solo'} onClick={() => setSeats('solo')}><User size={16} className="inline mr-1.5 -mt-0.5" />Just me</button>
              <button type="button" aria-pressed={seats === 'pass'} onClick={() => setSeats('pass')}><Users size={16} className="inline mr-1.5 -mt-0.5" />Pass & Play</button>
            </div>
          </div>

          {seats === 'pass' && (
            <div className="gr-field">
              <span className="gr-label">Players</span>
              <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={8} />
              <p className="gr-hint">{mode === 'blitz' ? 'Everyone gets their own run.' : 'Everyone takes turns, one question each.'}</p>
            </div>
          )}

          <div className="gr-field">
            <span className="gr-label">Mode</span>
            <div className="gr-seg">
              {MODES.map(m => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>)}
            </div>
            <p className="gr-hint">{modeHint}</p>
          </div>

          {hub && (
            <fieldset className="gr-field">
              <legend className="gr-label mb-2 flex w-full items-center justify-between">
                <span>Categories</span>
                <button type="button" className="text-sm font-bold gr-lime" onClick={() => setCats(cats.length === TRIVIA_CATEGORIES.length ? [] : TRIVIA_CATEGORIES.map(c => c.id))}>
                  {cats.length === TRIVIA_CATEGORIES.length ? 'Clear all' : 'Pick all'}
                </button>
              </legend>
              <div className="flex flex-wrap gap-2">
                {TRIVIA_CATEGORIES.map(c => {
                  const on = cats.includes(c.id)
                  return (
                    <button key={c.id} type="button" aria-pressed={on} title={c.blurb} className={`gr-btn gr-btn-sm ${on ? 'gr-btn-go' : 'gr-btn-soft'}`}
                      onClick={() => { setCats(on ? cats.filter(x => x !== c.id) : [...cats, c.id]); setError('') }}>
                      {on && <Check size={15} />}{c.label}
                    </button>
                  )
                })}
              </div>
              <p className="gr-hint mt-2">{poolSize} questions in the mix.</p>
            </fieldset>
          )}

          {!capFacts && (
            <div className="gr-field">
              <span className="gr-label">Difficulty</span>
              <div className="gr-seg">
                {DIFFS.map(d => <button key={d.id} type="button" aria-pressed={diff === d.id} onClick={() => setDiff(d.id)}>{d.label}</button>)}
              </div>
              <p className="gr-hint">Harder questions are worth more. If a level runs short, the rest of the mix fills in.</p>
            </div>
          )}

          {mode === 'classic' && (
            <div className="gr-field">
              <span className="gr-label">How many questions?</span>
              <div className="gr-seg">
                {COUNTS.map(n => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
              </div>
            </div>
          )}

          {mode !== 'blitz' && <p className="gr-hint flex items-start gap-1.5"><Zap size={14} className="mt-0.5 flex-none" />Each player gets one 50/50, one Skip and one +{EXTRA_SECONDS}s.</p>}

          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  const p = turnOf(quiz)
  const player = quiz.players[p]
  const multi = quiz.players.length > 1
  const progress = quiz.mode === 'classic' ? `${quiz.index + 1} of ${quiz.items.length}` : `Question ${quiz.index + 1}`

  // ─── hand the phone over ───
  if (phase === 'handoff') {
    return (
      <Shell back="/gameroom/trivia" focus>
        <section className="gr-narrow pt-16 grid gap-6 justify-items-center text-center">
          {lastOut && <p className="gr-chip" style={{ color: '#ff5a6c', borderColor: 'rgba(255,48,73,.5)' }}>{lastOut} is out</p>}
          <p className="gr-eyebrow">{quiz.mode === 'blitz' ? `Run ${p + 1} of ${quiz.players.length}` : progress}</p>
          <p className="gr-muted">Pass the phone to</p>
          <h1 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(40px, 12vw, 64px)' }}>{player}</h1>
          {quiz.mode === 'blitz' && <p className="gr-muted">{BLITZ_SECONDS} seconds on the clock. Go fast.</p>}
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ maxWidth: 360 }} onClick={ready} autoFocus>I&apos;m ready</button>
          <Scores quiz={quiz} />
        </section>
      </Shell>
    )
  }

  // ─── 3, 2, 1 ───
  if (phase === 'countdown') {
    return (
      <Shell back="/gameroom/trivia" focus>
        <section className="gr-narrow pt-24 grid gap-4 justify-items-center text-center" aria-live="assertive">
          <p className="gr-eyebrow">{multi ? player : 'Get ready'}</p>
          <p key={count321} className="gr-marquee gr-lime gr-pop" style={{ fontSize: 'clamp(96px, 30vw, 160px)', lineHeight: 1 }}>{count321 || 'Go'}</p>
        </section>
      </Shell>
    )
  }

  // ─── finished ───
  if (phase === 'done' || !item) {
    const table = standings(quiz)
    const solo = !multi
    const asked = quiz.asked[0]
    const title = solo
      ? `${table[0].score} points`
      : table.filter(r => r.place === 1).length > 1 ? 'It\'s a tie!' : quiz.mode === 'sudden' ? `${table[0].name} survives!` : `${table[0].name} wins!`
    return (
      <Shell back="/gameroom/trivia" focus>
        <section className="gr-narrow pt-8 grid gap-5">
          <div className="text-center grid gap-2 justify-items-center">
            <Trophy size={40} className="gr-lime" />
            {newBest && <span className="gr-chip gr-chip-soon gr-pop">New personal best</span>}
            <h1 className="gr-marquee" style={{ fontSize: 36 }} aria-live="polite">{title}</h1>
            {solo ? (
              <p className="gr-muted">{table[0].correct} of {asked} right · best streak {table[0].best}{!newBest && best > 0 ? ` · your best ${best}` : ''}</p>
            ) : <p className="gr-muted">Final scores</p>}
          </div>
          {!solo && (
            <ol className="gr-card grid">
              {table.map((r, i) => (
                <li key={r.name + i} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                  <span className="gr-num font-black w-6" style={{ color: r.place === 1 ? 'var(--gr-lime)' : 'var(--gr-muted)' }}>{r.place}</span>
                  <span className="flex-1 font-bold truncate">{r.name}</span>
                  <span className="gr-muted text-sm">{r.correct} right{r.best > 1 ? ` · ${r.best} streak` : ''}</span>
                  <span className="gr-num font-black">{r.score}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Play again</button>
          </div>
          <div className="gr-card gr-card-pad grid gap-3">
            <p className="font-bold">Having a good time?</p>
            <p className="gr-muted text-sm">A quick review helps DJ Maskoff keep the GameRoom growing.</p>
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
  const blitz = quiz.mode === 'blitz'
  const clockTotal = blitz ? BLITZ_SECONDS * 1000 : Math.max(1, deadline - startedAt)
  const left = quiz.answered && !blitz ? 0 : Math.max(0, (blitz ? runDeadline : deadline) - now)
  const res = quiz.answered
  const streak = quiz.streaks[p]
  const pairLook = item.kind === 'pair'
  const label = capFacts ? 'Cap or Facts' : CAT_LABEL[item.cat] || 'Trivia'
  const era = eraLabel(item.era)

  return (
    <Shell back="/gameroom/trivia" focus>
      <section className="gr-narrow pt-5 grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="gr-eyebrow truncate">{label}</span>
          <span className="flex items-center gap-2 flex-none">
            {era && <span className="gr-chip" style={{ fontSize: 11, padding: '2px 8px', minHeight: 0 }}>{era}</span>}
            {item.diff && <span className="gr-chip" style={{ fontSize: 11, padding: '2px 8px', minHeight: 0 }} data-diff={item.diff}>{DIFF_NAME[item.diff]}</span>}
            <span className="gr-muted text-sm font-bold gr-num">{progress}</span>
          </span>
        </div>

        <div className="grid gap-2">
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--gr-surface-2)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={Math.round(clockTotal / 1000)} aria-valuenow={Math.ceil(left / 1000)}>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (left / clockTotal) * 100)}%`, background: left < clockTotal * 0.25 ? 'var(--gr-pink)' : 'var(--gr-lime)', transition: 'width 0.1s linear' }} />
          </div>
          <div className="flex items-center justify-between text-sm gap-2">
            <span className="font-bold truncate">{multi ? `${player} · ${quiz.scores[p]}` : `${quiz.scores[0]} points`}</span>
            <span className="flex items-center gap-3">
              {quiz.mode === 'sudden' && <span className="flex items-center gap-1 font-bold" style={{ color: '#ff5a6c' }}><Heart size={14} fill="currentColor" />Sudden death</span>}
              {streak >= 2 && <span className="flex items-center gap-1 font-black gr-lime gr-pop" key={streak}><Flame size={15} fill="currentColor" />{streak}</span>}
              <span className="gr-num gr-muted font-bold">{res && !blitz ? '' : `${Math.ceil(left / 1000)}s`}</span>
            </span>
          </div>
        </div>

        {item.clues ? (
          <div className="grid gap-2">
            <h1 className="font-extrabold" style={{ fontSize: 'clamp(22px, 6vw, 30px)' }}>{item.prompt}</h1>
            <ol className="grid gap-2">
              {item.clues.slice(0, cluesShown).map((c, i) => (
                <li key={i} className="gr-card gr-card-pad gr-pop flex gap-3" style={{ padding: '10px 14px' }}>
                  <span className="gr-num font-black gr-lime">{i + 1}</span><span>{c}</span>
                </li>
              ))}
            </ol>
            {!res && !blitz && cluesShown < item.clues.length && (
              <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-start" onClick={() => { setManualClues(cluesShown + 1); sfx('tap') }}>
                Another clue ({item.clues.length - cluesShown} left)
              </button>
            )}
          </div>
        ) : (
          <h1 className="font-extrabold" style={{ fontSize: 'clamp(22px, 6vw, 30px)', lineHeight: 1.25 }}>{item.prompt}</h1>
        )}

        <div className={pairLook ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
          {item.choices.map((c, i) => {
            if (quiz.hidden.includes(i) && !res) return null
            const isAnswer = i === item.answer
            const picked = res?.choice === i
            const state = !res ? 'idle' : isAnswer ? 'right' : picked ? 'wrong' : 'dim'
            const bg = state === 'right' ? 'var(--gr-good)' : state === 'wrong' ? 'var(--gr-red)'
              : pairLook ? (i === 0 ? 'linear-gradient(180deg, #4a1119, #2a0a0f)' : 'linear-gradient(180deg, #123a22, #0a2414)') : 'linear-gradient(180deg, #221815, #130d0b)'
            return (
              <button
                key={i}
                type="button"
                disabled={!!res}
                onClick={() => pick(i)}
                className="gr-btn text-left justify-start"
                style={{
                  borderRadius: 16, minHeight: pairLook ? 110 : 56, fontSize: pairLook ? 26 : 17,
                  justifyContent: pairLook ? 'center' : 'flex-start',
                  fontFamily: pairLook ? 'var(--gr-font-display)' : undefined,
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

        {!res && !blitz && (
          <div className="grid grid-cols-3 gap-2" aria-label="Lifelines">
            {(['fifty', 'skip', 'time'] as Lifeline[]).map(k => {
              const { label: l, icon: Icon } = LIFELINE_UI[k]
              const has = quiz.lifelines[p][k]
              const ok = canUse(quiz, k)
              return (
                <button key={k} type="button" className="gr-btn gr-btn-sm gr-btn-line" disabled={!ok} onClick={() => lifeline(k)}
                  aria-label={has ? `Use ${l}` : `${l} used`} style={{ opacity: has ? (ok ? 1 : 0.5) : 0.3, textDecoration: has ? undefined : 'line-through' }}>
                  <Icon size={15} />{l}
                </button>
              )
            })}
          </div>
        )}

        {res && !blitz && (
          <div className="grid gap-3" aria-live="polite">
            <p className="font-extrabold" style={{ fontSize: 22, color: res.correct ? 'var(--gr-good)' : '#ff5a6c' }}>
              {res.correct ? `Correct! +${res.points}` : res.choice === null ? 'Time\'s up' : 'Not quite'}
            </p>
            {item.why && <p className="gr-muted">{item.why}</p>}
            {!res.correct && !item.why && <p className="gr-muted">The answer was {item.choices[item.answer]}.</p>}
            {quiz.mode === 'sudden' && !res.correct && <p className="font-bold">{multi ? `${player} is out.` : 'That ends your run.'}</p>}
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={advance} autoFocus>
              {nextLabel(quiz)}
            </button>
          </div>
        )}
        {res && blitz && (
          <p className="font-extrabold text-center gr-pop" style={{ fontSize: 22, color: res.correct ? 'var(--gr-good)' : '#ff5a6c' }} aria-live="polite">
            {res.correct ? `+${res.points}` : 'Miss'}
          </p>
        )}
      </section>
    </Shell>
  )
}

function nextLabel(q: QuizState): string {
  if (q.mode === 'classic') return q.index + 1 >= q.items.length ? 'See results' : 'Next'
  if (q.mode === 'sudden' && q.answered && !q.answered.correct) {
    const left = q.alive.filter(Boolean).length - 1
    if (q.players.length === 1 || left <= 1) return 'See results'
  }
  return 'Next'
}

function Scores({ quiz }: { quiz: QuizState }) {
  if (quiz.players.length < 2) return null
  return (
    <div className="flex flex-wrap justify-center gap-2 mt-2">
      {quiz.players.map((p, i) => (
        <span key={p + i} className="gr-chip" style={{ fontSize: 13, opacity: quiz.alive[i] ? 1 : 0.45, textDecoration: quiz.alive[i] ? undefined : 'line-through' }}>
          {p} <b className="gr-num" style={{ color: 'var(--gr-text)' }}>{quiz.scores[i]}</b>
        </span>
      ))}
    </div>
  )
}
