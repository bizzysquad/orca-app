'use client'

// Cee-Lo: you against the computer, or Pass & Play for the table.
// Everybody rolls three dice, best hand takes the round. Points only.

import { useEffect, useState } from 'react'
import { Cpu, Dices, RotateCcw, Settings2, Trophy, Users } from 'lucide-react'
import { ceeloRoll, newCeelo, nextCeeloRound, rollThree, shooter, type CeeloState } from '@/lib/gameroom/games/ceelo'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { EndLinks, GameIntro } from './Common'
import { DiceRow } from './DiceFace'
import { countPlay, useNickname, useSound } from './guest'

const BOTS = ['Remy', 'Jules', 'Sky']
const BOT_MS = 1000
const ROLL_MS = 450

export function CeeloGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play'>('setup')
  const [mode, setMode] = useState<'cpu' | 'pass'>('cpu')
  const [bots, setBots] = useState(1)
  const [names, setNames] = useState<string[]>(['', ''])
  const [target, setTarget] = useState(3)
  const [error, setError] = useState('')
  const [players, setPlayers] = useState<string[]>([])
  const [s, setS] = useState<CeeloState | null>(null)
  const [rolling, setRolling] = useState(false)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    let list: string[]
    if (mode === 'pass') {
      const c = cleanPlayers(names)
      if (!c.ok) return setError(c.error)
      list = c.players
    } else list = [nick || 'You', ...BOTS.slice(0, bots)]
    setPlayers(list)
    setS(newCeelo(list.length, target))
    setError('')
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  const human = (seat: number) => mode === 'pass' || seat === 0
  const up = s ? shooter(s) : null
  const botUp = up !== null && !human(up) && s?.champion === null

  const roll = () => {
    if (!s || rolling || up === null) return
    setRolling(true)
    sfx('drop')
    setTimeout(() => {
      setS(cur => {
        if (!cur) return cur
        const next = ceeloRoll(cur, rollThree(Math.random))
        const k = next.last?.hand.kind
        if (k === 'win' || k === 'trips') sfx('right')
        else if (k === 'loss') sfx('wrong')
        return next
      })
      setRolling(false)
    }, ROLL_MS)
  }

  // Computer shooters roll on their own.
  useEffect(() => {
    if (!botUp || rolling) return
    const t = setTimeout(roll, BOT_MS)
    return () => clearTimeout(t)
  }, [botUp, rolling, s]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!s || s.roundWinner === null) return
    const mine = mode === 'pass' || s.roundWinner === 0
    sfx(mine ? 'win' : 'lose')
    if (s.champion !== null) countPlay(game.id, 'finishes')
  }, [s?.roundWinner, s?.round]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/cards">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <div className="gr-field">
            <span className="gr-label">How are you playing?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={mode === 'cpu'} onClick={() => setMode('cpu')}><Cpu size={16} className="inline mr-1.5 -mt-0.5" />Computer</button>
              <button type="button" aria-pressed={mode === 'pass'} onClick={() => setMode('pass')}><Users size={16} className="inline mr-1.5 -mt-0.5" />Pass &amp; Play</button>
            </div>
          </div>
          {mode === 'cpu' ? (
            <div className="gr-field">
              <span className="gr-label">Computer players</span>
              <div className="gr-seg">{[1, 2, 3].map(n => <button key={n} type="button" aria-pressed={bots === n} onClick={() => setBots(n)}>{n}</button>)}</div>
            </div>
          ) : <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={8} />}
          <div className="gr-field">
            <span className="gr-label">Rounds to win</span>
            <div className="gr-seg">{[3, 5, 7].map(n => <button key={n} type="button" aria-pressed={target === n} onClick={() => setTarget(n)}>First to {n}</button>)}</div>
          </div>
          <details className="gr-card gr-card-pad">
            <summary className="font-bold cursor-pointer">The hands, best to worst</summary>
            <ul className="grid gap-1 mt-3 text-sm gr-muted">
              <li>4 5 6: automatic win.</li>
              <li>Trips: three of a kind, 6 6 6 is the best.</li>
              <li>Point: a pair plus one die. The odd die is your point, 6 is high.</li>
              <li>1 2 3: automatic loss.</li>
              <li>Anything else: roll again.</li>
              <li>Tied for the best hand? Those players roll off.</li>
            </ul>
          </details>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Shoot</button>
        </form>
      </Shell>
    )
  }

  if (!s) return null
  const who = (seat: number) => (mode === 'cpu' && seat === 0 ? 'You' : players[seat])

  if (s.champion !== null) {
    const ranked = players.map((p, i) => ({ p, w: s.wins[i] })).sort((a, b) => b.w - a.w)
    return (
      <Shell back="/gameroom/cards" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{mode === 'cpu' && s.champion === 0 ? 'You run the block' : `${players[s.champion]} runs the block`}</h1>
          <div className="gr-card w-full text-left">
            {ranked.map((r, i) => (
              <div key={r.p} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                <span className="font-bold">{r.p}</span><span className="gr-num font-black">{r.w}</span>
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

  const last = s.last
  const status = s.roundWinner !== null
    ? `${who(s.roundWinner)} ${mode === 'cpu' && s.roundWinner === 0 ? 'take' : 'takes'} round ${s.round}`
    : last ? `${who(last.seat)}: ${last.hand.label}` : `Round ${s.round}. ${who(up!)} ${mode === 'cpu' && up === 0 ? 'shoot' : 'shoots'} first`

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-narrow pt-4 grid gap-4">
        <div className="gr-card overflow-hidden">
          {players.map((p, i) => {
            const h = s.hands[i]
            const rolling_ = s.order.includes(i)
            return (
              <div key={i} className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined, background: i === up ? 'rgba(243,230,207,.07)' : undefined, opacity: s.rolloff && !rolling_ ? 0.5 : 1 }}>
                <span className="font-bold flex items-center gap-2 min-w-0 truncate">{i === up && <Dices size={16} className="gr-lime flex-none" />}{p}</span>
                <span className="flex items-center gap-3 flex-none">
                  <span className="text-sm gr-muted">{h ? h.label.replace('. Automatic win', '').replace('. Automatic loss', '') : ''}</span>
                  <span className="gr-num font-black">{s.wins[i]}</span>
                </span>
              </div>
            )
          })}
        </div>

        <div className="gr-felt grid gap-4 justify-items-center py-6">
          {s.rolloff && s.roundWinner === null && <span className="gr-chip">Roll off</span>}
          <DiceRow dice={last ? last.hand.dice : null} count={3} rolling={rolling} />
          <p className="font-black text-center" role="status" aria-live="polite" style={{ fontSize: 20 }}>{status}</p>
        </div>

        {s.roundWinner !== null ? (
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => setS(nextCeeloRound(s))} autoFocus>Next round</button>
        ) : botUp ? (
          <p className="gr-turn">{players[up!]} is rolling</p>
        ) : (
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ minHeight: 60 }} disabled={rolling} onClick={roll} autoFocus>
            <Dices size={20} />{mode === 'cpu' ? 'Roll' : `${players[up!]}, roll`}
          </button>
        )}
        <p className="text-center text-sm gr-muted">First to {s.target} rounds</p>
      </section>
    </Shell>
  )
}
