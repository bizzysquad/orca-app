'use client'

// Craps at your own table with a stack of points. Points only, never money.

import { useState } from 'react'
import { Dices, LogOut, RotateCcw, Trophy } from 'lucide-react'
import { broke, CRAPS_BETS, CRAPS_START, crapsRoll, newCraps, placeBet, rollTwo, type CrapsSide, type CrapsState } from '@/lib/gameroom/games/craps'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { DiceRow } from './DiceFace'
import { countPlay, useSound } from './guest'

const ROLL_MS = 450

export function CrapsGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'over'>('setup')
  const [s, setS] = useState<CrapsState>(() => newCraps())
  const [side, setSide] = useState<CrapsSide>('pass')
  const [amount, setAmount] = useState<number>(25)
  const [rolling, setRolling] = useState(false)

  const start = () => {
    setS(newCraps())
    setPhase('play')
    countPlay(game.id, 'plays')
  }
  const end = () => { setPhase('over'); countPlay(game.id, 'finishes') }

  const roll = () => {
    if (rolling) return
    let cur = s
    if (!cur.bet) {
      const placed = placeBet(cur, side, Math.min(amount, cur.stack))
      if (!placed) return
      cur = placed
    }
    setRolling(true)
    sfx('drop')
    setTimeout(() => {
      const next = crapsRoll(cur, rollTwo(Math.random))
      const o = next.result?.outcome
      sfx(o === 'win' ? 'win' : o === 'lose' ? 'lose' : o === 'push' ? 'draw' : 'tap')
      setS(next)
      setRolling(false)
      if (broke(next)) setTimeout(end, 1400)
    }, ROLL_MS)
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/cards">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <details className="gr-card gr-card-pad" open>
            <summary className="font-bold cursor-pointer">How it works</summary>
            <ul className="grid gap-1 mt-3 text-sm gr-muted">
              <li>Put points on the Pass Line or Don&apos;t Pass, then roll two dice.</li>
              <li>Pass Line: 7 or 11 on the first roll wins. 2, 3 or 12 is craps and loses.</li>
              <li>Any other number becomes the point. Roll it again before a 7 to win.</li>
              <li>Don&apos;t Pass is the other side: 2 or 3 wins, 12 is a push, and a 7 before the point wins.</li>
              <li>Wins pay even money. You start with {CRAPS_START.toLocaleString()} points.</li>
            </ul>
          </details>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Step up to the table</button>
        </section>
      </Shell>
    )
  }

  if (phase === 'over') {
    const net = s.stack - CRAPS_START
    return (
      <Shell back="/gameroom/cards" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{broke(s) ? 'Tapped out' : net > 0 ? 'You beat the house' : 'You walked away'}</h1>
          <div className="gr-card w-full text-left">
            {[['Final stack', s.stack], ['Best stack', s.best], ['Wins', s.wins], ['Losses', s.losses]].map(([k, v], i) => (
              <div key={k} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                <span className="font-bold">{k}</span><span className="gr-num font-black">{Number(v).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}><RotateCcw size={18} />New stack</button>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  const betting = !s.bet
  const comeOut = s.point === null
  const r = s.result
  const tone = r?.outcome === 'win' ? 'var(--gr-good)' : r?.outcome === 'lose' ? 'var(--gr-red)' : 'var(--gr-text)'

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-narrow pt-4 grid gap-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="gr-card py-3"><p className="gr-eyebrow">Stack</p><p className="gr-num font-black" style={{ fontSize: 22 }}>{s.stack.toLocaleString()}</p></div>
          <div className="gr-card py-3"><p className="gr-eyebrow">On the line</p><p className="gr-num font-black" style={{ fontSize: 22 }}>{s.bet.toLocaleString()}</p></div>
          <div className="gr-card py-3"><p className="gr-eyebrow">Point</p><p className="gr-num font-black" style={{ fontSize: 22 }}>{s.point ?? 'Off'}</p></div>
        </div>

        <div className="gr-felt grid gap-4 justify-items-center py-6">
          {s.side && <span className="gr-chip">{s.side === 'pass' ? 'Pass Line' : 'Don’t Pass'}</span>}
          <DiceRow dice={s.dice} count={2} rolling={rolling} />
          <p className="font-black text-center" role="status" aria-live="polite" style={{ fontSize: 20, color: tone }}>
            {r ? `${r.text}${r.amount > 0 ? `. +${r.amount}` : r.amount < 0 ? `. ${r.amount}` : ''}` : 'Place your points and roll'}
          </p>
        </div>

        {betting && (
          <>
            <div className="gr-field">
              <span className="gr-label">Side</span>
              <div className="gr-seg">
                <button type="button" aria-pressed={side === 'pass'} onClick={() => setSide('pass')}>Pass Line</button>
                <button type="button" aria-pressed={side === 'dont'} onClick={() => setSide('dont')}>Don&apos;t Pass</button>
              </div>
            </div>
            <div className="gr-field">
              <span className="gr-label">Points</span>
              <div className="gr-seg">
                {CRAPS_BETS.map(n => <button key={n} type="button" aria-pressed={amount === n} disabled={n > s.stack} onClick={() => setAmount(n)}>{n}</button>)}
              </div>
            </div>
          </>
        )}

        <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ minHeight: 60 }} disabled={rolling || (betting && s.stack <= 0)} onClick={roll} autoFocus>
          <Dices size={20} />{betting ? `Bet ${Math.min(amount, s.stack)} and roll` : comeOut ? 'Come out roll' : `Roll for the ${s.point}`}
        </button>
        {betting && <button type="button" className="gr-btn gr-btn-line gr-btn-block" onClick={end}><LogOut size={18} />Walk away with {s.stack.toLocaleString()}</button>}
      </section>
    </Shell>
  )
}
