'use client'

// What each phone shows while an online game runs. The server sends only what
// this seat may see; these views draw it and send actions back.

import { useEffect, useRef, useState } from 'react'
import { Check, Crown, Flag, Flame, Trophy, X } from 'lucide-react'
import type { PublicRoom } from '@/lib/gameroom/rooms/core'
import { TRIVIA_CATEGORIES } from '@/lib/gameroom/content/trivia'
import { cardName, rankLabel, type Card } from '@/lib/gameroom/games/cards'
import { leaders, pairings, rankBy, sideCounts, tally, voteWinners } from '@/lib/gameroom/social'
import { Award, Ranking } from '../Common'
import { FourBoard, TicBoard, markName, SEAT_COLOR } from '../Boards'
import { PlayingCard } from '../Cards'
import { useSound } from '../guest'
import type { Send } from './RoomScreen'

interface ViewProps { room: PublicRoom; send: Send; now: () => number }

/** Re-render every `ms` (for clocks). */
function useClock(ms: number, on: boolean) {
  const [, setT] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => setT(x => x + 1), ms)
    return () => clearInterval(t)
  }, [ms, on])
}

function useAct(send: Send) {
  const [msg, setMsg] = useState('')
  const busy = useRef(false)
  const act = async (action: Record<string, unknown>) => {
    if (busy.current) return false
    busy.current = true
    const err = await send('act', { action })
    busy.current = false
    setMsg(err)
    return !err
  }
  return { act, msg, setMsg }
}

const names = (room: PublicRoom) => room.seats.map(s => s.name)

// ─── duels ──────────────────────────────────────────────────────────────────

export function DuelView({ room, send }: ViewProps) {
  const v = room.view as any
  const { play: sfx } = useSound()
  const { act, msg } = useAct(send)
  const n = names(room)
  const me = room.you
  const out = v.outcome
  const mine = !out.over && v.turn === me
  const Board = room.game === 'four-in-a-row' ? FourBoard : TicBoard

  const last = useRef(JSON.stringify(v.board.cells))
  useEffect(() => {
    const now = JSON.stringify(v.board.cells)
    if (now !== last.current) { sfx(room.game === 'four-in-a-row' ? 'drop' : 'tap'); last.current = now }
    if (out.over) sfx(out.winner === me ? 'win' : out.winner === null ? 'draw' : 'lose')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.board.cells, out.over])

  const status = v.forfeit !== null ? `${n[v.forfeit]} left the table. ${n[1 - v.forfeit]} takes it.`
    : out.over ? (out.winner === null ? 'Draw' : out.winner === me ? 'You win' : `${n[out.winner]} wins`)
    : mine ? 'Your move' : `${n[v.turn]} is thinking`

  return (
    <div className="grid gap-4 justify-items-center">
      <div className="grid grid-cols-2 gap-3 w-full">
        {[0, 1].map(seat => (
          <div key={seat} className="gr-card gr-card-pad text-center" style={{ borderColor: v.turn === seat && !out.over ? SEAT_COLOR[seat] : undefined }}>
            <p className="gr-marquee" style={{ fontSize: 22, color: SEAT_COLOR[seat] }}>{room.game === 'four-in-a-row' ? (seat ? 'Red' : 'Gold') : markName(seat as 0 | 1)}</p>
            <p className="font-bold truncate">{n[seat]}{seat === me ? ' (you)' : ''}</p>
            <p className="gr-num font-black gr-lime" style={{ fontSize: 22 }}>{v.series[seat]}</p>
          </div>
        ))}
      </div>
      <p className="gr-turn" aria-live="polite"><span className="gr-dot" data-seat={out.over ? (out.winner ?? 0) : v.turn} />{status}</p>
      <div className="w-full" style={{ maxWidth: 460 }}>
        <Board state={v.board} line={out.line} disabled={!mine} onMove={(m: number) => void act({ type: 'move', at: m })} />
      </div>
      {msg && <p className="gr-error" role="alert">{msg}</p>}
      {v.draws > 0 && <p className="text-sm gr-muted">{v.draws} {v.draws === 1 ? 'draw' : 'draws'} so far</p>}
      {out.over && v.forfeit === null && <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => void act({ type: 'again' })}>Run it back</button>}
    </div>
  )
}

// ─── Pitty Pat ──────────────────────────────────────────────────────────────

const plural = (c: Card) => (c.rank === 6 ? 'sixes' : `${rankLabel(c.rank)}s`)

export function PittyView({ room, send }: ViewProps) {
  const v = room.view as any
  const { play: sfx } = useSound()
  const { act, msg } = useAct(send)
  const [pick, setPick] = useState<number | null>(null)
  const n = names(room)
  const me = room.you
  const myTurn = v.turn === me && v.handWinner === null
  const hand: Card[] = v.hand
  const need: string = v.need
  const others = room.seats.map((_, i) => i).filter(i => i !== me)
  const label = (i: number) => (room.seats[i].gone ? `${n[i]} (computer)` : n[i])

  useEffect(() => { setPick(null) }, [v.turn, hand.length])
  const lastKey = v.last ? `${v.last.seat}${v.last.kind}${v.last.card?.rank}${v.last.card?.suit}` : ''
  useEffect(() => { if (lastKey) sfx(v.last.kind.includes('pair') ? 'right' : v.last.kind === 'discard' ? 'drop' : 'tap') }, [lastKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = need === 'pair' || need === 'draw'
  const own: [number, number][] = myTurn ? (v.handPairs || []).slice(0, 4) : []
  const tap = (i: number) => {
    if (!myTurn) return
    if (start) { if (v.pairable.includes(i)) void act({ type: 'pair', card: i }); return }
    if (need === 'discard') {
      if (pick === i) { void act({ type: 'discard', card: i }); setPick(null) } else { setPick(i); sfx('tap') }
    }
  }

  const say = (() => {
    const l = v.last
    if (!l) return `${label(v.turn)} leads. Top card: ${v.top ? cardName(v.top) : 'none'}.`
    const who = l.seat === me ? 'You' : label(l.seat)
    if (l.kind === 'pair') return `${who} paired the ${plural(l.card)}.`
    if (l.kind === 'drawpair') return `${who} drew a ${rankLabel(l.card.rank)} and paired it.`
    if (l.kind === 'handpair') return `${who} laid down ${rankLabel(l.card.rank)} and ${rankLabel(l.with.rank)}.`
    if (l.kind === 'draw') return l.card ? `You drew the ${cardName(l.card)}.` : `${who} drew a card.`
    return `${who} threw the ${cardName(l.card)}.`
  })()
  const prompt = !myTurn ? `${label(v.turn)}'s turn`
    : need === 'pair' ? 'You have a match. Tap it to pair'
    : need === 'draw' ? (v.pairable.length ? 'Use your 2 on the top card, or draw' : 'No match. Draw from the stock')
    : pick === null ? 'Tap a card to throw' : 'Tap it again to throw it'

  return (
    <div className="grid gap-4">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${others.length}, minmax(0, 1fr))` }}>
        {others.map(i => (
          <div key={i} className="gr-pp-seat" data-turn={v.turn === i && v.handWinner === null ? true : undefined}>
            <span className="font-bold text-sm truncate max-w-full">{label(i)}</span>
            <div className="gr-pp-mini" aria-label={`${v.counts[i]} cards`}>
              {Array.from({ length: v.counts[i] }, (_, k) => <PlayingCard key={k} down />)}
              {!v.counts[i] && <span className="text-xs gr-muted">Out</span>}
            </div>
            <span className="text-xs gr-muted font-bold">{v.pairs[i].length} {v.pairs[i].length === 1 ? 'pair' : 'pairs'} · {v.wins[i]} won</span>
          </div>
        ))}
      </div>
      <div className="gr-felt grid gap-3 justify-items-center">
        <div className="flex items-end justify-center gap-6">
          <div className="grid justify-items-center gap-1.5">
            <button type="button" className="gr-pc-btn gr-pp-pile" onClick={() => void act({ type: 'draw' })} disabled={!(myTurn && need === 'draw')} aria-label={`Stock, ${v.stock} cards`}>
              <PlayingCard down hint={myTurn && need === 'draw'} />
            </button>
            <span className="text-xs font-bold gr-muted">Stock {v.stock}</span>
          </div>
          <div className="grid justify-items-center gap-1.5">
            <div className="gr-pp-pile">{v.top ? <PlayingCard key={`${v.top.rank}${v.top.suit}`} card={v.top} live={myTurn && v.pairable.length > 0} deal={0} /> : <PlayingCard down className="opacity-20" />}</div>
            <span className="text-xs font-bold gr-muted">Discard</span>
          </div>
        </div>
        <p className="text-sm text-center font-semibold" role="status" aria-live="polite">{say}</p>
      </div>

      {v.handWinner !== null ? (
        <div className="gr-frame rounded-[18px] p-5 grid gap-3 text-center w-full gr-pop">
          <p className="gr-marquee" style={{ fontSize: 30 }}>
            {v.champion !== null ? (v.champion === me ? 'You take the game' : `${label(v.champion)} takes the game`)
              : v.handWinner < 0 ? 'Washed. Nobody went out'
              : v.handWinner === me ? 'You went out' : `${label(v.handWinner)} went out`}
          </p>
          <p className="gr-muted text-sm">{n.map((x, i) => `${x} ${v.wins[i]}`).join(' · ')}{v.champion === null ? ` · first to ${v.target}` : ''}</p>
          {v.champion === null && <button type="button" className="gr-btn gr-btn-go" onClick={() => void act({ type: 'next' })}>Deal the next hand</button>}
        </div>
      ) : (
        <>
          <p className="gr-turn"><span className="gr-dot" data-seat={myTurn ? 0 : 1} />{prompt}</p>
          <div className="gr-pp-hand" aria-label="Your cards">
            {hand.map((card, i) => {
              const live = myTurn && start && v.pairable.includes(i)
              const fresh = !!v.drawn && v.drawn.rank === card.rank && v.drawn.suit === card.suit
              return (
                <button key={`${card.rank}${card.suit}`} type="button" className="gr-pc-btn" disabled={!(myTurn && (need === 'discard' || live))} onClick={() => tap(i)}
                  aria-label={`${cardName(card)}${live ? ', pairs with the top card' : ''}${pick === i ? ', selected' : ''}`}>
                  <PlayingCard card={card} live={live || fresh} selected={pick === i} deal={i * 60} />
                </button>
              )
            })}
            {!hand.length && <p className="gr-muted">No cards left.</p>}
          </div>
          <div className="flex justify-center gap-2 flex-wrap">
            {myTurn && need === 'draw' && <button type="button" className="gr-btn gr-btn-go" onClick={() => void act({ type: 'draw' })}>Draw</button>}
            {myTurn && need === 'pair' && <button type="button" className="gr-btn gr-btn-go" onClick={() => tap(v.pairable[0])}>Pair it</button>}
            {own.map(([a, b]) => hand[a] && hand[b] && (
              <button key={`${a}-${b}`} type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={() => void act({ type: 'handpair', a, b })}>
                Lay down {rankLabel(hand[a].rank)} + {rankLabel(hand[b].rank)}
              </button>
            ))}
            {myTurn && need === 'discard' && pick !== null && hand[pick] && <button type="button" className="gr-btn gr-btn-go" onClick={() => tap(pick)}>Throw the {rankLabel(hand[pick].rank)}</button>}
            <span className="self-center text-sm gr-muted font-bold">{v.pairs[me].length} {v.pairs[me].length === 1 ? 'pair' : 'pairs'} down · {v.wins[me]} won</span>
          </div>
        </>
      )}
      {msg && <p className="gr-error text-center" role="alert">{msg}</p>}
    </div>
  )
}

// ─── trivia ─────────────────────────────────────────────────────────────────

const CAT_LABEL: Record<string, string> = Object.fromEntries(TRIVIA_CATEGORIES.map(c => [c.id, c.label]))

export function QuizView({ room, send, now }: ViewProps) {
  const v = room.view as any
  const { play: sfx } = useSound()
  const { act, msg, setMsg } = useAct(send)
  const n = names(room)
  const me = room.you
  useClock(100, v.phase === 'count' || v.phase === 'q')
  useEffect(() => { setMsg('') }, [v.index, v.phase, setMsg])
  useEffect(() => {
    if (v.phase === 'reveal' && v.mine) sfx(v.mine.correct ? 'right' : 'wrong')
    if (v.phase === 'q') sfx('go')
    if (v.phase === 'done') sfx('win')
  }, [v.phase, v.index]) // eslint-disable-line react-hooks/exhaustive-deps

  const t = now()
  const left = Math.max(0, v.until - t)
  const total = Math.max(1, v.until - v.at)

  if (v.phase === 'count') {
    return (
      <div className="grid gap-4 justify-items-center pt-10 text-center">
        <p className="gr-eyebrow">Question 1 of {v.total}</p>
        <p className="gr-marquee gr-lime gr-num gr-pop" key={Math.ceil(left / 1000)} style={{ fontSize: 120, lineHeight: 1 }}>{Math.max(1, Math.ceil(left / 1000))}</p>
        <p className="gr-muted">Everyone gets the same question at the same time. Fast answers score more.</p>
      </div>
    )
  }

  if (v.phase === 'done') {
    const rows = rankBy(n, v.scores)
    const top = leaders(v.scores)
    const streak = leaders(v.best)
    return (
      <div className="grid gap-4 text-center justify-items-center">
        <Trophy size={42} className="gr-lime" />
        <h1 className="gr-marquee" style={{ fontSize: 36 }}>{top.map(i => n[i]).join(' and ')} {top.length > 1 ? 'tie' : 'wins'}</h1>
        {v.best[streak[0]] > 1 && <Award label="Hottest streak" names={streak.map(i => n[i]).join(', ')} note={`${v.best[streak[0]]} right in a row`} color="var(--gr-red)" />}
        <Ranking rows={rows} unit={s => `${s} pts`} />
      </div>
    )
  }

  const item = v.item
  const shown = v.phase === 'reveal'
  const clues: string[] = item.kind === 'clues' && item.clues ? item.clues : []
  const clueCount = clues.length ? (shown ? clues.length : Math.min(clues.length, 1 + Math.floor(((t - v.at) / total) * clues.length))) : 0
  const pct = (left / total) * 100
  const mine = v.mine
  const waiting = v.answered.map((a: boolean, i: number) => (!a && !room.seats[i].gone ? n[i] : null)).filter(Boolean)

  return (
    <div className="grid gap-4">
      <div className="flex justify-between items-center">
        <span className="gr-eyebrow">{CAT_LABEL[item.cat] || 'Trivia'}{item.diff ? ` · ${({ e: 'Easy', m: 'Medium', h: 'Hard' } as Record<string, string>)[item.diff]}` : ''}</span>
        <span className="gr-muted text-sm font-bold gr-num">{v.index + 1} of {v.total}</span>
      </div>
      {!shown && (
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={Math.round(total / 1000)} aria-valuenow={Math.ceil(left / 1000)}>
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct < 30 ? 'var(--gr-red)' : 'var(--gr-gold)', transition: 'width .1s linear' }} />
        </div>
      )}
      <div className="gr-card gr-card-pad grid gap-3" style={{ borderColor: 'var(--gr-line-hi)' }}>
        <p className="font-extrabold" style={{ fontSize: 'clamp(21px, 6vw, 28px)', lineHeight: 1.25 }}>{item.prompt}</p>
        {clueCount > 0 && <ol className="grid gap-1.5">{clues.slice(0, clueCount).map((c, i) => <li key={i} className="gr-pop text-sm"><b className="gr-lime">Clue {i + 1}.</b> {c}</li>)}</ol>}
      </div>
      <div className="grid gap-2">
        {item.choices.map((c: string, i: number) => {
          const picked = mine?.choice === i
          const right = shown && v.answer === i
          const wrong = shown && picked && !right
          const who = shown && v.picks ? v.picks.map((p: any, s: number) => (p?.choice === i ? n[s] : null)).filter(Boolean) : []
          return (
            <button key={i} type="button" disabled={shown || !!mine || left <= 0}
              onClick={async () => { sfx('tap'); await act({ type: 'answer', choice: i }) }}
              className="gr-btn gr-btn-soft justify-between text-left" style={{
                minHeight: 58, borderRadius: 14,
                borderColor: right ? 'var(--gr-good)' : wrong ? 'var(--gr-red)' : picked ? 'var(--gr-gold)' : undefined,
                background: right ? 'rgba(62,224,127,.14)' : wrong ? 'rgba(255,48,73,.14)' : picked ? 'rgba(244,192,90,.14)' : undefined,
                opacity: shown && !right && !picked ? 0.6 : 1,
              }}>
              <span className="grid">
                <span>{c}</span>
                {who.length > 0 && <span className="text-xs font-medium gr-muted">{who.join(', ')}</span>}
              </span>
              {right ? <Check size={20} style={{ color: 'var(--gr-good)' }} /> : wrong ? <X size={20} style={{ color: 'var(--gr-red)' }} /> : null}
            </button>
          )
        })}
      </div>
      {!shown && (mine ? <p className="text-center gr-muted">Locked in. {waiting.length ? `Waiting on ${waiting.join(', ')}.` : ''}</p> : left <= 0 ? <p className="text-center gr-muted">Time.</p> : null)}
      {shown && (
        <div className="grid gap-2 text-center gr-pop">
          <p className="font-black" style={{ fontSize: 20, color: mine?.correct ? 'var(--gr-good)' : 'var(--gr-red)' }}>
            {mine ? (mine.correct ? `Right! +${mine.points}` : 'Not this time') : 'Too slow'}
            {v.streaks[me] > 1 && <span className="ml-2 inline-flex items-center gap-1 gr-lime"><Flame size={18} />{v.streaks[me]}</span>}
          </p>
          {v.why && <p className="gr-muted text-sm">{v.why}</p>}
          <p className="text-sm gr-muted">{rankBy(n, v.scores).slice(0, 4).map(r => `${r.place}. ${r.name} ${r.score}`).join('   ')}</p>
        </div>
      )}
      {msg && <p className="gr-error text-center" role="alert">{msg}</p>}
    </div>
  )
}

// ─── votes ──────────────────────────────────────────────────────────────────

export function VoteView({ room, send }: ViewProps) {
  const v = room.view as any
  const { play: sfx } = useSound()
  const { act, msg } = useAct(send)
  const n = names(room)
  const me = room.you
  useEffect(() => { if (v.shown) sfx('right') }, [v.shown, v.index]) // eslint-disable-line react-hooks/exhaustive-deps

  if (v.done) return <VoteResults room={room} />

  const likely = v.kind === 'likely'
  const flags = v.kind === 'flags'
  const options: string[] = v.options
  const waiting = v.voted.map((x: boolean, i: number) => (!x && !room.seats[i].gone ? n[i] : null)).filter(Boolean)
  const vote = (i: number) => { sfx('tap'); void act({ type: 'vote', choice: i }) }

  return (
    <div className="grid gap-4">
      <div className="flex justify-between"><span className="gr-eyebrow">{v.deck}</span><span className="gr-muted text-sm font-bold gr-num">{v.index + 1} of {v.total}</span></div>
      {(likely || flags) && (
        <div className="gr-card gr-pop grid content-center gap-2 p-6" key={v.card.id} style={{ minHeight: 160, borderColor: 'var(--gr-line-hi)', background: v.mature ? '#24131c' : 'var(--gr-surface)' }}>
          {likely && <p className="gr-marquee gr-italic" style={{ fontSize: 20, color: 'var(--gr-gold)' }}>Who is most likely to</p>}
          <p className="font-extrabold" style={{ fontSize: 'clamp(22px, 6.4vw, 30px)', lineHeight: 1.25 }}>{v.card.text}{likely ? '?' : ''}</p>
        </div>
      )}

      {!v.shown ? (
        <>
          {likely ? (
            <div className="gr-picks">
              {options.map((p, i) => !room.seats[i].gone && (
                <button key={i} type="button" className="gr-pick" aria-pressed={v.mine === i} onClick={() => vote(i)}><span className="truncate">{p}{i === me ? ' (you)' : ''}</span></button>
              ))}
            </div>
          ) : flags ? (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="gr-flag-big" data-side="red" aria-pressed={v.mine === 0} style={{ outline: v.mine === 0 ? '3px solid var(--gr-red)' : undefined }} onClick={() => vote(0)}><Flag size={30} />Red flag</button>
              <button type="button" className="gr-flag-big" data-side="green" aria-pressed={v.mine === 1} style={{ outline: v.mine === 1 ? '3px solid var(--gr-good)' : undefined }} onClick={() => vote(1)}><Flag size={30} />Green flag</button>
            </div>
          ) : (
            <div className="grid gap-3" key={v.card.id}>
              <button type="button" className="gr-tt gr-pop" data-side="a" aria-pressed={v.mine === 0} style={{ outline: v.mine === 0 ? '3px solid var(--gr-gold)' : undefined }} onClick={() => vote(0)}>{options[0]}</button>
              <span className="gr-marquee gr-italic text-center" style={{ fontSize: 22, color: 'var(--gr-red)' }}>Or</span>
              <button type="button" className="gr-tt gr-pop" data-side="b" aria-pressed={v.mine === 1} style={{ outline: v.mine === 1 ? '3px solid var(--gr-red)' : undefined }} onClick={() => vote(1)}>{options[1]}</button>
            </div>
          )}
          <p className="text-center gr-muted text-sm">
            {v.mine === null ? 'Your vote stays hidden until everyone is in.' : `Voted. You can still switch. ${waiting.length ? `Waiting on ${waiting.join(', ')}.` : ''}`}
          </p>
          {v.voted.some(Boolean) && waiting.length > 0 && <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-center" onClick={() => void act({ type: 'reveal' })}>Reveal now</button>}
        </>
      ) : (
        <>
          <VoteSplit room={room} votes={v.votes} />
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => void act({ type: 'next' })}>{v.index + 1 >= v.total ? 'See the results' : 'Next card'}</button>
        </>
      )}
      {msg && <p className="gr-error text-center" role="alert">{msg}</p>}
    </div>
  )
}

function VoteSplit({ room, votes }: { room: PublicRoom; votes: (number | null)[] }) {
  const v = room.view as any
  const n = names(room)
  if (v.kind === 'likely') {
    const counts = tally(votes.map(x => (x === null ? -1 : x)), n.length)
    const win = voteWinners(counts)
    return (
      <div className="grid gap-3 text-center justify-items-center gr-pop">
        <Crown size={34} className="gr-lime" />
        <h2 className="gr-marquee gr-lime" style={{ fontSize: 'clamp(34px, 10vw, 50px)' }}>{win.length ? win.map(i => n[i]).join(' and ') : 'Nobody'}</h2>
        <div className="gr-card w-full text-left">
          {rankBy(n, counts).filter(r => r.score > 0).map((r, i) => (
            <div key={r.index} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
              <span className="font-bold">{r.name}</span><span className="gr-num font-black">{r.score} {r.score === 1 ? 'vote' : 'votes'}</span>
            </div>
          ))}
        </div>
        <p className="gr-muted text-sm">Now they have to explain themselves.</p>
      </div>
    )
  }
  const options: string[] = v.options
  const voters = votes.filter(x => x !== null).length || 1
  return (
    <div className="grid gap-3 gr-pop">
      {options.map((text, side) => {
        const who = n.filter((_, i) => votes[i] === side)
        const pct = Math.round((who.length / voters) * 100)
        const color = v.kind === 'flags' ? (side ? 'var(--gr-good)' : 'var(--gr-red)') : side ? 'var(--gr-red)' : 'var(--gr-gold)'
        return (
          <div key={side} className="gr-frame rounded-[18px] p-5 grid gap-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-extrabold" style={{ fontSize: 20, lineHeight: 1.25 }}>{text}</p>
              <span className="gr-marquee gr-num" style={{ fontSize: 34, color }}>{pct}%</span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.06)' }}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color, transition: 'width .5s ease' }} />
            </div>
            <p className="text-sm gr-muted">{who.length ? who.join(', ') : 'Nobody'}</p>
          </div>
        )
      })}
    </div>
  )
}

function VoteResults({ room }: { room: PublicRoom }) {
  const v = room.view as any
  const n = names(room)
  const history: number[][] = v.history
  const bySeat = n.map((_, s) => history.map(row => row[s] ?? -1))
  let body: React.ReactNode
  if (v.kind === 'likely') {
    const titles = n.map((_, s) => history.filter(row => voteWinners(tally(row, n.length)).includes(s)).length)
    const top = leaders(titles)
    body = (
      <>
        <Award label="Most likely to do it all" names={top.map(i => n[i]).join(', ')} note={`${titles[top[0]]} titles`} />
        <Ranking rows={rankBy(n, titles)} unit={x => `${x} ${x === 1 ? 'title' : 'titles'}`} />
      </>
    )
  } else if (v.kind === 'flags') {
    const reds = sideCounts(bySeat, 0)
    const greens = sideCounts(bySeat, 1)
    const picky = leaders(reds)
    const easy = leaders(greens)
    body = (
      <>
        <Award label="Pickiest" names={picky.map(i => n[i]).join(', ')} note={`${reds[picky[0]]} red flags`} color="var(--gr-red)" />
        <Award label="Most forgiving" names={easy.map(i => n[i]).join(', ')} note={`${greens[easy[0]]} green flags`} color="var(--gr-good)" />
      </>
    )
  } else {
    const pairs = pairings(bySeat)
    // Sided with the majority, per seat.
    const crowd = n.map((_, s) => history.filter(row => {
      const a = row.filter(x => x === 0).length
      const b = row.filter(x => x === 1).length
      return a !== b && row[s] === (a > b ? 0 : 1)
    }).length)
    const top = leaders(crowd)
    const low = leaders(crowd, true)
    body = (
      <>
        {pairs[0] && <Award label="Twins tonight" names={`${n[pairs[0].a]} and ${n[pairs[0].b]}`} note={`Same pick ${pairs[0].pct}% of the time`} />}
        {top.length < n.length && <Award label="Crowd pleaser" names={top.map(i => n[i]).join(', ')} note={`Sided with the majority ${crowd[top[0]]} times`} color="var(--gr-good)" />}
        {top.length < n.length && <Award label="Wild card" names={low.map(i => n[i]).join(', ')} note="Went their own way the most" color="var(--gr-red)" />}
      </>
    )
  }
  return (
    <div className="grid gap-3 text-center justify-items-center">
      <h1 className="gr-marquee" style={{ fontSize: 36 }}>The table has spoken</h1>
      {body}
    </div>
  )
}
