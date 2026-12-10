import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, Mic, Ticket, Users } from 'lucide-react'
import { fmtMoney, formatEventDate, registrationWindow, type CrEvent } from '@/lib/crooked/events'
import type { SiteSettings } from '@/lib/crooked/types'
import SiteHeader from '../../_components/SiteHeader'
import { Flyer, StatusStamp, WhenWhere } from './EventBits'
import ShareBar from './ShareBar'

// The public event page body. Kept free of data loading so it renders the
// same from the real route and from previews.
export default function EventView({ ev, preview, settings: s, artistLeft, teamLeft }: { ev: CrEvent; preview: boolean; settings: SiteSettings; artistLeft: number | null; teamLeft: number | null }) {
  const d = ev.data
  const artistWin = registrationWindow(ev, 'artist')
  const teamWin = registrationWindow(ev, 'team')
  const base = `/crookedrumor/events/${ev.slug}`
  const showTickets = !!d.ticketUrl && ev.status !== 'cancelled' && ev.status !== 'completed'

  return (
    <>
      <SiteHeader wordmarkUrl={s.logoWordmarkUrl} announcement={s.announcement} />
      {preview && (
        <div className="bg-[var(--cr-ink)] text-[var(--cr-paper)] text-center text-sm font-bold px-4 py-2">
          Admin preview. This event is {ev.archived ? 'archived' : 'a draft'} and hidden from the public.
        </div>
      )}
      <section className="cr-grain">
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 md:pt-10">
          <Link href="/crookedrumor/events" className="inline-flex items-center gap-1.5 text-sm font-black uppercase hover:text-[var(--cr-red)]">
            <ArrowLeft size={16} strokeWidth={3} /> All events
          </Link>

          <div className="mt-5 grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-8 md:gap-12 items-start">
            <div className="cr-card overflow-hidden md:sticky md:top-24">
              <div className={d.flyerUrl ? '' : 'aspect-[4/5]'}>
                <Flyer ev={ev} className={d.flyerUrl ? '!h-auto' : ''} />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusStamp ev={ev} />
                {d.eventType && <span className="cr-label text-[var(--cr-red)]">{d.eventType}</span>}
              </div>
              <h1 className="cr-display mt-4 text-[clamp(40px,7vw,76px)]">{ev.name}</h1>
              <div className="mt-6 cr-card-flat p-4 md:p-5">
                <WhenWhere ev={ev} />
              </div>

              {ev.status === 'cancelled' ? (
                <div className="mt-6 rounded-xl border-[3px] border-[var(--cr-red)] bg-[#fff1dc] p-4 font-bold">This event has been cancelled.</div>
              ) : (
                <div className="mt-6 grid gap-3">
                  {d.allowArtists && (
                    artistWin.open ? (
                      <Link href={`${base}/apply`} className="cr-btn cr-btn-red text-base">
                        <Mic size={18} strokeWidth={3} /> Apply to perform <ArrowRight size={18} strokeWidth={3} />
                      </Link>
                    ) : (
                      <div className="cr-btn cr-btn-paper text-base opacity-60 pointer-events-none"><Mic size={18} strokeWidth={3} /> Performer applications closed</div>
                    )
                  )}
                  {d.allowTeam && teamWin.open && (
                    <Link href={`${base}/team`} className="cr-btn cr-btn-ink text-base">
                      <Users size={18} strokeWidth={3} /> Join the event team
                    </Link>
                  )}
                  {showTickets && (
                    <a href={d.ticketUrl} target="_blank" rel="noreferrer" className="cr-btn cr-btn-paper text-base">
                      <Ticket size={18} strokeWidth={3} /> {d.ticketLabel || 'Get tickets'}
                      {d.ticketPriceText ? <span className="normal-case font-bold opacity-70">· {d.ticketPriceText}</span> : null}
                    </a>
                  )}
                  <div className="text-sm text-[var(--cr-muted)] font-bold space-y-1">
                    {d.allowArtists && artistWin.open && (
                      <>
                        {artistLeft !== null && <p>{artistLeft > 0 ? `${artistLeft} performer spot${artistLeft === 1 ? '' : 's'} left` : 'Lineup is full. New applications join the waitlist.'}</p>}
                        {d.feeCents > 0 && <p>Performer registration fee: {fmtMoney(d.feeCents)}{d.paymentTiming === 'after_approval' ? ', only if you are approved' : ', paid when you apply'}</p>}
                        {d.deadline && <p>Apply by {formatEventDate(d.deadline)}</p>}
                      </>
                    )}
                    {d.allowArtists && !artistWin.open && <p>{artistWin.reason}</p>}
                    {d.allowTeam && teamWin.open && teamLeft === 0 && <p>Event team is full. New sign ups join the waitlist.</p>}
                  </div>
                </div>
              )}

              {d.description && <div className="mt-8 text-lg leading-relaxed whitespace-pre-line text-[var(--cr-ink-soft)]">{d.description}</div>}

              {d.perks.filter(Boolean).length > 0 && (
                <div className="mt-8">
                  <h2 className="cr-display text-2xl">Artist perks</h2>
                  <ul className="mt-3 space-y-2">
                    {d.perks.filter(Boolean).map((p, i) => (
                      <li key={i} className="flex gap-2.5"><Check size={20} strokeWidth={3} className="shrink-0 text-[var(--cr-red)] mt-0.5" /> <span>{p}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              {d.requirements.filter(Boolean).length > 0 && (
                <div className="mt-8">
                  <h2 className="cr-display text-2xl">Performance requirements</h2>
                  <ul className="mt-3 space-y-2 list-disc pl-5 marker:text-[var(--cr-red)]">
                    {d.requirements.filter(Boolean).map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}

              {d.terms.trim() && (
                <details id="terms" className="mt-8 cr-card-flat p-4 scroll-mt-24">
                  <summary className="cursor-pointer font-black uppercase text-sm">Terms and conditions</summary>
                  <div className="mt-3 text-sm leading-relaxed whitespace-pre-line text-[var(--cr-ink-soft)]">{d.terms}</div>
                </details>
              )}

              <div className="mt-10">
                <div className="cr-label mb-2">Spread the word</div>
                <ShareBar path={base} name={ev.name} />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
