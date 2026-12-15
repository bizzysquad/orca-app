// Card and play screen artwork: the game's icon on a lit lounge panel in the
// game's accent color. Pure CSS + inline SVG, nothing to download.

import { GameIcon } from './GameIcon'

export function GameArt({ id, accent, className }: { id: string; accent: string; className?: string }) {
  return (
    <div className={`gr-art ${className || ''}`} style={{ ['--tile' as string]: accent }} aria-hidden="true">
      <GameIcon id={id} size={96} className="gr-art-icon" />
    </div>
  )
}
