'use client'

// Who's Most Likely To: read the card, then either everybody points on three
// and the reader taps who got the most fingers, or the phone goes around for a
// secret vote. Every card crowns somebody; the end shows who collected the most.

import { useState } from 'react'
import { Crown, RotateCcw, Settings2 } from 'lucide-react'
import { LIKELY, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { dealFrom, leaders, rankBy, tally, voteWinners } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { Award, DeckPicker, EndLinks, GameIntro, Handoff, Ranking, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const COUNTS = [8, 12, 16]
type Style = 'point' | 'secret'

export function LikelyGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(3)
  const [count, setCount] = useState(12)
  const [style, setStyle] = useState<Style>('point')

  const [phase, setPhase] = useState<'setup' | 'card' | 'cover' | 'vote' | 'reveal' | 'done'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [cards, setCards] = useState<SocialCard[]>([])
  const [index, setIndex] = useState(0)
  const [votes, setVotes] = useState<number[]>([])
  const [picked, setPicked] = useState<number[]>([])
  /** Card titles each player has collected. */
  const [titles, setTitles] = useState<string[][]>([])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    if (check.players.length < 3) return decks.setError('This one needs at least 3 players')
    setPlayers(check.players)
    setCards(dealFrom(LIKELY, decks.chosen, Math.random).slice(0, count))
    setIndex(0)
    setVotes([])
    setPicked([])
    setTitles(check.players.map(() => []))
    setPhase('card')
    countPlay(game.id, 'plays')
  }

  const crown = (winners: number[]) => {
    setTitles(t => t.map((list, i) => (winners.includes(i) ? [...list, cards[index].text] : list)))
    setPicked(winners)
    setPhase('reveal')
    sfx('right')
  }

  const vote = (who: number) => {
    const next = [...votes, who]
    setVotes(next)
    sfx('tap')
    if (next.length >= players.length) crown(voteWinners(tally(next, players.length)))
    else setPhase('cover')
  }

  const nextCard = () => {
    if (index + 1 >= cards.length) {
      setPhase('done')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    setIndex(index + 1)
    setVotes([])
    setPicked([])
    setPhase('card')
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">Who is playing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={3} max={12} />
          </div>
          <div className="gr-field">
            <span className="gr-label">How do you vote?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={style === 'point'} onClick={() => setStyle('point')}>Point on three</button>
              <button type="button" aria-pressed={style === 'secret'} onClick={() => setStyle('secret')}>Secret vote</button>
            </div>
            <p className="gr-hint">{style === 'point' ? 'Everyone points at once, the reader taps who got the most.' : 'Pass the phone. Nobody sees who voted for who.'}</p>
          </div>
          <Seg label="How many cards?" value={count} options={COUNTS} onChange={setCount} />
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'done') {
    const counts = titles.map(t => t.length)
    const top = leaders(counts)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-10 grid gap-5 text-center justify-items-center">
          <Crown size={40} className="gr-lime" />
          <h1 className="gr-marquee" style={{ fontSize: 36 }}>The table has spoken</h1>
          <Award label="Most likely to do it all" names={top.map(i => players[i]).join(', ')} note={`${counts[top[0]]} ${counts[top[0]] === 1 ? 'title' : 'titles'}`} />
          <Ranking rows={rankBy(players, counts)} unit={n => `${n} ${n === 1 ? 'title' : 'titles'}`} />
          <div className="gr-card gr-card-pad w-full text-left grid gap-3">
            {players.map((p, i) => titles[i].length > 0 && (
              <div key={i}>
                <p className="font-black gr-lime">{p}</p>
                <ul className="gr-muted text-sm grid gap-1 mt-1">{titles[i].map((t, k) => <li key={k}>Most likely to {t}</li>)}</ul>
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

  const card = cards[index]
  const progress = `${index + 1} of ${cards.length}`
  const vibe = VIBES.find(v => v.id === card.deck)

  if (phase === 'cover') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[votes.length]} note="Secret vote. Do not look at the last pick." onReady={() => setPhase('vote')} /></Shell>
  }

  if (phase === 'reveal') {
    const counts = tally(votes, players.length)
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-8 grid gap-5 text-center justify-items-center">
          <span className="gr-muted text-sm font-bold gr-num">{progress}</span>
          <p className="gr-muted">Most likely to {card.text}</p>
          {picked.length ? (
            <h1 className="gr-marquee gr-lime gr-pop" style={{ fontSize: 'clamp(38px, 11vw, 58px)' }}>{picked.map(i => players[i]).join(' and ')}</h1>
          ) : <h1 className="gr-marquee" style={{ fontSize: 34 }}>Nobody, apparently</h1>}
          {style === 'secret' && (
            <div className="gr-card w-full text-left">
              {rankBy(players, counts).filter(r => r.score > 0).map((r, i) => (
                <div key={r.index} className="flex justify-between px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined }}>
                  <span className="font-bold">{r.name}</span><span className="gr-num font-black">{r.score} {r.score === 1 ? 'vote' : 'votes'}</span>
                </div>
              ))}
            </div>
          )}
          <p className="gr-muted text-sm">Now they have to explain themselves.</p>
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={nextCard} autoFocus>{index + 1 >= cards.length ? 'See the results' : 'Next card'}</button>
        </section>
      </Shell>
    )
  }

  const voting = phase === 'vote'
  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-6 grid gap-5">
        <div className="flex items-center justify-between">
          <span className="gr-eyebrow">{vibe?.label}</span>
          <span className="gr-muted text-sm font-bold gr-num">{progress}</span>
        </div>
        <div key={card.id} className="gr-card gr-pop grid content-center gap-3 p-7" style={{ minHeight: 200, borderColor: 'var(--gr-line-hi)', background: vibe?.mature ? '#24131c' : 'var(--gr-surface)' }}>
          <p className="gr-marquee gr-italic" style={{ fontSize: 22, color: 'var(--gr-gold)' }}>Who is most likely to</p>
          <p className="font-extrabold" style={{ fontSize: 'clamp(24px, 7vw, 32px)', lineHeight: 1.25 }} aria-live="polite">{card.text}?</p>
        </div>
        {style === 'secret' && !voting ? (
          <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => setPhase('cover')}>Start the secret vote</button>
        ) : (
          <div className="grid gap-2">
            <p className="gr-label">{voting ? `${players[votes.length]}, who gets your vote?` : 'Count to three and point. Who got the most?'}</p>
            <div className="gr-picks">
              {players.map((p, i) => (
                <button key={i} type="button" className="gr-pick" onClick={() => (voting ? vote(i) : crown([i]))}><span className="truncate">{p}</span></button>
              ))}
            </div>
            {!voting && <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-center" onClick={() => crown([])}>It was a split, skip it</button>}
          </div>
        )}
      </section>
    </Shell>
  )
}
