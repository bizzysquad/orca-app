import Link from 'next/link'
import { MODE_LABEL, type GameInfo } from '@/lib/gameroom/registry'
import { GameArt } from './GameArt'

export function gameHref(g: GameInfo): string {
  return g.status === 'external' && g.href ? g.href : `/gameroom/play/${g.id}`
}

export function GameCard({ game }: { game: GameInfo }) {
  const soon = game.status === 'soon'
  const body = (
    <>
      <GameArt id={game.id} accent={game.accent} className="gr-game-art" />
      <div className="gr-game-body">
        <div className="flex items-start justify-between gap-3">
          <h3 className="gr-marquee gr-game-title">{game.name}</h3>
          {soon && <span className="gr-chip gr-chip-soon">Soon</span>}
        </div>
        <p className="gr-muted" style={{ fontSize: 15 }}>{game.hook}</p>
        <div className="flex flex-wrap gap-2">
          {game.modes.map(m => <span key={m} className="gr-chip">{MODE_LABEL[m]}</span>)}
          <span className="gr-chip">{game.players} players</span>
        </div>
      </div>
    </>
  )
  if (soon) {
    return <div className="gr-game" data-soon="true" aria-label={`${game.name}, coming soon`}>{body}</div>
  }
  return <Link href={gameHref(game)} className="gr-game">{body}</Link>
}
