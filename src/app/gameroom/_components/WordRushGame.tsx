'use client'

// Word Rush: a category, 60 seconds, type as many answers as you can. Solo
// or Pass & Play (everyone gets their own category each round).

import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, Settings2, Trophy } from 'lucide-react'
import { RUSH_CATEGORIES, type RushCategory } from '@/lib/gameroom/content/wordrush'
import { boardFor, check, RUSH_SECONDS, type Guess } from '@/lib/gameroom/wordrush'
import { shuffle } from '@/lib/gameroom/quiz'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { EndLinks, GameIntro, Handoff } from './Common'
import { countPlay, useNickname, useSound } from './guest'

const ROUNDS = [1, 2, 3]

interface Turn { player: number; cat: RushCategory; found: string[] }

export function WordRushGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'ready' | 'play' | 'turnEnd' | 'done'>('setup')
  const [mode, setMode] = useState<'solo' | 'pass'>('solo')
  const [names, setNames] = useState<string[]>(['', ''])
  const [rounds, setRounds] = useState(1)
  const [error, setError] = useState('')
  const [players, setPlayers] = useState<string[]>([])
  const [turns, setTurns] = useState<Turn[]>([])
  const [at, setAt] = useState(0)
  const [log, setLog] = useState<Guess[]>([])
  const [text, setText] = useState('')
  const [left, setLeft] = useState(RUSH_SECONDS * 1000)
  const deadline = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const turn = turns[at]
  const board = useMemo(() => (turn ? boardFor(turn.cat) : null), [turn])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    let list: string[]
    if (mode === 'pass') {
      const c = cleanPlayers(names)
      if (!c.ok) return setError(c.error)
      list = c.players
    } else list = [nick || 'You']
    const cats = shuffle(RUSH_CATEGORIES, Math.random)
    const plan: Turn[] = []
    for (let r = 0; r < rounds; r++) list.forEach((_, p) => plan.push({ player: p, cat: cats[plan.length % cats.length], found: [] }))
    setPlayers(list)
    setTurns(plan)
    setAt(0)
    setError('')
    setPhase(list.length > 1 ? 'ready' : 'play')
    if (list.length === 1) startClock()
    countPlay(game.id, 'plays')
  }

  function startClock() {
    deadline.current = Date.now() + RUSH_SECONDS * 1000
    setLeft(RUSH_SECONDS * 1000)
    setLog([])
    setText('')
    setTimeout(() => input.current?.focus(), 50)
  }

  useEffect(() => {
    if (phase !== 'play') return
    const t = setInterval(() => {
      const ms = Math.max(0, deadline.current - Date.now())
      setLeft(ms)
      if (ms === 0) { clearInterval(t); setPhase('turnEnd'); sfx('draw') }
    }, 200)
    return () => clearInterval(t)
  }, [phase, at, sfx])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!board || !turn || !text.trim()) return
    const g = check(board, turn.found, text.trim())
    if (g.status === 'hit') {
      setTurns(ts => ts.map((x, i) => (i === at ? { ...x, found: [...x.found, g.answer!] } : x)))
      sfx('right')
    } else sfx('wrong')
    setLog(l => [g, ...l].slice(0, 30))
    setText('')
  }

  const nextTurn = () => {
    if (at + 1 >= turns.length) { setPhase('done'); countPlay(game.id, 'finishes'); sfx('win'); return }
    setAt(at + 1)
    if (players.length > 1) setPhase('ready')
    else { setPhase('play'); startClock() }
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={mode === 'solo'} onClick={() => setMode('solo')}>Just me</button>
              <button type="button" aria-pressed={mode === 'pass'} onClick={() => setMode('pass')}>Pass &amp; Play</button>
            </div>
          </div>
          {mode === 'pass' && <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={8} />}
          <div className="gr-field">
            <span className="gr-label">{mode === 'pass' ? 'Rounds each' : 'Rounds'}</span>
            <div className="gr-seg">{ROUNDS.map(n => <button key={n} type="button" aria-pressed={rounds === n} onClick={() => setRounds(n)}>{n}</button>)}</div>
          </div>
          <p className="gr-hint">Spelling is forgiving: case, spaces and plurals do not matter. Repeats do not count twice.</p>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const totals = players.map((p, i) => ({ p, s: turns.filter(t => t.player === i).reduce((n, t) => n + t.found.length, 0) })).sort((a, b) => b.s - a.s)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{players.length > 1 ? `${totals[0].p} wins` : `${totals[0].s} answers`}</h1>
          {players.length > 1 && (
            <div className="gr-card w-full text-left">
              {totals.map((r, i) => (
                <div key={r.p} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                  <span className="font-bold">{r.p}</span><span className="gr-num font-black">{r.s}</span>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  if (!turn) return null

  if (phase === 'ready') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[turn.player]} note={`Your category is a surprise. ${RUSH_SECONDS} seconds on the clock.`} onReady={() => { setPhase('play'); startClock() }} /></Shell>
  }

  if (phase === 'turnEnd') {
    const missed = turn.cat.answers.map(a => a.split('|')[0]).filter(a => !turn.found.includes(a))
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <p className="gr-eyebrow">Time! {turn.cat.label}</p>
          <h1 className="gr-marquee" style={{ fontSize: 44 }}><span className="gr-lime">{turn.found.length}</span> answers</h1>
          {players.length > 1 && <p className="font-bold">{players[turn.player]}</p>}
          <div className="flex flex-wrap justify-center gap-2">{turn.found.map(f => <span key={f} className="gr-chip" style={{ color: 'var(--gr-gold)', borderColor: 'rgba(244,192,90,.5)' }}>{f}</span>)}</div>
          {missed.length > 0 && <p className="gr-muted text-sm">Some you missed: {shuffle(missed, Math.random).slice(0, 6).join(', ')}</p>}
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={nextTurn} autoFocus>{at + 1 >= turns.length ? 'See results' : 'Next'}</button>
        </section>
      </Shell>
    )
  }

  const secs = Math.ceil(left / 1000)
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-5 grid gap-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="gr-eyebrow">Name as many</p>
            <h1 className="gr-marquee mt-1" style={{ fontSize: 'clamp(28px, 8vw, 40px)' }}>{turn.cat.label}</h1>
          </div>
          <span className="gr-marquee gr-num" style={{ fontSize: 44, color: secs <= 10 ? 'var(--gr-red)' : 'var(--gr-gold)' }} aria-label={`${secs} seconds left`}>{secs}</span>
        </div>
        <form onSubmit={submit} className="flex gap-2">
          <input ref={input} className="gr-input" value={text} onChange={e => setText(e.target.value)} placeholder="Type an answer" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" aria-label="Your answer" />
          <button type="submit" className="gr-btn gr-btn-go flex-none">Go</button>
        </form>
        <p className="font-black" style={{ fontSize: 18 }}><span className="gr-lime gr-num">{turn.found.length}</span> found</p>
        <ul className="grid gap-1.5" aria-live="polite">
          {log.map((g, i) => (
            <li key={log.length - i} className="flex items-center justify-between rounded-xl px-4 py-2.5" style={{ background: g.status === 'hit' ? 'rgba(62,224,127,.12)' : 'rgba(255,255,255,.04)', border: `1px solid ${g.status === 'hit' ? 'rgba(62,224,127,.4)' : 'var(--gr-line)'}` }}>
              <span className="font-bold">{g.answer || g.text}</span>
              <span className="text-xs font-black uppercase tracking-wider" style={{ color: g.status === 'hit' ? 'var(--gr-good)' : 'var(--gr-dim)' }}>{g.status === 'hit' ? 'Nice' : g.status === 'repeat' ? 'Already got it' : 'Not on the list'}</span>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  )
}
