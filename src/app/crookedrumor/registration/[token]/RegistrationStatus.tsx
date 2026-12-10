'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, Clock, CreditCard, Loader2, MapPin } from 'lucide-react'
import { fmtMoney, formatEventDate, formatTime, timeRange, type PaymentStatus, type RegStatus } from '@/lib/crooked/events'

interface View {
  registration: {
    kind: 'artist' | 'team'
    status: RegStatus
    name: string
    email: string
    payment_status: PaymentStatus
    fee_cents: number
    amount_paid_cents: number
    amount_due_cents: number
    slot_time: string
    created_at: string
  }
  event: {
    slug: string
    name: string
    status: string
    event_date: string | null
    startTime: string
    endTime: string
    checkInTime: string
    venueName: string
    venueAddress: string
    flyerUrl: string
    autoApprove: boolean
  }
}

const HEADLINE: Record<RegStatus, string> = {
  pending: 'Under review',
  approved: "You're in",
  waitlisted: 'On the waitlist',
  declined: 'Not this time',
  withdrawn: 'Withdrawn',
}

export default function RegistrationStatus({ token, contactEmail }: { token: string; contactEmail: string }) {
  const [view, setView] = useState<View | null>(null)
  const [missing, setMissing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const [canceled, setCanceled] = useState(false)

  const load = useCallback(async () => {
    const params = new URLSearchParams(window.location.search)
    setCanceled(params.has('canceled'))
    const sid = params.get('session_id')
    const res = await fetch(`/api/crookedrumors/registration/${token}${sid ? `?session_id=${encodeURIComponent(sid)}` : ''}`, { cache: 'no-store' })
    if (!res.ok) return setMissing(true)
    setView(await res.json())
    // Drop session_id so a refresh does not re-verify.
    if (sid || params.has('canceled')) window.history.replaceState(null, '', window.location.pathname)
  }, [token])

  useEffect(() => { load() }, [load])

  async function pay() {
    setPaying(true)
    setError('')
    try {
      const res = await fetch(`/api/crookedrumors/registration/${token}/pay`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) throw new Error(data.error || 'Could not start payment')
      window.location.href = data.url
    } catch (err: any) {
      setError(err.message)
      setPaying(false)
      load()
    }
  }

  if (missing) {
    return (
      <div className="cr-card p-8 text-center">
        <p className="cr-display text-2xl">We could not find that registration</p>
        <p className="mt-2 text-[var(--cr-muted)]">Double check the link in your email{contactEmail ? `, or email us at ${contactEmail}` : ''}.</p>
      </div>
    )
  }
  if (!view) return <div className="py-24 flex justify-center"><Loader2 className="animate-spin" size={32} /></div>

  const { registration: r, event: e } = view
  const cancelled = e.status === 'cancelled'
  const due = r.amount_due_cents
  const body =
    cancelled
      ? 'This event has been cancelled. If you paid a fee, we will reach out about your refund.'
      : r.status === 'approved'
        ? r.kind === 'artist' ? 'Your performance spot is confirmed.' : 'You are on the event team.'
        : r.status === 'pending'
          ? due > 0 && r.payment_status === 'due'
            ? 'Finish your registration by paying the fee below. Your application is reviewed after payment.'
            : `We got your ${r.kind === 'artist' ? 'application' : 'sign up'} and will email you with a decision. Submitting does not guarantee a spot.`
          : r.status === 'waitlisted'
            ? 'Every spot is filled right now. If one opens up, we will reach out right away.'
            : r.status === 'declined'
              ? 'We are not able to offer you a spot for this event. We would love to see you apply for future events.'
              : 'This registration was withdrawn.'

  return (
    <div className="space-y-5">
      <div className="cr-card p-6 md:p-8">
        <div className="cr-label text-[var(--cr-red)]">{r.kind === 'artist' ? 'Performer application' : 'Event team'} · {r.name}</div>
        <h1 className="cr-display text-[clamp(34px,7vw,56px)] mt-2">{cancelled ? 'Event cancelled' : HEADLINE[r.status]}</h1>
        <p className="mt-3 text-lg text-[var(--cr-ink-soft)]">{body}</p>
        {canceled && due > 0 && <p className="mt-3 font-bold text-[var(--cr-red)]">Payment was not completed. You can try again below.</p>}

        {!cancelled && due > 0 && r.status !== 'declined' && r.status !== 'withdrawn' && (
          <div className="mt-6 rounded-xl bg-[var(--cr-tan)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="cr-label">Registration fee due</div>
                <div className="cr-display text-3xl mt-1">{fmtMoney(due)}</div>
              </div>
              <button onClick={pay} disabled={paying} className="cr-btn cr-btn-red">
                {paying ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} strokeWidth={3} />} Pay now
              </button>
            </div>
            {error && <p className="mt-2 text-sm font-bold text-[var(--cr-red)]">{error}</p>}
          </div>
        )}
        {r.payment_status === 'paid' && <p className="mt-4 font-bold text-green-800">Paid {fmtMoney(r.amount_paid_cents)}. Thank you!</p>}
        {r.payment_status === 'waived' && r.fee_cents > 0 && <p className="mt-4 font-bold text-green-800">Your fee was waived.</p>}
      </div>

      <div className="cr-card-flat p-5 space-y-2.5">
        <Link href={`/crookedrumor/events/${e.slug}`} className="cr-display text-2xl hover:text-[var(--cr-red)]">{e.name}</Link>
        <div className="flex gap-2.5 items-start"><CalendarDays size={18} className="text-[var(--cr-red)] mt-0.5 shrink-0" /> {formatEventDate(e.event_date)}</div>
        {timeRange(e) && <div className="flex gap-2.5 items-start"><Clock size={18} className="text-[var(--cr-red)] mt-0.5 shrink-0" /> {timeRange(e)}{r.status === 'approved' && e.checkInTime ? ` · Check in ${formatTime(e.checkInTime)}` : ''}</div>}
        {r.status === 'approved' && r.slot_time && <div className="font-bold">Your set time: {r.slot_time}</div>}
        {(e.venueName || e.venueAddress) && (
          <div className="flex gap-2.5 items-start"><MapPin size={18} className="text-[var(--cr-red)] mt-0.5 shrink-0" /> {[e.venueName, e.venueAddress].filter(Boolean).join(', ')}</div>
        )}
      </div>
      {contactEmail && <p className="text-sm text-[var(--cr-muted)] text-center">Questions? Email <a className="underline" href={`mailto:${contactEmail}`}>{contactEmail}</a></p>}
    </div>
  )
}
