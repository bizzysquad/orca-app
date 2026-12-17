import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { GameInfo } from '@/lib/gameroom/registry'
import { gameHref } from './GameCard'
import { GameIcon } from './GameIcon'

/** Game card: art on the left, name and one line, arrow on the right. */
export function GameTile({ game, href }: { game: GameInfo; wide?: boolean; href?: string }) {
  return (
    <Link href={href || gameHref(game)} className="gr-gcard" style={{ ['--tile' as string]: game.accent }}>
      <GameIcon id={game.id} className="gr-gcard-icon" />
      <span className="gr-gcard-text">
        <span className="gr-gcard-name">{game.name}</span>
        <span className="gr-gcard-hook">{game.hook}</span>
      </span>
      <ArrowRight size={20} className="gr-gcard-go" aria-hidden="true" />
    </Link>
  )
}
