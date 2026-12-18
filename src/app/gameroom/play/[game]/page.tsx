import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { gameById } from '@/lib/gameroom/registry'
import { Shell } from '../../_components/Shell'
import { GameArt } from '../../_components/GameArt'
import { DuelGame } from '../../_components/DuelGame'
import { QuizGame } from '../../_components/QuizGame'
import { TalkGame } from '../../_components/TalkGame'
import { PoisonGame } from '../../_components/PoisonGame'
import { HotSeatGame } from '../../_components/HotSeatGame'
import { WordRushGame } from '../../_components/WordRushGame'
import { MemoryGame } from '../../_components/MemoryGame'
import { DominoGame } from '../../_components/DominoGame'
import { CeeloGame } from '../../_components/CeeloGame'
import { CrapsGame } from '../../_components/CrapsGame'
import { BlackjackGame } from '../../_components/BlackjackGame'
import { TonkGame } from '../../_components/TonkGame'
import { PittyPatGame } from '../../_components/PittyPatGame'
import { SolitaireGame } from '../../_components/SolitaireGame'
import { MazeRushGame } from '../../_components/MazeRushGame'
import { BlockDistrictGame } from '../../_components/BlockDistrictGame'
import { NeverGame } from '../../_components/NeverGame'
import { TruthDareGame } from '../../_components/TruthDareGame'
import { LikelyGame } from '../../_components/LikelyGame'
import { FlagGame } from '../../_components/FlagGame'
import { ThisThatGame } from '../../_components/ThisThatGame'
import { KnowMeGame } from '../../_components/KnowMeGame'
import { HotTakeGame } from '../../_components/HotTakeGame'
import { TwoTruthsGame } from '../../_components/TwoTruthsGame'
import { StoryGame } from '../../_components/StoryGame'

export function generateMetadata({ params }: { params: { game: string } }) {
  const g = gameById(params.game)
  return { title: g ? `${g.name} | GameRoom` : 'GameRoom' }
}

export default function PlayPage({ params }: { params: { game: string } }) {
  const game = gameById(params.game)
  if (!game) notFound()
  if (game.status === 'external' && game.href) redirect(game.href)
  if (game.status === 'ready' && game.screen) {
    const Screen = {
      duel: DuelGame, quiz: QuizGame, talk: TalkGame, poison: PoisonGame, hotseat: HotSeatGame,
      rush: WordRushGame, memory: MemoryGame, domino: DominoGame, ceelo: CeeloGame, craps: CrapsGame, blackjack: BlackjackGame, tonk: TonkGame,
      pittypat: PittyPatGame, solitaire: SolitaireGame, maze: MazeRushGame, blocks: BlockDistrictGame,
      never: NeverGame, truthdare: TruthDareGame, likely: LikelyGame, flags: FlagGame, thisthat: ThisThatGame,
      knowme: KnowMeGame, hottake: HotTakeGame, twotruths: TwoTruthsGame, story: StoryGame,
    }[game.screen]
    return <Screen game={game} />
  }

  return (
    <Shell back="/gameroom/games">
      <section className="gr-narrow pt-8 grid gap-5">
        <div className="gr-card overflow-hidden">
          <GameArt id={game.id} accent={game.accent} className="gr-game-art" />
        </div>
        <div>
          <span className="gr-chip gr-chip-soon">Coming soon</span>
          <h1 className="gr-marquee mt-3" style={{ fontSize: 'clamp(32px, 9vw, 48px)' }}>{game.name}</h1>
          <p className="gr-muted mt-3">{game.about}</p>
        </div>
        <p>This one is still being built. Want a say in how it plays?</p>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/gameroom/games" className="gr-btn gr-btn-line">Play something else</Link>
          <Link href="/gameroom/level-up" className="gr-btn gr-btn-go">Share an idea</Link>
        </div>
      </section>
    </Shell>
  )
}
