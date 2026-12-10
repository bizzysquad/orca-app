import type { Metadata } from 'next'
import { loadSite, toPublicSite } from '@/lib/crooked/db'
import { listPublicEvents } from '@/lib/crooked/eventsDb'
import { todayIn } from '@/lib/crooked/events'
import SiteHeader from '../_components/SiteHeader'
import { EventCard } from './_components/EventBits'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Events | Crooked Rumor',
  description: 'Showcases, live performances, and community events from Crooked Rumor. Apply to perform or join the event team.',
  openGraph: { title: 'Crooked Rumor Events', description: 'Apply to perform or join the event team.', images: ['/crookedrumors/badge.webp'] },
}

export default async function EventsPage() {
  const [{ site }, { events }] = await Promise.all([loadSite(), listPublicEvents()])
  const s = toPublicSite(site).settings
  const today = todayIn('America/New_York')
  const isPast = (e: (typeof events)[number]) => e.status === 'completed' || (!!e.event_date && e.event_date < today)
  const upcoming = events.filter(e => !isPast(e) && e.status !== 'cancelled')
  const past = events.filter(isPast).reverse().slice(0, 6)

  return (
    <>
      <SiteHeader wordmarkUrl={s.logoWordmarkUrl} announcement={s.announcement} />
      <section className="cr-grain">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-16 md:pt-14">
          <span className="cr-stamp text-[var(--cr-red)] text-xs md:text-sm">On the calendar</span>
          <h1 className="cr-display mt-5 text-[clamp(44px,9vw,96px)]">Crooked Rumor Events</h1>
          <p className="mt-4 max-w-2xl text-lg md:text-xl leading-relaxed text-[var(--cr-ink-soft)]">
            Showcases, live performances, and nights worth talking about. Pick an event to apply to perform, join the event team, or grab tickets.
          </p>

          {upcoming.length ? (
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcoming.map(ev => (
                <EventCard key={ev.id} ev={ev} />
              ))}
            </div>
          ) : (
            <div className="mt-10 cr-card p-8 text-center">
              <p className="cr-display text-2xl">No events posted right now</p>
              <p className="mt-2 text-[var(--cr-muted)]">New dates drop all the time. Follow us{s.instagram ? ` on Instagram` : ''} so you hear about the next one first.</p>
            </div>
          )}

          {past.length > 0 && (
            <>
              <h2 className="cr-display text-3xl mt-16">Past events</h2>
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 opacity-80">
                {past.map(ev => (
                  <EventCard key={ev.id} ev={ev} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  )
}
