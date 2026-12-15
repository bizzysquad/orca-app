'use client'

// Dice District: push your luck. Solo against the computer or Pass & Play for
// the table. Points only, never money.

import { useEffect, useMemo, useState } from 'react'
import { Cpu, Dices, RotateCcw, Settings2, Trophy, Users } from 'lucide-react'
import { bestKeep, botShouldBank, endTurn, keep, newGame, rollDice, scoreOf, type DiceState } from '@/lib/gameroom/games/dice'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { EndLinks, GameIntro } from './Common'
import { countPlay, useNickname, useSound } from './guest'

const TARGETS = [2000, 3000, 5000]
const BOT_MS = 900
const SPOTS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

export function DiceGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play'>('setup')
  const [mode, setMode] = useState<'cpu' | 'pass'>('cpu')
  const [names, setNames] = useState<string[]>(['', ''])
  const [target, setTarget] = useState(3000)
  const [error, setError] = useState('')
  const [players, setPlayers] = useState<string[]>([])
  const [s, setS] = useState<DiceState | null>(null)
  const [sel, setSel] = useState<number[]>([])
  const [rolling, setRolling] = useState(false)

  useEffect(() => { if (nick) setNames(n => (n[0] ? n : [nick, ...n.slice(1)])) }, [nick])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    let list: string[]
    if (mode === 'pass') {
      const c = cleanPlayers(names)
      if (!c.ok) return setError(c.error)
      list = c.players
    } else list = [nick || 'You', 'Computer']
    setPlayers(list)
    setS(newGame(list.length, target))
    setSel([])
    setError('')
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  const bot = !!s && mode === 'cpu' && s.turn === 1 && s.winner === null

  const doRoll = () => {
    if (!s) return
    setRolling(true)
    sfx('drop')
    setTimeout(() => {
      setS(cur => {
        if (!cur) return cur
        const next = rollDice(cur, Math.random)
        if (next.bust) sfx('wrong')
        return next
      })
      setSel([])
      setRolling(false)
    }, 380)
  }

  // Computer turn, one step at a time.
  useEffect(() => {
    if (!bot || !s || rolling) return
    const t = setTimeout(() => {
      if (!s.roll.length) return doRoll()
      if (s.bust) { setS(endTurn(s)); return }
      const k = keep(s, bestKeep(s.roll))
      if (!k) { setS(endTurn({ ...s, bust: true })); return }
      setS(botShouldBank(k) ? endTurn(k) : k)
    }, BOT_MS)
    return () => clearTimeout(t)
  }, [bot, s, rolling]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s?.winner === null || s?.winner === undefined) return
    sfx(mode === 'cpu' && s.winner === 1 ? 'lose' : 'win')
    countPlay(game.id, 'finishes')
  }, [s?.winner]) // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => (s && sel.length ? scoreOf(sel.map(i => s.roll[i])) : null), [s, sel])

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
          {mode === 'pass' && <PlayerList names={names} onChange={n => { setNames(n); setError('') }} min={2} max={8} />}
          <div className="gr-field">
            <span className="gr-label">Play to</span>
            <div className="gr-seg">{TARGETS.map(n => <button key={n} type="button" aria-pressed={target === n} onClick={() => setTarget(n)}>{n.toLocaleString()}</button>)}</div>
          </div>
          <details className="gr-card gr-card-pad">
            <summary className="font-bold cursor-pointer">How scoring works</summary>
            <ul className="grid gap-1 mt-3 text-sm gr-muted">
              <li>Single 1: 100. Single 5: 50.</li>
              <li>Three of a kind: the face times 100 (three 1s are 1,000).</li>
              <li>Four, five or six of a kind: double, triple, quadruple that.</li>
              <li>Straight 1 to 6 or three pairs: 1,500.</li>
              <li>Score with all six dice and you roll all six again.</li>
              <li>A roll with nothing that scores loses the turn&apos;s points.</li>
            </ul>
          </details>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Roll out</button>
        </form>
      </Shell>
    )
  }

  if (!s) return null

  if (s.winner !== null) {
    const ranked = players.map((p, i) => ({ p, sc: s.scores[i] })).sort((a, b) => b.sc - a.sc)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{players[s.winner]} runs the district</h1>
          <div className="gr-card w-full text-left">
            {ranked.map((r, i) => (
              <div key={r.p} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                <span className="font-bold">{r.p}</span><span className="gr-num font-black">{r.sc.toLocaleString()}</span>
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

  const me = players[s.turn]
  const toggle = (i: number) => { if (bot || s.bust) return; setSel(x => (x.includes(i) ? x.filter(y => y !== i) : [...x, i])); sfx('tap') }
  const keepAnd = (bank: boolean) => {
    const k = keep(s, sel)
    if (!k) return
    setSel([])
    sfx('right')
    setS(bank ? endTurn(k) : k)
  }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-4 grid gap-4">
        <div className="gr-card overflow-hidden">
          {players.map((p, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2.5" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined, background: i === s.turn ? 'rgba(244,192,90,.08)' : undefined }}>
              <span className="font-bold flex items-center gap-2">{i === s.turn && <Dices size={16} className="gr-lime" />}{p}</span>
              <span className="gr-num font-black">{s.scores[i].toLocaleString()}<span className="gr-muted font-bold text-xs"> / {s.target.toLocaleString()}</span></span>
            </div>
          ))}
        </div>

        <div className="text-center">
          <p className="gr-eyebrow">{bot ? 'Computer is rolling' : `${me}'s turn`}</p>
          <p className="gr-marquee gr-num mt-1" style={{ fontSize: 40 }}><span className="gr-lime">{s.banked.toLocaleString()}</span><span className="gr-muted" style={{ fontSize: 18 }}> this turn</span></p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 min-h-[76px]" aria-live="polite">
          {s.roll.length
            ? s.roll.map((d, i) => (
                <button key={i} type="button" className="gr-die" data-sel={sel.includes(i)} data-rolling={rolling} disabled={bot || s.bust} onClick={() => toggle(i)} aria-pressed={sel.includes(i)} aria-label={`Die showing ${d}`}>
                  {Array.from({ length: 9 }).map((_, k) => <span key={k} className={SPOTS[d].includes(k) ? 'gr-pip' : undefined} />)}
                </button>
              ))
            : <p className="gr-muted self-center">{s.left} {s.left === 1 ? 'die' : 'dice'} ready{s.left === 6 && s.banked > 0 ? '. Hot dice, roll them all' : ''}</p>}
        </div>

        {!bot && (
          s.bust ? (
            <div className="grid gap-3 text-center">
              <p className="font-black" style={{ fontSize: 22, color: 'var(--gr-red)' }}>Bust! Nothing scores.</p>
              <button type="button" className="gr-btn gr-btn-go" onClick={() => { setS(endTurn(s)); setSel([]) }} autoFocus>Pass the dice</button>
            </div>
          ) : s.roll.length ? (
            <div className="grid gap-3">
              <p className="text-center text-sm font-bold" style={{ color: preview === null && sel.length ? 'var(--gr-red)' : 'var(--gr-muted)' }}>
                {!sel.length ? 'Tap the dice you want to keep' : preview === null ? 'Those dice do not all score' : `Keeping ${preview} points`}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className="gr-btn gr-btn-line" disabled={preview === null} onClick={() => keepAnd(true)}>Keep and bank</button>
                <button type="button" className="gr-btn gr-btn-go" disabled={preview === null} onClick={() => keepAnd(false)}>Keep and roll</button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ minHeight: 60 }} disabled={rolling} onClick={doRoll} autoFocus><Dices size={20} />Roll {s.left} {s.left === 1 ? 'die' : 'dice'}</button>
              {s.banked > 0 && <button type="button" className="gr-btn gr-btn-line gr-btn-block" onClick={() => setS(endTurn(s))}>Bank {s.banked} and pass</button>}
            </div>
          )
        )}
      </section>
    </Shell>
  )
}
