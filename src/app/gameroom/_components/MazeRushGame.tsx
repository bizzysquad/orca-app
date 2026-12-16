'use client'

// Maze Rush: drawn on a canvas, run by the pure engine in lib/gameroom/games.
// Steer by swiping anywhere on the maze, with the pad under it, or with the
// arrow keys. The game pauses itself when the phone leaves the page.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Heart, Pause, Play, RotateCcw, Settings2 } from 'lucide-react'
import {
  levelRules, multiplier, newLevel, nextLevel, steer, tick, type Bot, type Dir, type MazeState, type Mover,
} from '@/lib/gameroom/games/mazerush'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { countPlay, readBest, saveBest, useSound } from './guest'

const BEST_KEY = 'maze-rush:solo'
const BOT_COLOR: Record<Bot['kind'], string> = { fuzz: '#ff3049', glitch: '#3fd0ff', feedback: '#b38cff' }
const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
}

interface Hud { score: number; level: number; lives: number; mult: number; mode: MazeState['mode']; stun: boolean }

export function MazeRushGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'over'>('setup')
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [hud, setHud] = useState<Hud>({ score: 0, level: 1, lives: 3, mult: 1, mode: 'play', stun: false })
  const [paused, setPaused] = useState(false)
  const st = useRef<MazeState | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const pausedRef = useRef(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => setBest(readBest(BEST_KEY)), [])
  useEffect(() => { pausedRef.current = paused }, [paused])

  const start = () => {
    st.current = newLevel(1, (Math.random() * 2 ** 31) >>> 0)
    setPaused(false); setNewBest(false)
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  const go = useCallback((d: Dir) => { if (st.current) st.current = steer(st.current, d) }, [])

  // Game loop
  useEffect(() => {
    if (phase !== 'play') return
    let raf = 0
    let last = performance.now()
    let prevHud = ''
    let prev = st.current
    const frame = (now: number) => {
      const dt = now - last
      last = now
      let s = st.current
      if (s && !pausedRef.current) {
        s = tick(s, dt)
        // Sounds from what changed this frame
        if (prev) {
          if (s.mode === 'caught' && prev.mode === 'play') sfx('lose')
          else if (s.mode === 'over' && prev.mode !== 'over') sfx('lose')
          else if (s.mode === 'clear' && prev.mode !== 'clear') sfx('win')
          else if (s.stun > prev.stun + 1000) sfx('go')
          else if (s.score >= prev.score + 200 && s.stun > 0) sfx('right')
          else if (s.notesLeft < prev.notesLeft && s.notesLeft % 6 === 0) sfx('tick')
        }
        st.current = s
        prev = s
      }
      if (s) {
        draw(canvas.current, s, now)
        const h: Hud = { score: s.score, level: s.level, lives: s.lives, mult: multiplier(s.chain), mode: s.mode, stun: s.stun > 0 }
        const key = JSON.stringify(h)
        if (key !== prevHud) { prevHud = key; setHud(h) }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [phase, sfx])

  // Pause when the phone leaves the page.
  useEffect(() => {
    if (phase !== 'play') return
    const onHide = () => { if (document.hidden) setPaused(true) }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [phase])

  // Keyboard
  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      const d = KEYS[e.key]
      if (d) { e.preventDefault(); go(d) }
      if (e.key === 'p' || e.key === 'Escape') setPaused(p => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, go])

  // Level cleared: next maze after a beat. Game over: save the score.
  useEffect(() => {
    if (phase !== 'play') return
    if (hud.mode === 'clear') {
      const t = setTimeout(() => { if (st.current) st.current = nextLevel(st.current) }, 1600)
      return () => clearTimeout(t)
    }
    if (hud.mode === 'over') {
      const nb = saveBest(BEST_KEY, hud.score)
      setNewBest(nb)
      if (nb) setBest(hud.score)
      countPlay(game.id, 'finishes')
      const t = setTimeout(() => setPhase('over'), 1300)
      return () => clearTimeout(t)
    }
  }, [hud.mode]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/arcade">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <div className="gr-card gr-card-pad grid gap-2 text-sm">
            <p><b style={{ color: 'var(--gr-gold)' }}>Notes</b> score 10. Grab them back to back and the chain multiplier climbs to x4.</p>
            <p><b style={{ color: 'var(--gr-red)' }}>Bass Drop</b> pads in the corners stun the Static bots. Run into a stunned bot to bust it for 200, then 400, 800.</p>
            <p><b>The bots:</b> <span style={{ color: BOT_COLOR.fuzz }}>Fuzz</span> chases you, <span style={{ color: BOT_COLOR.glitch }}>Glitch</span> cuts you off, <span style={{ color: BOT_COLOR.feedback }}>Feedback</span> is unpredictable up close.</p>
            <p className="gr-muted">Swipe on the maze, use the pad, or the arrow keys. Every level is a brand new maze. Extra life every 10,000.</p>
          </div>
          {best > 0 && <p className="gr-hint">Your best: {best.toLocaleString()}</p>}
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Start</button>
        </section>
      </Shell>
    )
  }

  if (phase === 'over') {
    return (
      <Shell back="/gameroom/arcade" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee gr-pop" style={{ fontSize: 44 }}>Game over</h1>
          {newBest && <span className="gr-chip gr-pop" style={{ color: 'var(--gr-gold)' }}>New high score</span>}
          <div className="gr-card gr-card-pad gr-sol-stat w-full">
            <div><b className="gr-num">{hud.score.toLocaleString()}</b><span>Score</span></div>
            <div><b className="gr-num">{hud.level}</b><span>Level</span></div>
            <div><b className="gr-num">{best.toLocaleString()}</b><span>Best</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Rules</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={start}><RotateCcw size={18} />Again</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  const onDown = (e: React.PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY } }
  const onMove = (e: React.PointerEvent) => {
    const o = swipe.current
    if (!o) return
    const dx = e.clientX - o.x, dy = e.clientY - o.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
    swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onUp = () => { swipe.current = null }
  const pad = (d: Dir, Icon: typeof ChevronUp) => (
    <button type="button" className="gr-btn gr-btn-soft gr-pad" aria-label={d} onPointerDown={e => { e.preventDefault(); go(d) }}><Icon size={28} /></button>
  )

  return (
    <Shell back="/gameroom/arcade" focus>
      <section className="gr-wrap pt-3 pb-6 grid gap-3 justify-items-center" style={{ maxWidth: 520 }}>
        <div className="flex items-center justify-between w-full font-bold">
          <span className="gr-num text-lg">{hud.score.toLocaleString()}</span>
          <span className="gr-chip">Level {hud.level}</span>
          {hud.mult > 1 && <span className="gr-chip gr-pop" key={hud.mult} style={{ color: 'var(--gr-gold)' }}>x{hud.mult}</span>}
          <span className="flex gap-1" aria-label={`${hud.lives} lives`}>{Array.from({ length: Math.min(hud.lives, 5) }, (_, i) => <Heart key={i} size={16} fill="var(--gr-red)" color="var(--gr-red)" />)}</span>
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Resume' : 'Pause'}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
        </div>
        <div className="gr-arcade-screen" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <canvas ref={canvas} width={19 * 24} height={21 * 24} className="gr-maze-canvas" aria-label="Maze" role="img" />
          {(paused || hud.mode === 'clear' || hud.mode === 'caught' || hud.mode === 'over') && (
            <div className="gr-arcade-overlay">
              {paused ? (
                <button type="button" className="gr-btn gr-btn-go" onClick={() => setPaused(false)}><Play size={18} />Resume</button>
              ) : (
                <p className="gr-marquee gr-pop" style={{ fontSize: 34 }}>
                  {hud.mode === 'clear' ? `Level ${hud.level} cleared` : hud.mode === 'over' ? 'Game over' : 'Caught'}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="gr-dpad">
          <span />{pad('up', ChevronUp)}<span />
          {pad('left', ChevronLeft)}{pad('down', ChevronDown)}{pad('right', ChevronRight)}
        </div>
        {hud.stun && <p className="text-sm font-black tracking-widest uppercase" style={{ color: 'var(--gr-red)' }}>Bass drop! Bust the bots</p>}
      </section>
    </Shell>
  )
}

// ─── drawing ──────────────────────────────────────────────────────────────

function at(m: Mover, stepMs: number): [number, number] {
  const f = Math.min(1, m.acc / stepMs)
  // Draw between the last tile and the current one, catching up as time banks.
  const k = m.x === m.px && m.y === m.py ? 1 : Math.min(1, 0.35 + f)
  return [m.px + (m.x - m.px) * k, m.py + (m.y - m.py) * k]
}

function draw(c: HTMLCanvasElement | null, s: MazeState, now: number) {
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return
  const ts = c.width / s.w
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#0b0706'
  ctx.fillRect(0, 0, c.width, c.height)

  // Walls: deep red bricks with a gold edge where they meet the path.
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!s.grid[y][x]) continue
    ctx.fillStyle = '#2b0b10'
    ctx.fillRect(x * ts, y * ts, ts, ts)
    ctx.strokeStyle = 'rgba(244, 192, 90, 0.5)'
    ctx.lineWidth = 2
    ctx.beginPath()
    if (y > 0 && !s.grid[y - 1][x]) { ctx.moveTo(x * ts, y * ts + 1); ctx.lineTo(x * ts + ts, y * ts + 1) }
    if (y < s.h - 1 && !s.grid[y + 1][x]) { ctx.moveTo(x * ts, y * ts + ts - 1); ctx.lineTo(x * ts + ts, y * ts + ts - 1) }
    if (x > 0 && !s.grid[y][x - 1]) { ctx.moveTo(x * ts + 1, y * ts); ctx.lineTo(x * ts + 1, y * ts + ts) }
    if (x < s.w - 1 && !s.grid[y][x + 1]) { ctx.moveTo(x * ts + ts - 1, y * ts); ctx.lineTo(x * ts + ts - 1, y * ts + ts) }
    ctx.stroke()
  }

  // Notes and pads
  const pulse = 0.5 + 0.5 * Math.sin(now / 180)
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const it = s.items[y][x]
    const cx = x * ts + ts / 2, cy = y * ts + ts / 2
    if (it === 'note') {
      ctx.fillStyle = '#f4c05a'
      ctx.beginPath(); ctx.ellipse(cx - ts * 0.06, cy + ts * 0.1, ts * 0.1, ts * 0.075, -0.4, 0, Math.PI * 2); ctx.fill()
      ctx.fillRect(cx + ts * 0.02, cy - ts * 0.2, ts * 0.04, ts * 0.3)
    } else if (it === 'drop') {
      ctx.strokeStyle = '#ff3049'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(cx, cy, ts * (0.22 + 0.1 * pulse), 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = '#ff3049'
      ctx.beginPath(); ctx.arc(cx, cy, ts * 0.14, 0, Math.PI * 2); ctx.fill()
    }
  }

  const rules = levelRules(s.level)
  // Bots: static blocks with eyes. Stunned ones flicker grey.
  for (const b of s.bots) {
    const [bx, by] = at(b, s.stun ? rules.botMs * 1.7 : rules.botMs)
    const cx = bx * ts + ts / 2, cy = by * ts + ts / 2
    const r = ts * 0.4
    const stunned = s.stun > 0 && b.wait <= 0
    const blink = stunned && s.stun < 1500 && Math.floor(now / 140) % 2 === 0
    ctx.fillStyle = stunned ? (blink ? '#fbf6ee' : '#5d6a7a') : BOT_COLOR[b.kind]
    ctx.globalAlpha = b.wait > 0 ? 0.55 : 1
    ctx.beginPath(); ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.45); ctx.fill()
    // Static lines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'
    for (let i = 0; i < 3; i++) {
      const yy = cy - r + ((now / 40 + i * 9 + b.x * 3) % (r * 2))
      ctx.fillRect(cx - r + 2, yy, r * 2 - 4, 1.5)
    }
    // Eyes look where it is going
    const dx = b.dir === 'left' ? -1 : b.dir === 'right' ? 1 : 0, dy = b.dir === 'up' ? -1 : b.dir === 'down' ? 1 : 0
    ctx.fillStyle = '#fff'
    for (const sx of [-1, 1]) {
      ctx.fillRect(cx + sx * r * 0.42 - r * 0.18 + dx * r * 0.12, cy - r * 0.22 + dy * r * 0.12, r * 0.36, r * 0.36)
      if (!stunned) { ctx.fillStyle = '#0b0706'; ctx.fillRect(cx + sx * r * 0.42 - r * 0.08 + dx * r * 0.2, cy - r * 0.12 + dy * r * 0.2, r * 0.16, r * 0.16); ctx.fillStyle = '#fff' }
    }
    ctx.globalAlpha = 1
  }

  // The record: vinyl with grooves, a gold label and a spinning shine.
  const [px, py] = at(s.player, rules.playerMs)
  const cx = px * ts + ts / 2, cy = py * ts + ts / 2
  const r = ts * 0.44
  const hit = s.mode === 'caught' || s.mode === 'over'
  ctx.save()
  ctx.translate(cx, cy)
  if (hit) ctx.scale(1 - Math.min(1, (1400 - s.pause) / 1400) * 0.6, 1 - Math.min(1, (1400 - s.pause) / 1400) * 0.6)
  ctx.fillStyle = '#121010'
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.lineWidth = 1
  for (const k of [0.82, 0.66]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.stroke() }
  ctx.fillStyle = s.stun > 0 ? '#ff3049' : '#f4c05a'
  ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#121010'
  ctx.beginPath(); ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2); ctx.fill()
  const a = now / 160
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, a, a + 0.7); ctx.stroke()
  ctx.restore()
}

