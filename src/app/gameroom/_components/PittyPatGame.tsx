'use client'

// Pitty Pat against one to three computer players or Pass & Play for two to
// four. In Pass & Play the phone hides hands between turns.

import { useEffect, useMemo, useState } from 'react'
import { Cpu, RotateCcw, Settings2, Users } from 'lucide-react'
import { cardName, rankLabel, type Card } from '@/lib/gameroom/games/cards'
import {
  botStep, discardCard, drawCard, dropPair, handPairs, newPittyHand, nextPittyHand, pairable, pairUp, pittyNeed, top, PITTY_TARGET,
  type PittyLevel, type PittyState,
} from '@/lib/gameroom/games/pittypat'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { EndLinks, GameIntro, Handoff } from './Common'
import { PlayingCard } from './Cards'
import { countPlay, useNickname, useSound } from './guest'

const BOTS = ['Remy', 'Jules', 'Sky']
const BOT_MS = 750
const plural = (c: Card) => (c.rank === 6 ? 'sixes' : `${rankLabel(c.rank)}s`)

export function PittyPatGame({ game }: { game: GameInfo }) {
  const [nick] = useNickname()
  const { play: sfx } = useSound()
  const [phase, setPhase] = useState<'setup' | 'play' | 'handoff'>('setup')
  const [mode, setMode] = useState<'cpu' | 'pass'>('cpu')
  const [count, setCount] = useState(2)
  const [level, setLevel] = useState<PittyLevel>('sharp')
  const [target, setTarget] = useState(PITTY_TARGET)
  const [typed, setTyped] = useState(['', '', '', ''])
  const [error, setError] = useState('')
  const [s, setS] = useState<PittyState | null>(null)
  const [pick, setPick] = useState<number | null>(null)

  const names = useMemo(() => Array.from({ length: count }, (_, i) => {
    if (i === 0) return (mode === 'pass' ? typed[0].trim() : '') || nick || (mode === 'cpu' ? 'You' : 'Player 1')
    return mode === 'cpu' ? BOTS[i - 1] : typed[i].trim() || `Player ${i + 1}`
  }), [count, mode, typed, nick])
  const human = (seat: number) => mode === 'pass' || seat === 0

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
    setPick(null)
    setS(newPittyHand(count, Math.random, { target }))
    setPhase(mode === 'pass' ? 'handoff' : 'play')
    countPlay(game.id, 'plays')
  }

  const botTurn = !!s && !human(s.turn) && s.handWinner === null

  // Computer turns go one step at a time so the table can follow along.
  useEffect(() => {
    if (!botTurn || !s) return
    const t = setTimeout(() => {
      const next = botStep(s, level)
      sfx(next.last?.kind === 'discard' ? 'drop' : next.last?.kind === 'draw' ? 'tap' : 'right')
      setS(next)
    }, s.stage === 'discard' ? BOT_MS - 150 : BOT_MS)
    return () => clearTimeout(t)
  }, [botTurn, s, level, sfx])

  // Hand over
  useEffect(() => {
    if (!s || s.handWinner === null) return
    const mine = mode === 'cpu' ? s.handWinner === 0 : s.handWinner >= 0
    sfx(mine ? 'win' : s.handWinner < 0 ? 'draw' : 'lose')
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
            <div className="gr-seg">
              {[2, 3, 4].map(n => <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
            </div>
            {mode === 'cpu' && <p className="gr-hint">You against {count === 2 ? 'one computer player' : `${count - 1} computer players`}.</p>}
          </div>
          {mode === 'cpu' ? (
            <div className="gr-field">
              <span className="gr-label">Computer skill</span>
              <div className="gr-seg">
                <button type="button" aria-pressed={level === 'easy'} onClick={() => setLevel('easy')}>Easy</button>
                <button type="button" aria-pressed={level === 'sharp'} onClick={() => setLevel('sharp')}>Sharp</button>
              </div>
              <p className="gr-hint">{level === 'easy' ? 'Throws whatever. Good for learning.' : 'Counts every card it sees and throws what you are least likely to hold.'}</p>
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
            <span className="gr-label">Hands to win</span>
            <div className="gr-seg">
              {[1, 3, 5].map(n => <button key={n} type="button" aria-pressed={target === n} onClick={() => setTarget(n)}>{n === 1 ? 'One hand' : `First to ${n}`}</button>)}
            </div>
          </div>
          <p className="gr-hint">Five cards each. Lay down any pairs you hold, any suit. 2s are wild and pair with anything. Pair the top card of the discard pile if you can, otherwise draw. Then throw a card. Empty your hand first to win.</p>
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

  // Whose hand shows: always yours against the computer, the mover's in Pass & Play.
  const viewer = mode === 'cpu' ? 0 : s.last && s.handWinner !== null ? s.last.seat : s.turn
  const myTurn = s.handWinner === null && s.turn === viewer && human(s.turn)
  const need = pittyNeed(s)
  const canPair = myTurn && (need === 'pair' || need === 'draw') ? pairable(s) : []
  const own = myTurn ? handPairs(s.hands[viewer]).slice(0, 4) : []
  const up = top(s)
  const hand = s.hands[viewer]

  const act = (next: PittyState) => {
    setPick(null)
    setS(next)
    if (mode === 'pass' && next.handWinner === null && next.turn !== s.turn) setPhase('handoff')
  }
  const tapCard = (i: number) => {
    if (!myTurn) return
    if (need === 'pair' || need === 'draw') { if (canPair.includes(i)) { sfx('right'); act(pairUp(s, i)) } return }
    if (need === 'discard') {
      if (pick === i) { sfx('drop'); act(discardCard(s, i)) }
      else { setPick(i); sfx('tap') }
    }
  }
  const doDraw = () => { if (myTurn && need === 'draw') { const n = drawCard(s); sfx(n.last?.kind === 'drawpair' ? 'right' : 'tap'); act(n) } }

  const say = (() => {
    const l = s.last
    if (!l) return `${names[s.turn]} leads. Top card: ${up ? cardName(up) : 'none'}.`
    const who = l.seat === viewer && human(l.seat) ? 'You' : names[l.seat]
    if (l.kind === 'pair') return `${who} paired the ${plural(l.card)}.`
    if (l.kind === 'drawpair') return `${who} drew a ${rankLabel(l.card.rank)} and paired it.`
    if (l.kind === 'handpair') return `${who} laid down ${rankLabel(l.card.rank)} and ${rankLabel(l.with!.rank)}.`
    if (l.kind === 'draw') return who === 'You' ? `You drew the ${cardName(l.card)}.` : `${who} drew a card.`
    return `${who} threw the ${cardName(l.card)}.`
  })()

  const prompt = !myTurn ? (botTurn ? `${names[s.turn]} is playing` : `${names[s.turn]}'s turn`)
    : need === 'pair' ? 'You have a match. Tap it to pair'
    : need === 'draw' ? (canPair.length ? 'Use your 2 on the top card, or draw' : 'No match. Draw from the stock')
    : pick === null ? 'Tap a card to throw' : 'Tap it again to throw it'

  const others = Array.from({ length: s.players }, (_, i) => i).filter(i => i !== viewer)
  const nextHand = () => { setPick(null); const n = nextPittyHand(s, Math.random); setS(n); setPhase(mode === 'pass' ? 'handoff' : 'play') }
  const rematch = () => { setPick(null); setS(newPittyHand(count, Math.random, { target })); setPhase(mode === 'pass' ? 'handoff' : 'play'); countPlay(game.id, 'plays') }

  return (
    <Shell back="/gameroom/cards" focus>
      <section className="gr-wrap pt-4 pb-8 grid gap-4" style={{ maxWidth: 620 }}>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${others.length}, minmax(0, 1fr))` }}>
          {others.map(i => (
            <div key={i} className="gr-pp-seat" data-turn={s.turn === i && s.handWinner === null ? true : undefined}>
              <span className="font-bold text-sm flex items-center gap-1.5 truncate max-w-full">{!human(i) && <Cpu size={14} className="flex-none" style={{ color: 'var(--gr-gold)' }} />}{names[i]}</span>
              <div className="gr-pp-mini" aria-label={`${s.hands[i].length} cards`}>
                {s.hands[i].map((_, k) => <PlayingCard key={k} down />)}
                {!s.hands[i].length && <span className="text-xs gr-muted">Out</span>}
              </div>
              <span className="text-xs gr-muted font-bold">{s.pairs[i].length} {s.pairs[i].length === 1 ? 'pair' : 'pairs'} · {s.wins[i]} won</span>
            </div>
          ))}
        </div>

        <div className="gr-felt grid gap-3 justify-items-center">
          <div className="flex items-end justify-center gap-6">
            <div className="grid justify-items-center gap-1.5">
              <button type="button" className="gr-pc-btn gr-pp-pile" onClick={doDraw} disabled={!(myTurn && need === 'draw')} aria-label={`Stock, ${s.stock.length} cards${myTurn && need === 'draw' ? '. Draw' : ''}`}>
                <PlayingCard down hint={myTurn && need === 'draw'} />
              </button>
              <span className="text-xs font-bold gr-muted">Stock {s.stock.length}</span>
            </div>
            <div className="grid justify-items-center gap-1.5">
              <div className="gr-pp-pile">
                {up ? <PlayingCard key={`${up.rank}${up.suit}${s.discard.length}`} card={up} live={canPair.length > 0} deal={0} /> : <PlayingCard down className="opacity-20" />}
              </div>
              <span className="text-xs font-bold gr-muted">Discard</span>
            </div>
          </div>
          <p className="text-sm text-center font-semibold" role="status" aria-live="polite">{say}</p>
        </div>

        {s.handWinner !== null ? (
          <div className="gr-result gr-frame rounded-[18px] p-5 grid gap-3 text-center w-full">
            <p className="gr-marquee gr-pop" style={{ fontSize: 30 }}>
              {s.champion !== null ? (s.champion === 0 && mode === 'cpu' ? 'You take the game' : `${names[s.champion]} takes the game`)
                : s.handWinner < 0 ? 'Washed. Nobody went out'
                : s.handWinner === 0 && mode === 'cpu' ? 'You went out' : `${names[s.handWinner]} went out`}
            </p>
            <p className="gr-muted text-sm">{names.map((n, i) => `${n} ${s.wins[i]}`).join(' · ')}{s.champion === null ? ` · first to ${s.target}` : ''}</p>
            {s.champion !== null ? (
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
            <p className="gr-turn"><span className="gr-dot" data-seat={s.turn === viewer ? 0 : 1} />{prompt}</p>
            <div className="gr-pp-hand" aria-label={mode === 'cpu' ? 'Your cards' : `${names[viewer]}'s cards`}>
              {hand.map((card, i) => {
                const live = canPair.includes(i)
                const tappable = myTurn && (need === 'discard' || live)
                const fresh = !!s.drawn && s.drawn.rank === card.rank && s.drawn.suit === card.suit
                return (
                  <button key={`${card.rank}${card.suit}`} type="button" className="gr-pc-btn" disabled={!tappable} onClick={() => tapCard(i)}
                    aria-label={`${cardName(card)}${live ? ', pairs with the top card' : ''}${pick === i ? ', selected' : ''}`}>
                    <PlayingCard card={card} live={live || (fresh && myTurn)} selected={pick === i} deal={i * 60} />
                  </button>
                )
              })}
              {!hand.length && <p className="gr-muted">No cards left.</p>}
            </div>
            <div className="flex justify-center gap-2 flex-wrap">
              {myTurn && need === 'draw' && <button type="button" className="gr-btn gr-btn-go" onClick={doDraw}>Draw</button>}
              {myTurn && need === 'pair' && <button type="button" className="gr-btn gr-btn-go" onClick={() => tapCard(canPair[0])}>Pair it</button>}
              {own.map(([a, b]) => (
                <button key={`${a}-${b}`} type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => { sfx('right'); act(dropPair(s, a, b)) }}>
                  Lay down {rankLabel(hand[a].rank)} + {rankLabel(hand[b].rank)}
                </button>
              ))}
              {myTurn && need === 'discard' && pick !== null && <button type="button" className="gr-btn gr-btn-go" onClick={() => tapCard(pick)}>Throw the {rankLabel(hand[pick].rank)}</button>}
              <span className="self-center text-sm gr-muted font-bold">{s.pairs[viewer].length} {s.pairs[viewer].length === 1 ? 'pair' : 'pairs'} down · {s.wins[viewer]} won</span>
            </div>
          </>
        )}
      </section>
    </Shell>
  )
}
