import { Shell } from '../_components/Shell'
import { GameLibrary } from './GameLibrary'
import { CategoryStrip } from '../_components/CategoryStrip'

export const metadata = { title: 'Explore | GameRoom' }

export default function AllGames() {
  return (
    <Shell active="games">
      <section className="gr-wrap pt-6 pb-2">
        <h1 className="gr-page-title">Explore</h1>
        <p className="gr-muted mt-2">Every game in the room. Tap one to play.</p>
      </section>
      <section className="gr-wrap pt-3 pb-2">
        <CategoryStrip />
      </section>
      <GameLibrary />
    </Shell>
  )
}
