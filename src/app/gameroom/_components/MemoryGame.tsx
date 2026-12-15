'use client'

// Memory Mix: flip, match, beat the clock. Best times per level stay on this phone.

import { useEffect, useRef, useState } from 'react'
import { Crown, Dices, Disc3, Flame, Gamepad2, Gem, Headphones, Heart, Mic, Moon, Music, RotateCcw, Settings2, Spade, Star, Zap } from 'lucide-react'
import { deal, flip, hide, MEMORY_LEVELS, solved, type Face, type MemoryLevel, type MemoryState } from '@/lib/gameroom/games/memory'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { countPlay, useSound } from './guest'

const ICON: Record<Face, typeof Star> = {
  headphones: Headphones, disc: Disc3, mic: Mic, music: Music, crown: Crown, star: Star, heart: Heart,
  spade: Spade, dice: Dices, gamepad: Gamepad2, zap: Zap, flame: Flame, gem: Gem, moon: Moon,
}
const TINT: Record<Face, string> = {
  headphones: '#f4c05a', disc: '#ff3049', mic: '#3fd0ff', music: '#ff4fa3', crown: '#f4c05a', star: '#ffd27a', heart: '#ff3049',
  spade: '#fbf6ee', dice: '#ff6b3d', gamepad: '#7c6bff', zap: '#3ee07f', flame: '#ff8a3d', gem: '#3fd0ff', moon: '#c9b8ff',
}
const LEVEL_LABEL: Record<MemoryLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
const BEST_KEY = 'gr-memory-best'

function readBest(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {} } catch { return {} }
}

export function MemoryGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'won' | 'lost'>('setup')
  const [level, setLevel] = useState<MemoryLevel>('medium')
  const [state, setState] = useState<MemoryState | null>(null)
  const [left, setLeft] = useState(0)
  const [used, setUsed] = useState(0)
  const [best, setBest] = useState<Record<string, number>>({})
  const started = useRef(0)
  const deadline = useRef(0)

  useEffect(() => setBest(readBest()), [])

  const start = () => {
    const cfg = MEMORY_LEVELS[level]
    setState(deal(level, Math.random))
    started.current = Date.now()
    deadline.current = Date.now() + cfg.seconds * 1000
    setLeft(cfg.seconds * 1000)
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  // Clock
  useEffect(() => {
    if (phase !== 'play') return
    const t = setInterval(() => {
      const ms = Math.max(0, deadline.current - Date.now())
      setLeft(ms)
      if (ms === 0) { clearInterval(t); setPhase('lost'); sfx('lose') }
    }, 200)
    return () => clearInterval(t)
  }, [phase, sfx])

  // A missed pair turns back over after a beat.
  useEffect(() => {
    if (!state || state.up.length !== 2) return
    const t = setTimeout(() => setState(s => (s ? hide(s) : s)), 750)
    return () => clearTimeout(t)
  }, [state])

  // Solved
  useEffect(() => {
    if (phase !== 'play' || !state || !solved(state)) return
    const secs = Math.round((Date.now() - started.current) / 100) / 10
    setUsed(secs)
    setPhase('won')
    sfx('win')
    countPlay(game.id, 'finishes')
    const b = readBest()
    if (!b[level] || secs < b[level]) { b[level] = secs; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)) } catch {} }
    setBest(b)
  }, [state, phase, level, sfx, game.id])

  const tap = (i: number) => {
    if (!state || phase !== 'play') return
    const next = flip(state, i)
    if (next === state) return
    const matchedNow = next.matched.filter(Boolean).length > state.matched.filter(Boolean).length
    sfx(matchedNow ? 'right' : 'tap')
    setState(next)
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <div className="gr-field">
            <span className="gr-label">Difficulty</span>
            <div className="gr-seg">
              {(Object.keys(MEMORY_LEVELS) as MemoryLevel[]).map(l => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{LEVEL_LABEL[l]}</button>)}
            </div>
            <p className="gr-hint">{MEMORY_LEVELS[level].pairs} pairs in {MEMORY_LEVELS[level].seconds} seconds.{best[level] ? ` Your best: ${best[level]}s.` : ''}</p>
          </div>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Start</button>
        </section>
      </Shell>
    )
  }

  if (!state) return null
  const cfg = MEMORY_LEVELS[level]

  if (phase === 'won' || phase === 'lost') {
    const won = phase === 'won'
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 40 }}>{won ? 'Locked in' : 'Out of time'}</h1>
          <p className="gr-muted">{won ? `${used}s and ${state.moves} moves on ${LEVEL_LABEL[level]}.${best[level] === used ? ' New best!' : best[level] ? ` Best: ${best[level]}s.` : ''}` : `You matched ${state.matched.filter(Boolean).length / 2} of ${cfg.pairs} pairs.`}</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Level</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={start}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  const secs = Math.ceil(left / 1000)
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-5 grid gap-4">
        <div className="flex justify-between items-center">
          <span className="font-bold">{state.matched.filter(Boolean).length / 2} of {cfg.pairs} pairs · {state.moves} moves</span>
          <span className="gr-marquee gr-num" style={{ fontSize: 34, color: secs <= 10 ? 'var(--gr-red)' : 'var(--gr-gold)' }}>{secs}</span>
        </div>
        <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}>
          {state.cards.map((face, i) => {
            const open = state.matched[i] || state.up.includes(i)
            const Icon = ICON[face]
            return (
              <button key={i} type="button" className="gr-mem" data-open={open} data-matched={state.matched[i]} onClick={() => tap(i)}
                aria-label={open ? face : `Card ${i + 1}, face down`} disabled={state.matched[i]}>
                <span className="gr-mem-in">
                  <span className="gr-mem-back"><span className="gr-marquee gr-italic"><span className="gr-chrome-text">G</span><span className="gr-red-text">R</span></span></span>
                  <span className="gr-mem-face" style={{ color: TINT[face] }}><Icon size={34} strokeWidth={1.8} /></span>
                </span>
              </button>
            )
          })}
        </div>
      </section>
    </Shell>
  )
}
