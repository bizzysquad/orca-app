'use client'

// Blackjack against the dealer with a stack of points. Points only, never money.

import { useEffect, useState } from 'react'
import { LogOut, RotateCcw, Trophy } from 'lucide-react'
import {
  BJ_BETS, BJ_START, bjBroke, bjDeal, bjDouble, bjHit, bjMoves, bjSplit, bjStand, handValue, isBlackjack, newBlackjack,
  type BjHand, type BjOutcome, type BjState,
} from '@/lib/gameroom/games/blackjack'
import type { Card } from '@/lib/gameroom/games/cards'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro } from './Common'
import { PlayingCard } from './Cards'
import { countPlay, useSound } from './guest'

const OUTCOME: Record<BjOutcome, string> = { blackjack: 'Blackjack', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust' }

function total(cards: Card[]) {
  const v = handValue(cards)
  return v.soft && v.total < 21 ? `${v.total - 10} or ${v.total}` : String(v.total)
}

export function BlackjackGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'over'>('setup')
  const [s, setS] = useState<BjState>(() => newBlackjack(Math.random))
  const [bet, setBet] = useState<number>(25)

  const start = () => {
    setS(newBlackjack(Math.random))
    setPhase('play')
    countPlay(game.id, 'plays')
  }
  const end = () => { setPhase('over'); countPlay(game.id, 'finishes') }

  // Round over: sound, and end the session when the stack is gone.
  useEffect(() => {
    if (phase !== 'play' || s.phase !== 'done') return
    sfx(s.net > 0 ? 'win' : s.net < 0 ? 'lose' : 'draw')
    if (bjBroke(s)) { const t = setTimeout(end, 1600); return () => clearTimeout(t) }
  }, [s.phase, s.rounds]) // eslint-disable-line react-hooks/exhaustive-deps

  const deal = () => {
    const next = bjDeal(s, Math.min(bet, s.stack), Math.random)
    if (next) { sfx('tap'); setS(next) }
  }
  const move = (fn: (x: BjState) => BjState) => { sfx('tap'); setS(fn(s)) }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/cards">
        <section className="gr-narrow pt-8 grid gap-6">
          <GameIntro game={game} />
          <details className="gr-card gr-card-pad" open>
            <summary className="font-bold cursor-pointer">House rules</summary>
            <ul className="grid gap-1 mt-3 text-sm gr-muted">
              <li>Get closer to 21 than the dealer without going over.</li>
              <li>Blackjack pays 3 to 2. Other wins pay even money.</li>
              <li>Dealer stands on all 17s.</li>
              <li>Double down on any first two cards. Split a pair once.</li>
              <li>You start with {BJ_START.toLocaleString()} points.</li>
            </ul>
          </details>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={start}>Take a seat</button>
        </section>
      </Shell>
    )
  }

  if (phase === 'over') {
    const net = s.stack - BJ_START
    return (
      <Shell back="/gameroom/cards" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Trophy size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 38 }}>{bjBroke(s) ? 'Tapped out' : net > 0 ? 'You beat the house' : 'You walked away'}</h1>
          <div className="gr-card w-full text-left">
            {[['Final stack', s.stack], ['Best stack', s.best], ['Hands played', s.rounds]].map(([k, v], i) => (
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

  const playing = s.phase === 'player'
  const m = bjMoves(s)
  const dealerShown = playing ? s.dealer.slice(0, 1) : s.dealer

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-narrow pt-4 grid gap-4">
        <div className="flex justify-between items-center gr-card px-4 py-3">
          <span className="font-bold">Stack</span>
          <span className="gr-num font-black" style={{ fontSize: 22 }}>{s.stack.toLocaleString()}</span>
        </div>

        <div className="gr-felt grid gap-5 py-5">
          {s.dealer.length > 0 ? (
            <>
              <div className="grid gap-2 justify-items-center">
                <p className="gr-eyebrow">Dealer {dealerShown.length ? `· ${total(dealerShown)}` : ''}</p>
                <div className="gr-bj-row">
                  {s.dealer.map((c, i) => <PlayingCard key={i} card={c} down={playing && i === 1} deal={i * 90} />)}
                </div>
              </div>
              <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${s.hands.length}, minmax(0, 1fr))` }}>
                {s.hands.map((h, i) => <HandView key={i} hand={h} active={playing && i === s.active && s.hands.length > 1} />)}
              </div>
            </>
          ) : <p className="text-center gr-muted py-10">Pick your points and deal.</p>}
          {s.phase === 'done' && (
            <p className="font-black text-center gr-pop" role="status" style={{ fontSize: 22, color: s.net > 0 ? 'var(--gr-good)' : s.net < 0 ? 'var(--gr-red)' : 'var(--gr-text)' }}>
              {isBlackjack(s.dealer) ? 'Dealer blackjack. ' : ''}{s.net > 0 ? `You win ${s.net}` : s.net < 0 ? `You lose ${-s.net}` : 'Push'}
            </p>
          )}
        </div>

        {playing ? (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="gr-btn gr-btn-go" onClick={() => move(bjHit)} autoFocus>Hit</button>
            <button type="button" className="gr-btn gr-btn-line" onClick={() => move(bjStand)}>Stand</button>
            <button type="button" className="gr-btn gr-btn-soft" disabled={!m.double} onClick={() => move(bjDouble)}>Double</button>
            <button type="button" className="gr-btn gr-btn-soft" disabled={!m.split} onClick={() => move(bjSplit)}>Split</button>
          </div>
        ) : (
          <>
            <div className="gr-field">
              <span className="gr-label">Points</span>
              <div className="gr-seg">
                {BJ_BETS.map(n => <button key={n} type="button" aria-pressed={bet === n} disabled={n > s.stack} onClick={() => setBet(n)}>{n}</button>)}
              </div>
            </div>
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" style={{ minHeight: 60 }} disabled={s.stack <= 0} onClick={deal} autoFocus>Deal for {Math.min(bet, s.stack)}</button>
            <button type="button" className="gr-btn gr-btn-line gr-btn-block" onClick={end}><LogOut size={18} />Walk away with {s.stack.toLocaleString()}</button>
          </>
        )}
      </section>
    </Shell>
  )
}

function HandView({ hand, active }: { hand: BjHand; active: boolean }) {
  return (
    <div className="grid gap-2 justify-items-center rounded-2xl py-2" style={{ boxShadow: active ? '0 0 0 1.5px var(--gr-cream)' : undefined }}>
      <div className="gr-bj-row">
        {hand.cards.map((c, i) => <PlayingCard key={i} card={c} deal={i * 90} />)}
      </div>
      <p className="text-sm font-bold">
        {total(hand.cards)}
        <span className="gr-muted"> · {hand.bet}{hand.doubled ? ' doubled' : ''}</span>
        {hand.outcome && <span style={{ color: hand.outcome === 'win' || hand.outcome === 'blackjack' ? 'var(--gr-good)' : hand.outcome === 'push' ? 'var(--gr-text)' : 'var(--gr-red)' }}> · {OUTCOME[hand.outcome]}</span>}
      </p>
    </div>
  )
}
