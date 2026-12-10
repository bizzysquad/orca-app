import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { loadSite, toPublicSite } from '@/lib/crooked/db'
import { formatEventDate } from '@/lib/crooked/events'
import { spotsLeft } from '@/lib/crooked/eventsDb'
import EventView from '../_components/EventView'
import { loadPublicEvent } from '../_components/loadEvent'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const found = await loadPublicEvent(params.slug)
  if (!found) return { title: 'Event not found | Crooked Rumor' }
  const { ev } = found
  const description = `${formatEventDate(ev.event_date)}${ev.data.venueName ? ` at ${ev.data.venueName}` : ''}. ${ev.data.description.slice(0, 140)}`.trim()
  return {
    title: `${ev.name} | Crooked Rumor`,
    description,
    robots: ev.visibility === 'private' || found.preview ? { index: false } : undefined,
    openGraph: { title: ev.name, description, images: [ev.data.flyerUrl || '/crookedrumors/badge.webp'] },
    twitter: { card: 'summary_large_image', title: ev.name, description, images: [ev.data.flyerUrl || '/crookedrumors/badge.webp'] },
  }
}

export default async function EventPage({ params }: { params: { slug: string } }) {
  const found = await loadPublicEvent(params.slug)
  if (!found) notFound()
  const { ev, preview } = found
  const [{ site }, artistLeft, teamLeft] = await Promise.all([loadSite(), spotsLeft(ev, 'artist').catch(() => null), spotsLeft(ev, 'team').catch(() => null)])
  return <EventView ev={ev} preview={preview} settings={toPublicSite(site).settings} artistLeft={artistLeft} teamLeft={teamLeft} />
}
