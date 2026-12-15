import { GAMES } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'
import { GameCard } from '../_components/GameCard'

export const metadata = { title: 'All Games | GameRoom' }

const KINDS: { id: string; label: string }[] = [
  { id: 'strategy', label: 'Strategy' },
  { id: 'cards', label: 'Cards' },
  { id: 'trivia', label: 'Trivia' },
  { id: 'social', label: 'Social' },
  { id: 'word', label: 'Word' },
  { id: 'memory', label: 'Memory' },
]

export default function AllGames() {
  const ordered = [...GAMES].sort((a, b) => Number(a.status === 'soon') - Number(b.status === 'soon'))
  return (
    <Shell active="games">
      <section className="gr-wrap pt-8 pb-4">
        <p className="gr-eyebrow">The library</p>
        <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(36px, 10vw, 60px)' }}>All games</h1>
        <p className="gr-muted mt-2">Tap a game to play. Games marked Soon are on the way.</p>
      </section>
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
    </Shell>
  )
}
