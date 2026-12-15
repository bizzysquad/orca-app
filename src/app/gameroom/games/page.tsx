import { Shell } from '../_components/Shell'
import { GameLibrary } from './GameLibrary'

export const metadata = { title: 'All Games | GameRoom' }

export default function AllGames() {
  return (
    <Shell active="games">
      <section className="gr-wrap pt-8 pb-4">
        <p className="gr-eyebrow">The library</p>
        <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(36px, 10vw, 60px)' }}>All games</h1>
        <p className="gr-muted mt-2">Tap a game to play. Games marked Soon are on the way.</p>
      </section>
      <GameLibrary />
    </Shell>
  )
}
