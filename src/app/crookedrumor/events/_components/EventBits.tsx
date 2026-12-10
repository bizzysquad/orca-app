import Link from 'next/link'
import { CalendarDays, Clock, MapPin } from 'lucide-react'
import { EVENT_STATUS_LABELS, formatEventDate, timeRange, type CrEvent } from '@/lib/crooked/events'

export function StatusStamp({ ev, className = '' }: { ev: Pick<CrEvent, 'status'>; className?: string }) {
  const tone =
    ev.status === 'registration_open'
      ? 'text-green-800'
      : ev.status === 'cancelled'
        ? 'text-[var(--cr-red)]'
        : ev.status === 'completed' || ev.status === 'registration_closed'
          ? 'text-[var(--cr-muted)]'
          : 'text-[var(--cr-ink)]'
  return <span className={`cr-stamp text-[11px] ${tone} ${className}`}>{EVENT_STATUS_LABELS[ev.status]}</span>
}

export function Flyer({ ev, className = '' }: { ev: Pick<CrEvent, 'name' | 'data'>; className?: string }) {
  return ev.data.flyerUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ev.data.flyerUrl} alt={`${ev.name} flyer`} className={`w-full h-full object-cover ${className}`} />
  ) : (
    <div className={`w-full h-full bg-[var(--cr-ink)] text-[var(--cr-paper)] flex items-center justify-center p-6 ${className}`}>
      <span className="cr-display text-3xl text-center leading-none">{ev.name}</span>
    </div>
  )
}

export function WhenWhere({ ev, compact }: { ev: Pick<CrEvent, 'event_date' | 'data'>; compact?: boolean }) {
  const row = 'flex items-start gap-2.5'
  return (
    <div className={compact ? 'space-y-1.5 text-sm' : 'space-y-3 text-[15px] md:text-base'}>
      <div className={row}>
        <CalendarDays size={compact ? 16 : 19} className="shrink-0 mt-0.5 text-[var(--cr-red)]" />
        <span className="font-bold">{formatEventDate(ev.event_date)}</span>
      </div>
      {timeRange(ev.data) && (
        <div className={row}>
          <Clock size={compact ? 16 : 19} className="shrink-0 mt-0.5 text-[var(--cr-red)]" />
          <span>{timeRange(ev.data)}</span>
        </div>
      )}
      {(ev.data.venueName || ev.data.venueAddress) && (
        <div className={row}>
          <MapPin size={compact ? 16 : 19} className="shrink-0 mt-0.5 text-[var(--cr-red)]" />
          <span>
            {ev.data.venueName && <span className="font-bold">{ev.data.venueName}</span>}
            {ev.data.venueName && ev.data.venueAddress && !compact ? <br /> : ev.data.venueName && ev.data.venueAddress ? ', ' : null}
            {ev.data.venueAddress &&
              (compact ? (
                ev.data.venueAddress
              ) : (
                <a className="underline decoration-2 underline-offset-2 hover:text-[var(--cr-red)]" href={`https://maps.google.com/?q=${encodeURIComponent(`${ev.data.venueName} ${ev.data.venueAddress}`)}`} target="_blank" rel="noreferrer">
                  {ev.data.venueAddress}
                </a>
              ))}
          </span>
        </div>
      )}
    </div>
  )
}

export function EventCard({ ev }: { ev: CrEvent }) {
  return (
    <Link href={`/crookedrumor/events/${ev.slug}`} className="cr-card overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform">
      <div className="aspect-[4/5] border-b-[3px] border-[var(--cr-ink)] relative">
        <Flyer ev={ev} />
        <div className="absolute top-3 left-3 bg-[var(--cr-paper)] rounded-lg px-1 py-0.5">
          <StatusStamp ev={ev} className="!rotate-0" />
        </div>
      </div>
      <div className="p-4 flex-1 flex flex-col gap-3">
        <div>
          {ev.data.eventType && <div className="cr-label text-[var(--cr-red)]">{ev.data.eventType}</div>}
          <h3 className="cr-display text-2xl mt-1">{ev.name}</h3>
        </div>
        <WhenWhere ev={ev} compact />
        <span className="mt-auto text-sm font-black uppercase text-[var(--cr-red)]">View event →</span>
      </div>
    </Link>
  )
}
