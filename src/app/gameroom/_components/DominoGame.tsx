'use client'

// Domino Lounge: draw dominoes against the computer or Pass & Play. In Pass &
// Play the phone hides hands between turns.

import { useEffect, useMemo, useState } from 'react'
import { Cpu, RotateCcw, Settings2, Users } from 'lucide-react'
import { botMove, draw, ends, movesFor, need, newHand, pass, pips, play, DOMINO_TARGET, type DominoMove, type DominoState, type Tile } from '@/lib/gameroom/games/domino'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro, Handoff } from './Common'
import { countPlay, useNickname, useSound } from './guest'

const BOT_MS = 800

export function DominoGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'handoff'>('setup')
  const [mode, setMode] = useState<'cpu' | 'pass'>('cpu')
  const [rival, setRival] = useState('')
  const [error, setError] = useState('')
  const [s, setS] = useState<DominoState | null>(null)
  const [hand, setHand] = useState(0)
  const [choosing, setChoosing] = useState<number | null>(null)

  const names: [string, string] = useMemo(() => [nick || (mode === 'cpu' ? 'You' : 'Player 1'), mode === 'cpu' ? 'Computer' : rival || 'Player 2'], [nick, mode, rival])

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'pass' && rival.trim()) {
      const c = checkNickname(rival)
      if (!c.ok) return setError(c.error)
      setRival(c.nick)
    }
    setHand(0)
    setS(newHand(0, Math.random))
    setPhase(mode === 'pass' ? 'handoff' : 'play')
    countPlay(game.id, 'plays')
  }

  const botTurn = !!s && mode === 'cpu' && s.turn === 1 && !s.handOver

  // Computer turn: play, draw or pass one step at a time so it reads.
  useEffect(() => {
    if (!botTurn || !s) return
    const t = setTimeout(() => {
      const n = need(s)
      if (n === 'play') { const m = botMove(s); if (m) setS(play(s, m)); sfx('tap') }
      else if (n === 'draw') setS(draw(s))
      else if (n === 'pass') setS(pass(s))
    }, need(s) === 'draw' ? 350 : BOT_MS)
    return () => clearTimeout(t)
  }, [botTurn, s, sfx])

  // Hand finished
  useEffect(() => {
    if (!s?.handOver) return
    if (s.winner !== null) { sfx(mode === 'cpu' && s.winner === 1 ? 'lose' : 'win'); countPlay(game.id, 'finishes') }
    else sfx(s.handWinner === null ? 'draw' : mode === 'cpu' && s.handWinner === 1 ? 'lose' : 'right')
  }, [s?.handOver]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <div className="gr-field">
            <span className="gr-label">How are you playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={mode === 'cpu'} onClick={() => setMode('cpu')}><Cpu size={16} className="inline mr-1.5 -mt-0.5" />Computer</button>
              <button type="button" aria-pressed={mode === 'pass'} onClick={() => setMode('pass')}><Users size={16} className="inline mr-1.5 -mt-0.5" />Pass &amp; Play</button>
            </div>
          </div>
          {mode === 'pass' && (
            <div className="gr-field">
              <label className="gr-label" htmlFor="dm-rival">Who are you playing?</label>
              <input id="dm-rival" className="gr-input" value={rival} maxLength={NICK_MAX} placeholder="Player 2" onChange={e => { setRival(e.target.value); setError('') }} />
              <p className="gr-hint">The phone hides each hand while you pass it over.</p>
            </div>
          )}
          <p className="gr-hint">First to {DOMINO_TARGET} points. Winning a hand scores the pips left in the other hand.</p>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Shuffle up</button>
        </form>
      </Shell>
    )
  }

  if (!s) return null
  // Whose hand is showing: always yours against the computer, the mover's in Pass & Play.
  const viewer: 0 | 1 = mode === 'cpu' ? 0 : s.turn
  const other: 0 | 1 = viewer === 0 ? 1 : 0

  if (phase === 'handoff' && !s.handOver) {
    return <Shell back="/gameroom/games" focus><Handoff name={names[s.turn]} note="Keep your tiles to yourself." onReady={() => setPhase('play')} /></Shell>
  }

  const myTurn = !s.handOver && s.turn === viewer && !botTurn
  const moves = myTurn ? movesFor(s, viewer) : []
  const todo = need(s)
  const e = ends(s)

  const act = (next: DominoState) => {
    setChoosing(null)
    setS(next)
    if (mode === 'pass' && !next.handOver && next.turn !== s.turn) setPhase('handoff')
  }
  const tapTile = (i: number) => {
    const opts = moves.filter(m => m.tile === i)
    if (!opts.length) return
    if (opts.length === 1) { sfx('tap'); act(play(s, opts[0])) }
    else setChoosing(i)
  }
  const place = (m: DominoMove) => { sfx('tap'); act(play(s, m)) }
  const nextHand = () => { const n = hand + 1; setHand(n); setS(newHand((n % 2) as 0 | 1, Math.random, s.scores)); setPhase(mode === 'pass' ? 'handoff' : 'play') }
  const rematch = () => { setHand(0); setS(newHand(0, Math.random)); setPhase(mode === 'pass' ? 'handoff' : 'play'); countPlay(game.id, 'plays') }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-wrap pt-4 grid gap-4" style={{ maxWidth: 720 }}>
        <div className="gr-score" style={{ width: '100%' }}>
          <div className="gr-score-side"><span className="gr-dot" data-seat="0" /><span>{names[0]}</span></div>
          <div className="gr-score-mid gr-num">{s.scores[0]} : {s.scores[1]}<span className="gr-score-level">to {s.target}</span></div>
          <div className="gr-score-side right"><span>{names[1]}</span><span className="gr-dot" data-seat="1" /></div>
        </div>

        <div className="flex items-center justify-between text-sm gr-muted font-bold">
          <span>{names[other]}: {s.hands[other].length} tiles</span>
          <span>Boneyard: {s.boneyard.length}</span>
        </div>
        <div className="flex gap-1 justify-center" aria-hidden="true">{s.hands[other].map((_, i) => <span key={i} className="gr-dom-back" />)}</div>

        {/* the table */}
        <div className="gr-dom-table" aria-label={e ? `Open ends ${e[0]} and ${e[1]}` : 'Empty table'}>
          {s.line.length === 0 ? <p className="gr-muted text-center py-6">{myTurn ? 'Play any tile to start.' : `${names[s.turn]} starts.`}</p> : (
            <div className="flex flex-wrap justify-center items-center gap-1">
              {s.line.map((t, i) => <DominoTile key={`${t[0]}-${t[1]}-${i}`} tile={t} small vertical={t[0] === t[1]} end={i === 0 || i === s.line.length - 1} />)}
            </div>
          )}
          {e && <p className="text-center text-xs font-black tracking-widest uppercase mt-3" style={{ color: 'var(--gr-gold)' }}>Ends: {e[0]} and {e[1]}</p>}
        </div>

        {s.handOver ? (
          <div className="gr-result gr-frame rounded-[18px] p-5 grid gap-3 text-center justify-self-center w-full" style={{ maxWidth: 470 }}>
            <p className="gr-marquee" style={{ fontSize: 30 }}>
              {s.winner !== null ? `${names[s.winner]} takes the game` : s.handWinner === null ? 'Blocked. Even hands' : `${names[s.handWinner]} wins the hand`}
            </p>
            {s.handWinner !== null && <p className="gr-muted">+{s.handPoints} points{s.line.length && !s.hands[s.handWinner].length ? '' : ' (blocked, lighter hand)'}</p>}
            <p className="text-sm gr-muted">Left in hands: {names[0]} {pips(s.hands[0])}, {names[1]} {pips(s.hands[1])}</p>
            {s.winner !== null ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
                  <button type="button" className="gr-btn gr-btn-go" onClick={rematch}><RotateCcw size={18} />Rematch</button>
                </div>
                <EndLinks />
              </>
            ) : <button type="button" className="gr-btn gr-btn-go" onClick={nextHand} autoFocus>Next hand</button>}
          </div>
        ) : (
          <>
            <p className="gr-turn">
              <span className="gr-dot" data-seat={s.turn} />
              {botTurn ? `${names[1]} is thinking` : todo === 'play' ? `${names[s.turn]}, your move` : todo === 'draw' ? 'No match. Draw a tile' : 'No match and the boneyard is empty'}
            </p>
            {choosing !== null && e && (
              <div className="grid grid-cols-3 gap-2 items-center">
                <button type="button" className="gr-btn gr-btn-soft" onClick={() => place({ tile: choosing, side: 'left' })}>Left ({e[0]})</button>
                <button type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => setChoosing(null)}>Cancel</button>
                <button type="button" className="gr-btn gr-btn-soft" onClick={() => place({ tile: choosing, side: 'right' })}>Right ({e[1]})</button>
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2" aria-label="Your tiles">
              {s.hands[viewer].map((t, i) => {
                const ok = moves.some(m => m.tile === i)
                return (
                  <button key={`${t[0]}-${t[1]}`} type="button" className="gr-dom-pick" data-ok={ok} data-picked={choosing === i} disabled={!ok} onClick={() => tapTile(i)} aria-label={`Tile ${t[0]} and ${t[1]}${ok ? '' : ', no match'}`}>
                    <DominoTile tile={t} vertical />
                  </button>
                )
              })}
            </div>
            {myTurn && todo === 'draw' && <button type="button" className="gr-btn gr-btn-go justify-self-center" onClick={() => { sfx('tap'); act(draw(s)) }}>Draw from the boneyard</button>}
            {myTurn && todo === 'pass' && <button type="button" className="gr-btn gr-btn-line justify-self-center" onClick={() => act(pass(s))}>Pass</button>}
          </>
        )}
      </section>
    </Shell>
  )
}

// Pip spots on a 3 by 3 grid for 0 to 6.
const SPOTS: Record<number, number[]> = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

function Half({ n }: { n: number }) {
  return (
    <span className="gr-dom-half">
      {Array.from({ length: 9 }).map((_, i) => <span key={i} className={SPOTS[n].includes(i) ? 'gr-pip' : undefined} />)}
    </span>
  )
}

export function DominoTile({ tile, vertical, small, end }: { tile: Tile; vertical?: boolean; small?: boolean; end?: boolean }) {
  return (
    <span className="gr-dom" data-vertical={vertical ? 'true' : undefined} data-small={small ? 'true' : undefined} data-end={end ? 'true' : undefined} role="img" aria-label={`${tile[0]} and ${tile[1]}`}>
      <Half n={tile[0]} /><span className="gr-dom-bar" /><Half n={tile[1]} />
    </span>
  )
}
