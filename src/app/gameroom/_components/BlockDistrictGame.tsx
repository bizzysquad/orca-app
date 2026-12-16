'use client'

// Block District: buildings drop onto the lot. On the board: tap to turn,
// drag sideways to slide, drag down to ease it down, flick down to slam it.
// Buttons and the keyboard do the same. Pauses itself when the phone leaves.

import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw, Settings2, Zap } from 'lucide-react'
import {
  cellsOf, down, landing, newBlocks, rotate, shapeCells, shift, slam, tick, LINES_PER_LEVEL, type BlockState, type ShapeId,
} from '@/lib/gameroom/games/blocks'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { countPlay, readBest, saveBest, useSound } from './guest'

const BEST_KEY = 'block-district:solo'
const STEP_PX = 26

export function BlockDistrictGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'over'>('setup')
  const [s, setS] = useState<BlockState | null>(null)
  const [paused, setPaused] = useState(false)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [flash, setFlash] = useState<{ rows: number[]; cols: number[]; gain: number; combo: number; id: number } | null>(null)
  const lastPieces = useRef(0)
  const drag = useRef<{ x: number; y: number; t: number; moved: boolean; sx: number; sy: number } | null>(null)

  useEffect(() => setBest(readBest(BEST_KEY)), [])

  const start = () => {
    setS(newBlocks((Math.random() * 2 ** 31) >>> 0))
    setPaused(false); setNewBest(false); setFlash(null)
    lastPieces.current = 0
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  // Gravity
  useEffect(() => {
    if (phase !== 'play' || paused) return
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = now - last
      last = now
      setS(x => (x && !x.over ? tick(x, dt) : x))
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [phase, paused])

  // React to locks: sounds, flash, game over.
  useEffect(() => {
    if (!s) return
    if (s.pieces !== lastPieces.current) {
      if (lastPieces.current && (s.flashRows.length || s.flashCols.length)) {
        setFlash({ rows: s.flashRows, cols: s.flashCols, gain: s.gain, combo: s.combo, id: s.pieces })
        sfx(s.flashCols.length ? 'go' : s.flashRows.length > 1 ? 'win' : 'right')
      } else if (lastPieces.current) sfx('drop')
      lastPieces.current = s.pieces
    }
    if (s.over && phase === 'play') {
      sfx('lose')
      const nb = saveBest(BEST_KEY, s.score)
      setNewBest(nb)
      if (nb) setBest(s.score)
      countPlay(game.id, 'finishes')
      const t = setTimeout(() => setPhase('over'), 900)
      return () => clearTimeout(t)
    }
  }, [s?.pieces, s?.over]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(f => (f?.id === flash.id ? null : f)), 700)
    return () => clearTimeout(t)
  }, [flash])

  // Pause when the phone leaves the page.
  useEffect(() => {
    if (phase !== 'play') return
    const onHide = () => { if (document.hidden) setPaused(true) }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [phase])

  const act = (f: (x: BlockState) => BlockState) => { if (!paused) setS(x => (x && !x.over ? f(x) : x)) }

  // Keyboard
  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key
      if (k === 'p' || k === 'Escape') { setPaused(p => !p); return }
      const map: Record<string, (x: BlockState) => BlockState> = {
        ArrowLeft: x => shift(x, -1), ArrowRight: x => shift(x, 1), ArrowDown: x => down(x, true),
        ArrowUp: x => rotate(x, 1), x: x => rotate(x, 1), z: x => rotate(x, -1), ' ': slam,
      }
      if (map[k]) { e.preventDefault(); act(map[k]) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, paused]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/arcade">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <div className="gr-card gr-card-pad grid gap-2 text-sm">
            <p><b style={{ color: 'var(--gr-gold)' }}>Fill a row</b> to clear it. More rows at once pay more, and clearing on back to back drops builds a combo.</p>
            <p><b style={{ color: 'var(--gr-gold)' }}><Zap size={14} className="inline -mt-0.5" /> Spark blocks</b> show up every few drops. Clear a row with a Spark in it and the Spark blasts its whole column.</p>
            <p className="gr-muted">Tap the lot to turn, drag sideways to slide, drag down to ease it down, flick down to slam. Every {LINES_PER_LEVEL} rows the level goes up and the drops speed up.</p>
          </div>
          {best > 0 && <p className="gr-hint">Your best: {best.toLocaleString()}</p>}
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Start</button>
        </section>
      </Shell>
    )
  }

  if (!s) return null

  if (phase === 'over') {
    return (
      <Shell back="/gameroom/arcade" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee gr-pop" style={{ fontSize: 44 }}>Lot&apos;s full</h1>
          {newBest && <span className="gr-chip gr-pop" style={{ color: 'var(--gr-gold)' }}>New high score</span>}
          <div className="gr-card gr-card-pad gr-sol-stat w-full">
            <div><b className="gr-num">{s.score.toLocaleString()}</b><span>Score</span></div>
            <div><b className="gr-num">{s.lines}</b><span>Rows</span></div>
            <div><b className="gr-num">{s.level}</b><span>Level</span></div>
          </div>
          <p className="gr-muted text-sm">Best: {best.toLocaleString()}</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Rules</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={start}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  // ─── board gestures ───
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, sx: e.clientX, sy: e.clientY }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.abs(dx) >= STEP_PX) { act(x => shift(x, dx > 0 ? 1 : -1)); d.x += Math.sign(dx) * STEP_PX; d.moved = true }
    if (dy >= STEP_PX) { act(x => down(x, true)); d.y += STEP_PX; d.moved = true }
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const totalY = e.clientY - d.sy, totalX = e.clientX - d.sx
    const ms = performance.now() - d.t
    if (totalY > 60 && ms < 260 && Math.abs(totalY) > Math.abs(totalX) * 1.5) act(slam)
    else if (!d.moved && Math.abs(totalX) < 10 && Math.abs(totalY) < 10) act(x => rotate(x, 1))
  }

  // ─── what to draw ───
  const live = new Map<string, { k: ShapeId; spark: boolean }>()
  if (s.piece) cellsOf(s.piece).forEach(([x, y], i) => live.set(`${x},${y}`, { k: s.piece!.k, spark: i === s.piece!.spark }))
  const land = landing(s)
  const landSet = new Set(land && s.piece && land.y !== s.piece.y ? cellsOf(land).map(([x, y]) => `${x},${y}`) : [])
  const progress = s.lines % LINES_PER_LEVEL

  return (
    <Shell back="/gameroom/arcade" focus>
      <section className="gr-wrap pt-3 pb-6 grid gap-3" style={{ maxWidth: 460 }}>
        <div className="flex items-center justify-between font-bold">
          <span className="gr-num text-lg">{s.score.toLocaleString()}</span>
          <span className="gr-chip">Level {s.level}</span>
          <span className="text-sm gr-muted">{progress}/{LINES_PER_LEVEL} rows</span>
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Resume' : 'Pause'}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
        </div>

        <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 64px' }}>
          <div className="gr-arcade-screen gr-bd-lot" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = null }}
            role="application" aria-label="Block District lot. Tap to turn, drag to move, flick down to slam.">
            <div className="gr-bd-grid" style={{ gridTemplateColumns: `repeat(${s.w}, 1fr)` }}>
              {s.board.map((row, y) => row.map((cell, x) => {
                const key = `${x},${y}`
                const p = live.get(key)
                const c = p ?? cell
                const flashing = flash && (flash.rows.includes(y) || flash.cols.includes(x))
                return (
                  <span key={key} className="gr-bd-cell" data-k={c?.k} data-spark={(p ? p.spark : cell?.spark) || undefined}
                    data-land={!c && landSet.has(key) ? true : undefined} data-flash={flashing || undefined} data-live={p ? true : undefined}>
                    {(p ? p.spark : cell?.spark) && <Zap size={12} />}
                  </span>
                )
              }))}
            </div>
            {flash && flash.gain > 0 && (
              <div className="gr-bd-gain gr-pop" key={flash.id}>
                +{flash.gain.toLocaleString()}{flash.combo > 1 ? ` · combo x${flash.combo}` : ''}{flash.cols.length ? ' · spark!' : ''}
              </div>
            )}
            {paused && (
              <div className="gr-arcade-overlay"><button type="button" className="gr-btn gr-btn-go" onClick={() => setPaused(false)}><Play size={18} />Resume</button></div>
            )}
          </div>

          <div className="grid content-start gap-3 text-center">
            <div>
              <p className="text-[10px] font-black tracking-widest uppercase gr-muted mb-1">Next</p>
              <Mini k={s.next.k} spark={s.next.spark} />
            </div>
            <div>
              <p className="text-[10px] font-black tracking-widest uppercase gr-muted">Rows</p>
              <p className="gr-num font-bold">{s.lines}</p>
            </div>
            {s.combo > 1 && <div className="gr-pop" key={s.combo}><p className="text-[10px] font-black tracking-widest uppercase" style={{ color: 'var(--gr-gold)' }}>Combo</p><p className="gr-num font-bold">x{s.combo}</p></div>}
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          <button type="button" className="gr-btn gr-btn-soft gr-pad" aria-label="Left" onPointerDown={e => { e.preventDefault(); act(x => shift(x, -1)) }}><ChevronLeft size={26} /></button>
          <button type="button" className="gr-btn gr-btn-soft gr-pad" aria-label="Turn" onPointerDown={e => { e.preventDefault(); act(x => rotate(x, 1)) }}><RotateCw size={24} /></button>
          <button type="button" className="gr-btn gr-btn-soft gr-pad" aria-label="Right" onPointerDown={e => { e.preventDefault(); act(x => shift(x, 1)) }}><ChevronRight size={26} /></button>
          <button type="button" className="gr-btn gr-btn-soft gr-pad" aria-label="Down" onPointerDown={e => { e.preventDefault(); act(x => down(x, true)) }}><ChevronDown size={26} /></button>
          <button type="button" className="gr-btn gr-btn-go gr-pad" aria-label="Slam" onPointerDown={e => { e.preventDefault(); act(slam) }}><ArrowDownToLine size={24} /></button>
        </div>
      </section>
    </Shell>
  )
}

function Mini({ k, spark }: { k: ShapeId; spark: number }) {
  const cells = shapeCells(k, 0)
  const w = Math.max(...cells.map(c => c[0])) + 1
  const h = Math.max(...cells.map(c => c[1])) + 1
  return (
    <div className="gr-bd-mini" style={{ gridTemplateColumns: `repeat(${w}, 14px)`, gridTemplateRows: `repeat(${h}, 14px)` }}>
      {cells.map(([x, y], i) => (
        <span key={i} className="gr-bd-cell" data-k={k} data-spark={i === spark || undefined} style={{ gridColumn: x + 1, gridRow: y + 1 }} />
      ))}
    </div>
  )
}
