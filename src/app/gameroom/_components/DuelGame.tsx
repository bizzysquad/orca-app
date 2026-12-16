'use client'

// Runs any two player GameRoom game on one phone: against the computer
// (easy / medium / hard) or Pass & Play. Nothing is saved; the running score
// for this sitting lives in memory only.

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cpu, RotateCcw, Settings2, Users } from 'lucide-react'
import { LEVELS, type Engine, type Level, type Seat } from '@/lib/gameroom/engine'
import { tictac } from '@/lib/gameroom/games/tictac'
import { fourRow } from '@/lib/gameroom/games/fourrow'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import { BOOKING_URL, type GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { FourBoard, TicBoard } from './Boards'
import { countPlay, useNickname, useSound } from './guest'
import { OnlineLink } from './Common'

type Mode = 'cpu' | 'pass'

const ENGINES: Record<string, { engine: Engine<any, number>; Board: typeof TicBoard | typeof FourBoard; sfx: 'tap' | 'drop' }> = {
  'tic-tac-throwdown': { engine: tictac, Board: TicBoard, sfx: 'tap' },
  'four-in-a-row': { engine: fourRow, Board: FourBoard, sfx: 'drop' },
}

const LEVEL_LABEL: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
const BOT_DELAY_MS = 550

export function DuelGame({ game }: { game: GameInfo }) {
  const { engine, Board, sfx } = ENGINES[game.id]
  const [nick] = useNickname()
  const { play: sfxPlay } = useSound()

  const [phase, setPhase] = useState<'setup' | 'play'>('setup')
  const [mode, setMode] = useState<Mode>('cpu')
  const [level, setLevel] = useState<Level>('medium')
  const [rival, setRival] = useState('')
  const [rivalError, setRivalError] = useState('')

  const [round, setRound] = useState(0)
  const [state, setState] = useState<any>(() => engine.create(0))
  const [tally, setTally] = useState<[number, number, number]>([0, 0, 0]) // seat 0 wins, draws, seat 1 wins
  const scored = useRef(false)

  const names: [string, string] = useMemo(() => [
    nick || (mode === 'cpu' ? 'You' : 'Player 1'),
    mode === 'cpu' ? 'Computer' : rival || 'Player 2',
  ], [nick, mode, rival])

  const outcome = engine.outcome(state)
  const turn: Seat = engine.turn(state)
  const botTurn = phase === 'play' && mode === 'cpu' && turn === 1 && !outcome.over

  const startRound = useCallback((n: number) => {
    setRound(n)
    setState(engine.create((n % 2) as Seat)) // first move alternates each round
    scored.current = false
    countPlay(game.id, 'plays')
  }, [engine, game.id])

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'pass' && rival.trim()) {
      const check = checkNickname(rival)
      if (!check.ok) return setRivalError(check.error)
      setRival(check.nick)
    }
    setTally([0, 0, 0])
    setPhase('play')
    startRound(0)
  }

  const move = useCallback((m: number) => {
    setState((s: any) => {
      if (engine.outcome(s).over || !engine.moves(s).includes(m)) return s
      return engine.play(s, m)
    })
    sfxPlay(sfx)
  }, [engine, sfx, sfxPlay])

  // Computer's turn: think after a short beat so the move reads.
  useEffect(() => {
    if (!botTurn) return
    const t = setTimeout(() => move(engine.bot(state, level)), BOT_DELAY_MS)
    return () => clearTimeout(t)
  }, [botTurn, state, level, engine, move])

  // Round over: score it once.
  useEffect(() => {
    if (!outcome.over || scored.current || phase !== 'play') return
    scored.current = true
    setTally(([a, d, b]) => outcome.winner === 0 ? [a + 1, d, b] : outcome.winner === 1 ? [a, d, b + 1] : [a, d + 1, b])
    if (outcome.winner === null) sfxPlay('draw')
    else if (mode === 'cpu' && outcome.winner === 1) sfxPlay('lose')
    else sfxPlay('win')
    countPlay(game.id, 'finishes')
  }, [outcome.over, outcome.winner, mode, phase, sfxPlay, game.id])

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <div>
            <p className="gr-eyebrow">{game.players} players</p>
            <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
            <p className="gr-muted mt-3">{game.about}</p>
            <OnlineLink game={game} />
          </div>

          <div className="gr-field">
            <span className="gr-label">How are you playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={mode === 'cpu'} onClick={() => setMode('cpu')}><Cpu size={16} className="inline mr-1.5 -mt-0.5" />Computer</button>
              <button type="button" aria-pressed={mode === 'pass'} onClick={() => setMode('pass')}><Users size={16} className="inline mr-1.5 -mt-0.5" />Pass & Play</button>
            </div>
          </div>

          {mode === 'cpu' ? (
            <div className="gr-field">
              <span className="gr-label">Difficulty</span>
              <div className="gr-seg">
                {LEVELS.map(l => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{LEVEL_LABEL[l]}</button>)}
              </div>
            </div>
          ) : (
            <div className="gr-field">
              <label className="gr-label" htmlFor="gr-rival">Who are you playing?</label>
              <input id="gr-rival" className="gr-input" value={rival} maxLength={NICK_MAX} placeholder="Player 2" onChange={e => { setRival(e.target.value); setRivalError('') }} />
              <p className="gr-hint">Optional. Hand the phone over when it says their name.</p>
              {rivalError && <p className="gr-error" role="alert">{rivalError}</p>}
            </div>
          )}

          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start game</button>
        </form>
      </Shell>
    )
  }

  const status = outcome.over
    ? null
    : botTurn
      ? 'Computer is thinking'
      : mode === 'cpu' ? 'Your move' : `${names[turn]}'s turn`

  const headline = outcome.winner === null
    ? 'Draw'
    : mode === 'cpu'
      ? outcome.winner === 0 ? 'You win!' : 'Computer takes it'
      : `${names[outcome.winner]} wins!`

  return (
    <Shell back="/gameroom/games" focus>
      <div className="gr-wrap pt-5 gr-board-wrap">
        <div className="gr-score" aria-label={`Score: ${names[0]} ${tally[0]}, ${names[1]} ${tally[2]}, draws ${tally[1]}`}>
          <div className="gr-score-side"><span className="gr-dot" data-seat="0" /><span>{names[0]}</span></div>
          <div className="gr-score-mid gr-num" aria-hidden="true">
            <span>{tally[0]} <span className="gr-muted" style={{ fontSize: 14 }}>{tally[1] ? `· ${tally[1]} ·` : ':'}</span> {tally[2]}</span>
            {mode === 'cpu' && <span className="gr-score-level">{LEVEL_LABEL[level]}</span>}
          </div>
          <div className="gr-score-side right"><span>{names[1]}</span><span className="gr-dot" data-seat="1" /></div>
        </div>

        {status && (
          <p className="gr-turn" aria-live="polite">
            <span className="gr-dot" data-seat={turn} />
            {status}
          </p>
        )}

        <Board state={state} line={outcome.line} disabled={outcome.over || botTurn} onMove={move} />

        {outcome.over ? (
          <div className="gr-result grid gap-4">
            <p className="gr-marquee" style={{ fontSize: 34 }} aria-live="polite">{headline}</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
              <button type="button" className="gr-btn gr-btn-go" onClick={() => startRound(round + 1)}><RotateCcw size={18} />Play again</button>
            </div>
            <div className="gr-card gr-card-pad grid gap-3 text-left mt-2">
              <p className="font-bold">Having a good time?</p>
              <p className="gr-muted text-sm">A quick review helps DJ Maskoff bring the GameRoom to more events.</p>
              <div className="flex flex-wrap gap-2">
                <Link href="/gameroom/review" className="gr-btn gr-btn-soft gr-btn-sm">Leave a review</Link>
                <a href={BOOKING_URL} className="gr-btn gr-btn-line gr-btn-sm">Book DJ Maskoff</a>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex gap-3">
            <button type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => startRound(round + 1)}><RotateCcw size={16} />Restart</button>
            <button type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => setPhase('setup')}><Settings2 size={16} />Change</button>
          </div>
        )}
      </div>
    </Shell>
  )
}
