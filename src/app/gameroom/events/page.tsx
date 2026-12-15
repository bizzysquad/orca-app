'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MapPin, Radio } from 'lucide-react'
import type { PublicEvent } from '@/lib/gameroom/events'
import { BOOKING_URL } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'

export default function LiveEvents() {
  const [events, setEvents] = useState<PublicEvent[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetch('/api/gameroom/events', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => setEvents(d.events || []))
      .catch(() => setFailed(true))
  }, [])

  return (
    <Shell active="events">
      <section className="gr-narrow pt-8 grid gap-5">
        <div>
          <p className="gr-eyebrow">Live events</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>What&apos;s on</h1>
          <p className="gr-muted mt-2">At a DJ Maskoff event? Tap it below or scan the QR code at the venue to join tonight&apos;s games.</p>
        </div>
        {failed && <p className="gr-error">Could not load events. Check your signal and try again.</p>}
        {events === null && !failed && <p className="gr-muted" aria-live="polite">Loading...</p>}
        {events?.length === 0 && (
          <div className="gr-card gr-card-pad grid gap-3">
            <p className="font-bold">No live events right now.</p>
            <p className="gr-muted">The games are always open for casual play. Want GameRoom at your party?</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/gameroom/games" className="gr-btn gr-btn-go gr-btn-sm">Play now</Link>
              <a href={BOOKING_URL} className="gr-btn gr-btn-line gr-btn-sm">Book DJ Maskoff</a>
            </div>
          </div>
        )}
        {events?.map(ev => (
          <Link key={ev.slug} href={`/gameroom/e/${ev.slug}`} className="gr-card gr-card-pad grid gap-2 no-underline" style={{ color: 'inherit', borderColor: 'var(--gr-line-hi)' }}>
            <span className="gr-chip" style={{ color: 'var(--gr-lime)', borderColor: 'var(--gr-lime)', justifySelf: 'start' }}><Radio size={13} />Live now</span>
            <span className="gr-marquee" style={{ fontSize: 26 }}>{ev.name}</span>
            {(ev.venue || ev.location) && <span className="gr-muted flex items-center gap-2"><MapPin size={15} />{[ev.venue, ev.location].filter(Boolean).join(', ')}</span>}
            <span className="font-bold gr-lime">Join the games</span>
          </Link>
        ))}
      </section>
    </Shell>
  )
}
