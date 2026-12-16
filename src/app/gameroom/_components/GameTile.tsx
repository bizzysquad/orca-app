import Link from 'next/link'
import type { GameInfo } from '@/lib/gameroom/registry'
import { gameHref } from './GameCard'
import { GameIcon } from './GameIcon'

/** Gold framed lounge tile. Lays out as icon over name when narrow, side by side when wide. */
export function GameTile({ game, wide, href }: { game: GameInfo; wide?: boolean; href?: string }) {
  return (
    <Link href={href || gameHref(game)} className="gr-tile" data-wide={wide ? 'true' : undefined} style={{ ['--tile' as string]: game.accent }}>
      <span className="gr-tile-in">
        <GameIcon id={game.id} className="gr-tile-icon" />
        <span className="grid">
          <span className="gr-tile-name">{game.name}</span>
          <span className="gr-tile-sub">{game.tag}</span>
        </span>
      </span>
    </Link>
  )
}
