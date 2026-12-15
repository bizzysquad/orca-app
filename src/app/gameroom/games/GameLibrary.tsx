'use client'

import { GAMES } from '@/lib/gameroom/registry'
import { GameCard } from '../_components/GameCard'
import { EventBanner } from '../_components/Shell'
import { useGuestEvent } from '../_components/guest'

const KINDS: { id: string; label: string }[] = [
  { id: 'trivia', label: 'Trivia' },
  { id: 'social', label: 'Social' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'cards', label: 'Cards' },
  { id: 'tabletop', label: 'Dominoes and Dice' },
  { id: 'word', label: 'Word' },
  { id: 'memory', label: 'Memory' },
]

export function GameLibrary() {
  const [event] = useGuestEvent()
  // At an event, hide the games the host turned off.
  const visible = GAMES.filter(g => !event || g.status === 'soon' || event.games.includes(g.id))
  const ordered = [...visible].sort((a, b) => Number(a.status === 'soon') - Number(b.status === 'soon'))
  return (
    <>
      <EventBanner />
      {KINDS.map(k => {
        const list = ordered.filter(g => g.kind === k.id)
        if (!list.length) return null
        return (
          <section key={k.id} className="gr-wrap py-4" aria-label={k.label}>
            <h2 className="gr-eyebrow mb-3">{k.label}</h2>
            <div className="gr-grid">{list.map(g => <GameCard key={g.id} game={g} />)}</div>
          </section>
        )
      })}
    </>
  )
}
