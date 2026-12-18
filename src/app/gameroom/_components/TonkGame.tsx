'use client'

// Tonk against one to three computer players or Pass & Play for two to four.
// In Pass & Play the phone hides hands between turns. Points only.

import { useEffect, useMemo, useState } from 'react'
import { Cpu, RotateCcw, Settings2, Users } from 'lucide-react'
import { cardName, rankLabel, type Card } from '@/lib/gameroom/games/cards'
import {
  botTonk, discardTonk, drawTonk, dropTonk, fits, handTotal, hitTonk, isSpread, newTonkHand, nextTonkHand, spreadTonk, takeTonk, tonkTop,
  type TonkLevel, type TonkState,
} from '@/lib/gameroom/games/tonk'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro, Handoff } from './Common'
import { PlayingCard } from './Cards'
import { countPlay, useNickname, useSound } from './guest'

const BOTS = ['Remy', 'Jules', 'Sky']
const BOT_MS = 800
const HOW: Record<string, string> = {
  deal: 'Tonk on the deal',
  tonk: 'Tonked out',
  drop: 'dropped low',
  caught: 'caught the drop',
  stock: 'held the low hand',
}

export function TonkGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'handoff'>('setup')
  const [mode, setMode] = useState<'cpu' | 'pass'>('cpu')
  const [count, setCount] = useState(2)
  const [level, setLevel] = useState<TonkLevel>('sharp')
  const [target, setTarget] = useState(5)
  const [typed, setTyped] = useState(['', '', '', ''])
  const [error, setError] = useState('')
  const [s, setS] = useState<TonkState | null>(null)
  const [sel, setSel] = useState<number[]>([])

  const names = useMemo(() => Array.from({ length: count }, (_, i) => {
    if (i === 0) return (mode === 'pass' ? typed[0].trim() : '') || nick || (mode === 'cpu' ? 'You' : 'Player 1')
    return mode === 'cpu' ? BOTS[i - 1] : typed[i].trim() || `Player ${i + 1}`
  }), [count, mode, typed, nick])
  const human = (seat: number) => mode === 'pass' || seat === 0

  const deal = (fresh: TonkState) => {
    setSel([])
    setS(fresh)
    setPhase(mode === 'pass' && fresh.handWinner === null ? 'handoff' : 'play')
  }

  const begin = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'pass') {
      const clean = typed.slice()
      for (let i = 0; i < count; i++) {
        if (!typed[i].trim()) continue
        const c = checkNickname(typed[i])
        if (!c.ok) return setError(c.error)
        clean[i] = c.nick
      }
      setTyped(clean)
    }
    setError('')
    deal(newTonkHand(count, Math.random, { target }))
    countPlay(game.id, 'plays')
  }

  const botTurn = !!s && !human(s.turn) && s.handWinner === null

  useEffect(() => {
    if (!botTurn || !s) return
    const t = setTimeout(() => {
      const next = botTonk(s, level)
      const k = next.last?.kind
      sfx(k === 'discard' ? 'drop' : k === 'spread' || k === 'hit' ? 'right' : 'tap')
      setS(next)
    }, BOT_MS)
    return () => clearTimeout(t)
  }, [botTurn, s, level, sfx])

  useEffect(() => {
    if (!s || s.handWinner === null) return
    sfx(mode === 'pass' || s.handWinner === 0 ? 'win' : 'lose')
    if (s.champion !== null) countPlay(game.id, 'finishes')
  }, [s?.handWinner]) // eslint-disable-line react-hooks/exhaustive-deps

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
          <div className="gr-field">
            <span className="gr-label">Players at the table</span>
            <div className="gr-seg">{[2, 3, 4].map(n => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}</div>
          </div>
          {mode === 'cpu' ? (
            <div className="gr-field">
              <span className="gr-label">Computer skill</span>
              <div className="gr-seg">
                <button type="button" aria-pressed={level === 'easy'} onClick={() => setLevel('easy')}>Easy</button>
                <button type="button" aria-pressed={level === 'sharp'} onClick={() => setLevel('sharp')}>Sharp</button>
              </div>
            </div>
          ) : (
            <div className="gr-field">
              <span className="gr-label">Names (optional)</span>
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: count }, (_, i) => (
                  <input key={i} className="gr-input" aria-label={`Player ${i + 1} name`} value={typed[i]} maxLength={NICK_MAX}
                    placeholder={i === 0 && nick ? nick : `Player ${i + 1}`}
                    onChange={e => { const t = typed.slice(); t[i] = e.target.value; setTyped(t); setError('') }} />
                ))}
              </div>
              <p className="gr-hint">The phone hides each hand while you pass it over.</p>
            </div>
          )}
          <div className="gr-field">
            <span className="gr-label">Points to win</span>
            <div className="gr-seg">{[3, 5, 10].map(n => <button key={n} type="button" aria-pressed={target === n} onClick={() => setTarget(n)}>{n}</button>)}</div>
          </div>
          <details className="gr-card gr-card-pad">
            <summary className="font-bold cursor-pointer">How Tonk works</summary>
            <ul className="grid gap-1 mt-3 text-sm gr-muted">
              <li>Five cards each. Ace is 1, face cards are 10.</li>
              <li>Dealt 49 or 50? That is a Tonk and you win on the spot.</li>
              <li>Your turn: draw from the stock or take the top discard. Or drop instead.</li>
              <li>Spread three or four of a kind, or three in a row of one suit. Hit any spread with a card that fits. Then throw one card.</li>
              <li>Drop: lowest hand wins. Get tied or beat and you are caught.</li>
              <li>Empty your hand to Tonk out. If the stock runs out, low hand wins.</li>
              <li>Scoring: a win is 1 point. Tonk out, Tonk on the deal or catching a drop is 2.</li>
            </ul>
          </details>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Deal</button>
        </form>
      </Shell>
    )
  }

  if (!s) return null

  if (phase === 'handoff' && s.handWinner === null) {
    return <Shell back="/gameroom/cards" focus><Handoff name={names[s.turn]} note="Keep your cards to yourself." onReady={() => setPhase('play')} /></Shell>
  }

  const viewer = mode === 'cpu' ? 0 : s.handWinner !== null && s.last ? s.last.seat : s.turn
  const myTurn = s.handWinner === null && s.turn === viewer && human(s.turn)
  const hand = s.hands[viewer]
  const up = tonkTop(s)
  const picked = sel.map(i => hand[i]).filter(Boolean) as Card[]
  const canSpread = myTurn && s.stage === 'play' && isSpread(picked)
  const hitTargets = myTurn && s.stage === 'play' && sel.length === 1 ? s.spreads.map((sp, k) => (fits(hand[sel[0]], sp) ? k : -1)).filter(k => k >= 0) : []

  const act = (next: TonkState | null, sound: Parameters<typeof sfx>[0] = 'tap') => {
    if (!next) return
    sfx(sound)
    setSel([])
    setS(next)
    if (mode === 'pass' && next.handWinner === null && next.turn !== s.turn) setPhase('handoff')
  }
  const toggle = (i: number) => {
    if (!myTurn || s.stage !== 'play') return
    setSel(x => (x.includes(i) ? x.filter(y => y !== i) : [...x, i]))
    sfx('tap')
  }
  const who = (seat: number) => (seat === viewer && human(seat) ? 'You' : names[seat])

  const say = (() => {
    const l = s.last
    if (!l) return `${who(s.turn)} ${s.turn === viewer && human(s.turn) ? 'lead' : 'leads'}.`
    const w = who(l.seat)
    if (l.kind === 'draw') return w === 'You' ? `You drew the ${cardName(l.cards[0])}.` : `${w} drew from the stock.`
    if (l.kind === 'take') return `${w} took the ${cardName(l.cards[0])}.`
    if (l.kind === 'spread') return `${w} spread ${l.cards.map(c => rankLabel(c.rank)).join(' ')}.`
    if (l.kind === 'hit') return `${w} hit a spread with the ${cardName(l.cards[0])}.`
    if (l.kind === 'drop') return `${w} dropped with ${handTotal(l.cards)}.`
    return `${w} threw the ${cardName(l.cards[0])}.`
  })()

  const prompt = !myTurn ? (botTurn ? `${names[s.turn]} is playing` : `${names[s.turn]}'s turn`)
    : s.stage === 'start' ? 'Draw, take the top card, or drop'
    : sel.length === 0 ? 'Tap cards to spread, hit or throw'
    : canSpread ? 'That spread works' : sel.length === 1 ? (hitTargets.length ? 'Throw it, or tap a spread to hit' : 'Throw it') : 'Pick a set or a run'

  const others = Array.from({ length: s.players }, (_, i) => i).filter(i => i !== viewer)
  const over = s.handWinner !== null

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-wrap pt-4 pb-8 grid gap-4" style={{ maxWidth: 620 }}>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${others.length}, minmax(0, 1fr))` }}>
          {others.map(i => (
            <div key={i} className="gr-pp-seat" data-turn={s.turn === i && !over ? true : undefined}>
              <span className="font-bold text-sm flex items-center gap-1.5 truncate max-w-full">{!human(i) && <Cpu size={14} className="flex-none" style={{ color: 'var(--gr-gold)' }} />}{names[i]}</span>
              <div className="gr-pp-mini" aria-label={`${s.hands[i].length} cards`}>
                {over ? s.hands[i].map((c, k) => <PlayingCard key={k} card={c} />) : s.hands[i].map((_, k) => <PlayingCard key={k} down />)}
              </div>
              <span className="text-xs gr-muted font-bold">{over ? `${handTotal(s.hands[i])} in hand · ` : ''}{s.wins[i]} pts</span>
            </div>
          ))}
        </div>

        <div className="gr-felt grid gap-3 justify-items-center">
          <div className="flex items-end justify-center gap-6">
            <div className="grid justify-items-center gap-1.5">
              <button type="button" className="gr-pc-btn gr-pp-pile" onClick={() => act(drawTonk(s))} disabled={!(myTurn && s.stage === 'start' && s.stock.length > 0)} aria-label={`Stock, ${s.stock.length} cards`}>
                <PlayingCard down hint={myTurn && s.stage === 'start'} />
              </button>
              <span className="text-xs font-bold gr-muted">Stock {s.stock.length}</span>
            </div>
            <div className="grid justify-items-center gap-1.5">
              <button type="button" className="gr-pc-btn gr-pp-pile" onClick={() => act(takeTonk(s))} disabled={!(myTurn && s.stage === 'start' && up)} aria-label={up ? `Discard, ${cardName(up)}. Take it` : 'Discard pile'}>
                {up ? <PlayingCard key={`${up.rank}${up.suit}${s.discard.length}`} card={up} deal={0} /> : <PlayingCard down className="opacity-20" />}
              </button>
              <span className="text-xs font-bold gr-muted">Discard</span>
            </div>
          </div>
          {s.spreads.length > 0 && (
            <div className="flex flex-wrap justify-center gap-3 w-full">
              {s.spreads.map((sp, k) => {
                const target = hitTargets.includes(k)
                return (
                  <button key={k} type="button" className="gr-spread" data-target={target || undefined} disabled={!target}
                    onClick={() => act(hitTonk(s, sel[0], k), 'right')} aria-label={`${names[sp.owner]}'s spread${target ? '. Hit it' : ''}`}>
                    {sp.cards.map((c, i) => <PlayingCard key={i} card={c} />)}
                  </button>
                )
              })}
            </div>
          )}
          <p className="text-sm text-center font-semibold" role="status" aria-live="polite">{say}</p>
        </div>

        {over ? (
          <div className="gr-result gr-frame rounded-[18px] p-5 grid gap-3 text-center w-full">
            <p className="gr-marquee gr-pop" style={{ fontSize: 30 }}>
              {s.champion !== null ? `${who(s.champion)} ${who(s.champion) === 'You' ? 'take' : 'takes'} the game` : `${who(s.handWinner!)} ${HOW[s.how!]}`}
            </p>
            <p className="gr-muted text-sm">+{s.earned} · {names.map((n, i) => `${n} ${s.wins[i]}`).join(' · ')}{s.champion === null ? ` · first to ${s.target}` : ''}</p>
            {s.champion !== null ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
                  <button type="button" className="gr-btn gr-btn-go" onClick={() => { deal(newTonkHand(count, Math.random, { target })); countPlay(game.id, 'plays') }}><RotateCcw size={18} />Rematch</button>
                </div>
                <EndLinks />
              </>
            ) : <button type="button" className="gr-btn gr-btn-go" onClick={() => deal(nextTonkHand(s, Math.random))} autoFocus>Next hand</button>}
          </div>
        ) : (
          <>
            <p className="gr-turn"><span className="gr-dot" data-seat={myTurn ? 0 : 1} />{prompt}</p>
            <div className="gr-pp-hand" aria-label={mode === 'cpu' ? 'Your cards' : `${names[viewer]}'s cards`}>
              {hand.map((card, i) => {
                const fresh = !!s.drawn && s.drawn.rank === card.rank && s.drawn.suit === card.suit
                return (
                  <button key={`${card.rank}${card.suit}`} type="button" className="gr-pc-btn" disabled={!(myTurn && s.stage === 'play')} onClick={() => toggle(i)}
                    aria-pressed={sel.includes(i)} aria-label={cardName(card)}>
                    <PlayingCard card={card} live={fresh && myTurn} selected={sel.includes(i)} deal={i * 60} />
                  </button>
                )
              })}
            </div>
            <div className="flex justify-center gap-2 flex-wrap">
              {myTurn && s.stage === 'start' && (
                <>
                  <button type="button" className="gr-btn gr-btn-go" disabled={!s.stock.length} onClick={() => act(drawTonk(s))}>Draw</button>
                  {up && <button type="button" className="gr-btn gr-btn-line" onClick={() => act(takeTonk(s))}>Take the {rankLabel(up.rank)}</button>}
                  <button type="button" className="gr-btn gr-btn-soft" onClick={() => act(dropTonk(s))}>Drop</button>
                </>
              )}
              {myTurn && s.stage === 'play' && (
                <>
                  {canSpread && <button type="button" className="gr-btn gr-btn-go" onClick={() => act(spreadTonk(s, sel), 'right')}>Spread</button>}
                  {hitTargets.length > 0 && <button type="button" className="gr-btn gr-btn-line" onClick={() => act(hitTonk(s, sel[0], hitTargets[0]), 'right')}>Hit</button>}
                  {sel.length === 1 && <button type="button" className="gr-btn gr-btn-go" onClick={() => act(discardTonk(s, sel[0]), 'drop')}>Throw the {rankLabel(hand[sel[0]].rank)}</button>}
                </>
              )}
              <span className="self-center text-sm gr-muted font-bold">{handTotal(hand)} in hand · {s.wins[viewer]} pts</span>
            </div>
          </>
        )}
      </section>
    </Shell>
  )
}
