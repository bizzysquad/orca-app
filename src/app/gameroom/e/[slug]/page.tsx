'use client'

// QR code landing: /gameroom/e/<slug>. A live event is remembered on this
// phone so games, timers and mature settings follow the host's choices.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import type { PublicEvent } from '@/lib/gameroom/events'
import { BOOKING_URL, GAMES } from '@/lib/gameroom/registry'
import { Shell, NicknameSheet } from '../../_components/Shell'
import { GameCard } from '../../_components/GameCard'
import { useGuestEvent, useNickname } from '../../_components/guest'

export default function EventLanding({ params }: { params: { slug: string } }) {
  const [, setEvent] = useGuestEvent()
  const [nick] = useNickname()
  const [state, setState] = useState<{ status: 'loading' | 'ok' | 'missing' | 'error'; event?: PublicEvent }>({ status: 'loading' })
  const [naming, setNaming] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(`/api/gameroom/events?slug=${encodeURIComponent(params.slug)}`, { cache: 'no-store' })
      .then(async r => {
        const data = await r.json().catch(() => ({}))
        if (!alive) return
        if (r.status === 404) return setState({ status: 'missing' })
        if (!r.ok || !data.event) return setState({ status: 'error' })
        const ev = data.event as PublicEvent
        setState({ status: 'ok', event: ev })
        if (ev.status === 'live') {
          setEvent({ slug: ev.slug, name: ev.name, venue: ev.venue, games: ev.games, mature: ev.mature, timers: ev.timers })
        } else {
          setEvent(null)
        }
      })
      .catch(() => alive && setState({ status: 'error' }))
    return () => { alive = false }
  }, [params.slug, setEvent])

  useEffect(() => { if (state.status === 'ok' && state.event?.status === 'live' && !nick) setNaming(true) }, [state, nick])

  if (state.status === 'loading') {
    return <Shell><p className="gr-wrap pt-16 gr-muted" aria-live="polite">Finding your event...</p></Shell>
  }

  if (state.status !== 'ok' || !state.event) {
    return (
      <Shell>
        <section className="gr-narrow pt-12 grid gap-4">
          <h1 className="gr-marquee" style={{ fontSize: 32 }}>{state.status === 'missing' ? 'Event not found' : 'Could not load the event'}</h1>
          <p className="gr-muted">{state.status === 'missing' ? 'This code may be for an event that has not started yet.' : 'Check your signal and try again.'} The games are still open for casual play.</p>
          <Link href="/gameroom" className="gr-btn gr-btn-go justify-self-start">Go to the GameRoom</Link>
        </section>
      </Shell>
    )
  }

  const ev = state.event
  const ended = ev.status === 'ended'
  const games = GAMES.filter(g => ev.games.includes(g.id))

  return (
    <Shell active="events">
      <section className="gr-wrap pt-10 pb-4">
        <p className="gr-eyebrow">{ended ? 'This event has ended' : 'Live now'}</p>
        <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(38px, 11vw, 72px)' }}>{ev.name}</h1>
        {(ev.venue || ev.location) && (
          <p className="gr-muted mt-3 flex items-center gap-2"><MapPin size={16} />{[ev.venue, ev.location].filter(Boolean).join(', ')}</p>
        )}
        <p className="mt-4 max-w-xl">{ended
          ? 'Thanks for coming out. The games are still here for casual play any time.'
          : `Welcome to the GameRoom${nick ? `, ${nick}` : ''}. Pick a game below and get it going.`}</p>
        {ended && <a href={BOOKING_URL} className="gr-btn gr-btn-go mt-5">Book DJ Maskoff</a>}
      </section>
      <section className="gr-wrap py-6">
        <h2 className="gr-marquee mb-4" style={{ fontSize: 26 }}>{ended ? 'Keep playing' : 'Tonight\'s games'}</h2>
        <div className="gr-grid">{(ended ? GAMES.filter(g => g.status !== 'soon') : games).map(g => <GameCard key={g.id} game={g} />)}</div>
      </section>
      {naming && <NicknameSheet title={`Welcome to ${ev.name}! What should we call you?`} onClose={() => setNaming(false)} />}
    </Shell>
  )
}
