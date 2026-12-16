import { notFound } from 'next/navigation'
import { gameById } from '@/lib/gameroom/registry'
import { roomGame } from '@/lib/gameroom/rooms/core'
import { OpenTable } from '../../_components/room/OpenTable'

export function generateMetadata({ params }: { params: { game: string } }) {
  const g = gameById(params.game)
  return { title: g ? `${g.name} online | GameRoom` : 'GameRoom' }
}

export default function OnlinePage({ params }: { params: { game: string } }) {
  const game = gameById(params.game)
  if (!game || !game.modes.includes('online') || !roomGame(game.id)) notFound()
  return <OpenTable game={game} />
}
