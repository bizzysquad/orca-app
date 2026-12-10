import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { loadSite, toPublicSite } from '@/lib/crooked/db'
import { formFor, registrationWindow, type RegKind } from '@/lib/crooked/events'
import { listPublicEvents, spotsLeft } from '@/lib/crooked/eventsDb'
import SiteHeader from '../../_components/SiteHeader'
import { Flyer, WhenWhere } from './EventBits'
import { loadPublicEvent } from './loadEvent'
import RegisterForm, { type FormEvent } from './RegisterForm'

// Shared by /events/<slug>/apply (performers) and /events/<slug>/team.
export default async function RegisterPage({ slug, kind }: { slug: string; kind: RegKind }) {
  const found = await loadPublicEvent(slug)
  if (!found) notFound()
  const { ev } = found
  const [{ site }, { events }, left] = await Promise.all([loadSite(), listPublicEvents(), spotsLeft(ev, kind).catch(() => null)])
  const s = toPublicSite(site).settings
  const win = registrationWindow(ev, kind)
  const { fields, agreements } = formFor(ev, kind)
  const formEvent: FormEvent = {
    slug: ev.slug,
    name: ev.name,
    event_date: ev.event_date,
    feeCents: kind === 'artist' ? ev.data.feeCents : 0,
    paymentTiming: ev.data.paymentTiming,
    autoApprove: kind === 'artist' ? ev.data.autoApproveArtists : ev.data.autoApproveTeam,
    full: left === 0,
    fields,
    agreements,
    roles: ev.data.teamRoles,
    hasTerms: !!ev.data.terms.trim(),
  }
  const others = events.filter(o => registrationWindow(o, kind).open).map(o => ({ slug: o.slug, name: o.name, event_date: o.event_date }))

  return (
    <>
      <SiteHeader wordmarkUrl={s.logoWordmarkUrl} announcement={s.announcement} />
      <section className="cr-grain">
        <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 md:pt-10">
          <Link href={`/crookedrumor/events/${ev.slug}`} className="inline-flex items-center gap-1.5 text-sm font-black uppercase hover:text-[var(--cr-red)]">
            <ArrowLeft size={16} strokeWidth={3} /> Event details
          </Link>
          <div className="mt-5 flex gap-4 items-center">
            <div className="w-20 h-24 md:w-24 md:h-28 shrink-0 rounded-xl overflow-hidden border-[3px] border-[var(--cr-ink)]">
              <Flyer ev={ev} className="!p-1 [&>span]:!text-xs" />
            </div>
            <div className="min-w-0">
              <div className="cr-label text-[var(--cr-red)]">{kind === 'artist' ? 'Apply to perform' : 'Join the event team'}</div>
              <h1 className="cr-display text-[clamp(30px,6vw,52px)] mt-1">{ev.name}</h1>
            </div>
          </div>
          <div className="mt-4">
            <WhenWhere ev={ev} compact />
          </div>
          {kind === 'team' && (
            <p className="mt-5 text-lg text-[var(--cr-ink-soft)]">Help us make it happen. Volunteers and future team members are welcome. Tell us how you want to help and we will be in touch.</p>
          )}

          <div className="mt-8">
            {win.open ? (
              <RegisterForm event={formEvent} kind={kind} otherEvents={others} />
            ) : (
              <div className="cr-card p-8 text-center">
                <p className="cr-display text-2xl">{win.reason}</p>
                <Link href="/crookedrumor/events" className="cr-btn cr-btn-ink mt-6">See other events</Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
