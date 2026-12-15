'use client'

// Wraps a game screen. If the guest joined an event where the host turned this
// game off, say so instead of starting it.

import Link from 'next/link'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { useGuestEvent } from './guest'

export function GameGate({ game, children }: { game: GameInfo; children: React.ReactNode }) {
  const [event, setEvent] = useGuestEvent()
  if (!event || event.games.includes(game.id)) return <>{children}</>
  return (
    <Shell back="/gameroom/games">
      <section className="gr-narrow pt-10 grid gap-4">
        <h1 className="gr-marquee" style={{ fontSize: 32 }}>{game.name} is off tonight</h1>
        <p className="gr-muted">The host turned this game off for {event.name}. Try one of tonight&apos;s games, or leave the event to play anything.</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="gr-btn gr-btn-line" onClick={() => setEvent(null)}>Leave event</button>
          <Link href="/gameroom/games" className="gr-btn gr-btn-go">Tonight&apos;s games</Link>
        </div>
      </section>
    </Shell>
  )
}
