import { RoomScreen } from '../../_components/room/RoomScreen'

export const metadata = { title: 'Online table | GameRoom' }

export default function RoomPage({ params }: { params: { code: string } }) {
  return <RoomScreen code={params.code.toUpperCase()} />
}
