'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { REVIEW_MAX } from '@/lib/gameroom/reviews'
import { BOOKING_URL } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'
import { Stars } from '../_components/Stars'
import { useNickname } from '../_components/guest'

export default function ReviewPage() {
  const [nick] = useNickname()
  const [name, setName] = useState('')
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [eventName, setEventName] = useState('')
  const [music, setMusic] = useState(0)
  const [fun, setFun] = useState(0)
  const [games, setGames] = useState(0)
  const [publicOk, setPublicOk] = useState(true)
  const [website, setWebsite] = useState('') // honeypot
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => { if (nick && !name) setName(nick) }, [nick]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return setError('Tap the stars to rate your night')
    if (review.trim().length < 3) return setError('Write a few words about your experience')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'gameroom', name, rating, review, event_name: eventName,
          rating_music: music || null, rating_entertainment: fun || null, rating_games: games || null,
          public_ok: publicOk, website,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not send your review. Try again.')
      setDone(true)
      window.scrollTo({ top: 0 })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Shell active="review">
        <section className="gr-narrow pt-12 grid gap-5 justify-items-start">
          <span className="grid place-items-center rounded-full" style={{ width: 64, height: 64, background: 'var(--gr-lime)', color: 'var(--gr-lime-ink)' }}><Check size={34} /></span>
          <h1 className="gr-marquee" style={{ fontSize: 40 }}>Thank you!</h1>
          <p className="gr-muted">{publicOk ? 'Your review shows up on the DJ Maskoff website once it has been checked.' : 'Your review goes straight to DJ Maskoff and stays private.'}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/gameroom" className="gr-btn gr-btn-go">Back to the games</Link>
            <a href={BOOKING_URL} className="gr-btn gr-btn-line">Book DJ Maskoff</a>
          </div>
        </section>
      </Shell>
    )
  }

  return (
    <Shell active="review">
      <form className="gr-narrow pt-8 grid gap-6" onSubmit={submit} noValidate>
        <div>
          <p className="gr-eyebrow">Leave a review</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(32px, 9vw, 48px)' }}>How was the night?</h1>
          <p className="gr-muted mt-2">No account needed. Honest reviews welcome, good or bad.</p>
        </div>

        <div className="gr-field">
          <span className="gr-label">Overall</span>
          <Stars label="Overall rating" value={rating} onChange={n => { setRating(n); setError('') }} />
        </div>

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-review">Your review</label>
          <textarea id="gr-review" className="gr-textarea" value={review} maxLength={REVIEW_MAX} onChange={e => { setReview(e.target.value); setError('') }} placeholder="The music, the crowd, the games..." />
        </div>

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-name">Name or nickname <span className="gr-hint">(optional)</span></label>
          <input id="gr-name" className="gr-input" value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="Shown as Guest if left blank" autoComplete="nickname" />
        </div>

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-event">Which event? <span className="gr-hint">(optional)</span></label>
          <input id="gr-event" className="gr-input" value={eventName} maxLength={80} onChange={e => setEventName(e.target.value)} placeholder="Venue or party name" />
        </div>

        <fieldset className="gr-card gr-card-pad grid gap-4">
          <legend className="gr-label px-1">Rate the details <span className="gr-hint">(optional)</span></legend>
          {([['Music', music, setMusic], ['Entertainment', fun, setFun], ['Games', games, setGames]] as const).map(([label, v, set]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{label}</span>
              <Stars label={`${label} rating`} value={v} onChange={set} small optional />
            </div>
          ))}
        </fieldset>

        <div className="gr-field">
          <span className="gr-label">Show it on the DJ Maskoff website?</span>
          <div className="gr-seg">
            <button type="button" aria-pressed={publicOk} onClick={() => setPublicOk(true)}>Yes, share it</button>
            <button type="button" aria-pressed={!publicOk} onClick={() => setPublicOk(false)}>Keep it private</button>
          </div>
        </div>

        <div className="gr-honey" aria-hidden="true">
          <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
        </div>

        {error && <p className="gr-error" role="alert">{error}</p>}
        <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send review'}</button>
        <p className="gr-hint">Reviews are checked before they appear publicly. We remove spam, abuse and personal details, not honest opinions.</p>
      </form>
    </Shell>
  )
}
