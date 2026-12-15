'use client'

// Solitaire (Klondike): tap a card and it goes to its best spot. When a card
// could go to more than one column it lifts up and the columns light; tap the
// one you want. Undo is unlimited, hints point at the most useful move, and
// once every card is turned the table can finish itself.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Lightbulb, RotateCcw, Settings2, Shuffle, Undo2, Wand2 } from 'lucide-react'
import { SUITS } from '@/lib/gameroom/games/cards'
import {
  apply, canFinish, deal, drawStock, finishSteps, hint, legal, stuck, targetsFor, timeBonus,
  type Dst, type DrawCount, type SolMove, type SolState, type Src,
} from '@/lib/gameroom/games/solitaire'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { CardSlot, PlayingCard, SuitMark } from './Cards'
import { countPlay, useSound } from './guest'

const STATS_KEY = 'gr-sol'
const UNDO_MAX = 300
interface SolStats { best: number; fast: number; wins: number }
const EMPTY_STATS: SolStats = { best: 0, fast: 0, wins: 0 }

function readStats(draw: DrawCount): SolStats {
  try { return { ...EMPTY_STATS, ...(JSON.parse(localStorage.getItem(STATS_KEY) || '{}')?.[`d${draw}`] || {}) } } catch { return EMPTY_STATS }
}
function writeStats(draw: DrawCount, st: SolStats) {
  try {
    const all = JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}
    all[`d${draw}`] = st
    localStorage.setItem(STATS_KEY, JSON.stringify(all))
  } catch {}
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
const sameSrc = (a: Src | null, b: Src) => !!a && JSON.stringify(a) === JSON.stringify(b)

interface Final { score: number; bonus: number; secs: number; moves: number; newBest: boolean; newFast: boolean }

export function SolitaireGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'won'>('setup')
  const [draw, setDraw] = useState<DrawCount>(1)
  const [stats, setStats] = useState<SolStats>(EMPTY_STATS)
  const [s, setS] = useState<SolState | null>(null)
  const [history, setHistory] = useState<SolState[]>([])
  const [sel, setSel] = useState<Src | null>(null)
  const [tip, setTip] = useState<SolMove | 'draw' | null>(null)
  const [note, setNote] = useState('')
  const [wiggle, setWiggle] = useState('')
  const [started, setStarted] = useState(0)
  const [now, setNow] = useState(0)
  const [finishing, setFinishing] = useState(false)
  const [final, setFinal] = useState<Final | null>(null)
  const dealId = useRef(0)

  useEffect(() => setStats(readStats(draw)), [draw])

  const start = () => {
    dealId.current++
    setS(deal(Math.random, draw))
    setHistory([]); setSel(null); setTip(null); setNote(''); setFinal(null)
    setStarted(0); setNow(0); setFinishing(false)
    setPhase('play')
    countPlay(game.id, 'plays')
  }

  // The clock starts on the first move.
  useEffect(() => {
    if (phase !== 'play' || !started) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [phase, started])
  const secs = started ? Math.max(0, Math.floor((now - started) / 1000)) : 0

  // Hints fade after a moment.
  useEffect(() => {
    if (!tip) return
    const t = setTimeout(() => setTip(null), 2200)
    return () => clearTimeout(t)
  }, [tip])

  // Won
  useEffect(() => {
    if (phase !== 'play' || !s?.won) return
    const used = started ? Math.max(1, Math.round((Date.now() - started) / 1000)) : 1
    const bonus = timeBonus(used)
    const score = s.score + bonus
    const old = readStats(draw)
    const next: SolStats = { wins: old.wins + 1, best: Math.max(old.best, score), fast: old.fast ? Math.min(old.fast, used) : used }
    writeStats(draw, next)
    setStats(next)
    setFinal({ score, bonus, secs: used, moves: s.moves, newBest: score > old.best, newFast: !old.fast || used < old.fast })
    setFinishing(false)
    sfx('win')
    countPlay(game.id, 'finishes')
    const t = setTimeout(() => setPhase('won'), 900)
    return () => clearTimeout(t)
  }, [s?.won]) // eslint-disable-line react-hooks/exhaustive-deps

  const finishable = useMemo(() => !!s && !finishing && canFinish(s), [s, finishing])
  const isStuck = useMemo(() => !!s && !s.won && stuck(s), [s])

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/cards">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <div className="gr-field">
            <span className="gr-label">Deal from the stock</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={draw === 1} onClick={() => setDraw(1)}>Draw 1</button>
              <button type="button" aria-pressed={draw === 3} onClick={() => setDraw(3)}>Draw 3</button>
            </div>
            <p className="gr-hint">{draw === 1 ? 'One card at a time. Easier. Turning the deck over costs 20 points.' : 'Three at a time, only the top one plays. The classic challenge.'}</p>
          </div>
          <div className="gr-card gr-card-pad gr-sol-stat">
            <div><b className="gr-num">{stats.wins}</b><span>Wins</span></div>
            <div><b className="gr-num">{stats.best || '0'}</b><span>Best score</span></div>
            <div><b className="gr-num">{stats.fast ? clock(stats.fast) : '0:00'}</b><span>Fastest</span></div>
          </div>
          <p className="gr-hint">Tap a card to send it to its best spot. Tap the stock to deal. Build columns down in alternating colors and send every suit home from ace to king.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Deal</button>
        </section>
      </Shell>
    )
  }

  if (!s) return null

  if (phase === 'won' && final) {
    return (
      <Shell back="/gameroom/cards" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <p className="gr-eyebrow">Draw {draw}</p>
          <h1 className="gr-marquee gr-pop" style={{ fontSize: 44 }}>Solved</h1>
          {(final.newBest || final.newFast) && <span className="gr-chip gr-pop" style={{ color: 'var(--gr-gold)' }}>{final.newBest && final.newFast ? 'New best score and time' : final.newBest ? 'New best score' : 'New fastest time'}</span>}
          <div className="gr-card gr-card-pad gr-sol-stat w-full">
            <div><b className="gr-num">{final.score}</b><span>Score</span></div>
            <div><b className="gr-num">{clock(final.secs)}</b><span>Time</span></div>
            <div><b className="gr-num">{final.moves}</b><span>Moves</span></div>
          </div>
          <p className="gr-muted text-sm">Includes a {final.bonus} point speed bonus. Best: {stats.best}, fastest {clock(stats.fast)}, {stats.wins} {stats.wins === 1 ? 'win' : 'wins'}.</p>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
            <button type="button" className="gr-btn gr-btn-go" onClick={start}><Shuffle size={18} />New deal</button>
          </div>
          <EndLinks />
        </section>
      </Shell>
    )
  }

  // ─── moves ───
  const commit = (next: SolState) => {
    setHistory(h => [...h.slice(-(UNDO_MAX - 1)), s])
    setS(next)
    setSel(null); setTip(null); setNote('')
    if (!started) setStarted(Date.now())
  }
  const shake = (key: string) => { setWiggle(key); sfx('wrong'); setTimeout(() => setWiggle(w => (w === key ? '' : w)), 520) }
  const move = (src: Src, dst: Dst) => { commit(apply(s, { src, dst })); sfx(dst.pile === 'found' ? 'right' : 'tap') }

  /** A card was tapped with nothing selected: send it to its best spot. */
  const autoFrom = (src: Src, key: string) => {
    const targets = targetsFor(s, src)
    if (!targets.length) return shake(key)
    if (targets[0].pile === 'found' || targets.length === 1) return move(src, targets[0])
    setSel(src); setTip(null)
    sfx('tap')
  }
  /** Something is lifted: try dropping it here. */
  const dropOn = (dst: Dst, key: string) => {
    if (!sel) return
    if (legal(s, { src: sel, dst })) move(sel, dst)
    else { setSel(null); shake(key) }
  }

  const busy = finishing || s.won
  const tapStock = () => {
    if (busy || (!s.stock.length && !s.waste.length)) return
    commit(drawStock(s)); sfx(s.stock.length ? 'tap' : 'drop')
  }
  const tapWaste = () => {
    if (busy || !s.waste.length) return
    if (sel) setSel(null)
    autoFrom({ pile: 'waste' }, 'waste')
  }
  const tapFound = (f: number) => {
    if (busy) return
    if (sel) return dropOn({ pile: 'found' }, `f${f}`)
    if (s.found[f].length) autoFrom({ pile: 'found', f }, `f${f}`)
  }
  const tapCard = (col: number, at: number) => {
    if (busy) return
    const src: Src = { pile: 'tab', col, at }
    if (sel) {
      if (sameSrc(sel, src)) return setSel(null)
      if (sel.pile === 'tab' && sel.col === col) { setSel(null); return autoFrom(src, `${col}-${at}`) }
      return dropOn({ pile: 'tab', col }, `${col}-${at}`)
    }
    autoFrom(src, `${col}-${at}`)
  }
  const tapEmpty = (col: number) => { if (!busy && sel) dropOn({ pile: 'tab', col }, `${col}-e`) }

  const undo = () => {
    if (!history.length || busy) return
    setS(history[history.length - 1])
    setHistory(h => h.slice(0, -1))
    setSel(null); setTip(null); setNote('')
    sfx('tap')
  }
  const askHint = () => {
    if (busy) return
    setSel(null)
    const h = hint(s)
    if (!h) { setNote('No moves left. Undo a few or start a new deal.'); return }
    setTip(h); setNote(h === 'draw' ? 'Deal from the stock.' : '')
  }
  const autoFinish = () => {
    const steps = finishSteps(s)
    if (!steps) return
    setHistory(h => [...h.slice(-(UNDO_MAX - 1)), s])
    setFinishing(true); setSel(null); setTip(null)
    const id = dealId.current
    steps.forEach((st, i) => setTimeout(() => { if (dealId.current === id) setS(st) }, 70 * (i + 1)))
  }

  // ─── what lights up ───
  const targets = sel ? targetsFor(s, sel) : []
  const targetCols = new Set(targets.flatMap(t => (t.pile === 'tab' ? [t.col] : [])))
  const foundTarget = targets.some(t => t.pile === 'found')
  const tipSrc = tip && tip !== 'draw' ? tip.src : null
  const tipDst = tip && tip !== 'draw' ? tip.dst : null
  const isTipSrc = (src: Src) => sameSrc(tipSrc, src)
  const cardOf = (src: Src | null) => !src ? null : src.pile === 'waste' ? s.waste[s.waste.length - 1] : src.pile === 'tab' ? s.tab[src.col].up[src.at] : null
  const wasteShown = s.waste.slice(draw === 3 ? -3 : -1)

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-wrap pt-3 pb-8 grid gap-3" style={{ maxWidth: 620 }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-4 text-sm font-bold">
            <span><span className="gr-muted">Score </span><span className="gr-num">{s.score}</span></span>
            <span><span className="gr-muted">Moves </span><span className="gr-num">{s.moves}</span></span>
            <span><span className="gr-muted">Time </span><span className="gr-num">{clock(secs)}</span></span>
          </div>
          <span className="gr-chip">Draw {draw}</span>
        </div>

        <div className="gr-felt grid gap-4">
          {/* stock, waste, foundations */}
          <div className="gr-sol-row">
            <button type="button" className="gr-pc-btn" onClick={tapStock} aria-label={s.stock.length ? `Stock, ${s.stock.length} cards. Deal` : s.waste.length ? 'Turn the waste back over' : 'Stock is empty'}>
              {s.stock.length
                ? <PlayingCard down hint={tip === 'draw'} />
                : <CardSlot active={tip === 'draw'}>{s.waste.length ? <RotateCcw /> : undefined}</CardSlot>}
            </button>
            <div className="gr-sol-waste">
              <div style={{ width: 'calc(50% - 2px)' }}><CardSlot className={wasteShown.length ? 'invisible' : ''} /></div>
              {wasteShown.map((card, i) => {
                const topCard = i === wasteShown.length - 1
                return (
                  <button key={`${card.rank}${card.suit}`} type="button" className={`gr-pc-btn gr-sol-fan ${topCard && wiggle === 'waste' ? 'gr-wiggle' : ''}`}
                    style={{ left: `${i * 16}%`, width: 'calc(50% - 2px)' }} disabled={!topCard} onClick={tapWaste} aria-label={topCard ? undefined : 'Covered card'}>
                    <PlayingCard card={card} selected={topCard && sel?.pile === 'waste'} hint={topCard && isTipSrc({ pile: 'waste' })} deal={topCard ? 0 : undefined} />
                  </button>
                )
              })}
            </div>
            {SUITS.map((suit, f) => {
              const pile = s.found[f]
              const topCard = pile[pile.length - 1]
              const lit = (foundTarget && cardOf(sel)?.suit === suit) || (tipDst?.pile === 'found' && cardOf(tipSrc)?.suit === suit)
              return (
                <button key={suit} type="button" className={`gr-pc-btn ${wiggle === `f${f}` ? 'gr-wiggle' : ''}`} onClick={() => tapFound(f)} aria-label={topCard ? `Foundation, up to ${topCard.rank}` : 'Empty foundation'}>
                  {topCard
                    ? <PlayingCard key={pile.length} card={topCard} live={!!lit} deal={0} />
                    : <CardSlot active={!!lit}><SuitMark suit={suit} /></CardSlot>}
                </button>
              )
            })}
          </div>

          {/* tableau */}
          <div className="gr-sol-tab">
            {s.tab.map((col, ci) => {
              const step = col.up.length > 9 ? 24 : 32
              const height = col.down.length * 10 + Math.max(0, col.up.length - 1) * step + 140
              const lit = targetCols.has(ci) || (tipDst?.pile === 'tab' && tipDst.col === ci)
              return (
                <div key={ci} className="gr-sol-col" data-target={lit || undefined}>
                  <div style={{ height: `${height}cqw` }} />
                  {!col.down.length && !col.up.length && (
                    <button type="button" className={`gr-pc-btn gr-sol-at ${wiggle === `${ci}-e` ? 'gr-wiggle' : ''}`} style={{ top: 0 }} onClick={() => tapEmpty(ci)} aria-label="Empty column">
                      <CardSlot label="K" active={lit} />
                    </button>
                  )}
                  {col.down.map((card, i) => (
                    <span key={`d${card.rank}${card.suit}`} className="gr-sol-at" style={{ top: `${i * 10}cqw` }}><PlayingCard down /></span>
                  ))}
                  {col.up.map((card, i) => {
                    const lifted = sel?.pile === 'tab' && sel.col === ci && i >= sel.at
                    const hinted = !!tipSrc && tipSrc.pile === 'tab' && tipSrc.col === ci && i >= tipSrc.at
                    return (
                      <button key={`${card.rank}${card.suit}`} type="button"
                        className={`gr-pc-btn gr-sol-at ${wiggle === `${ci}-${i}` ? 'gr-wiggle' : ''}`}
                        style={{ top: `${col.down.length * 10 + i * step}cqw` }}
                        onClick={() => tapCard(ci, i)}>
                        <PlayingCard card={card} selected={lifted} hint={hinted} />
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>

        {note && <p className="text-center font-bold" role="status" style={{ color: 'var(--gr-gold)' }}>{note}</p>}
        {isStuck && !note && <p className="text-center font-bold" role="status" style={{ color: 'var(--gr-gold)' }}>No more moves. Undo a few or start a new deal.</p>}

        {finishable && (
          <button type="button" className="gr-btn gr-btn-go gr-pop" onClick={autoFinish}><Wand2 size={18} />Finish it for me</button>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className="gr-btn gr-btn-soft" onClick={undo} disabled={!history.length || busy}><Undo2 size={18} />Undo</button>
          <button type="button" className="gr-btn gr-btn-soft" onClick={askHint} disabled={busy}><Lightbulb size={18} />Hint</button>
          <button type="button" className="gr-btn gr-btn-line" onClick={start} disabled={finishing}><Shuffle size={18} />New</button>
        </div>
      </section>
    </Shell>
  )
}
