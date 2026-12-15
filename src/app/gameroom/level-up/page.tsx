'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { SUGGESTION_CATEGORIES } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'
import { useNickname } from '../_components/guest'

export default function LevelUpPage() {
  const [nick] = useNickname()
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [nickname, setNickname] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => { if (nick && !nickname) setNickname(nick) }, [nick]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!category) return setError('Pick what your suggestion is about')
    if (message.trim().length < 3) return setError('Tell us a little more')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/gameroom/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message, nickname, website }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not send that. Try again.')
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
      <Shell active="levelup">
        <section className="gr-narrow pt-12 grid gap-5 justify-items-start">
          <span className="grid place-items-center rounded-full" style={{ width: 64, height: 64, background: 'var(--gr-lime)', color: 'var(--gr-lime-ink)' }}><Check size={34} /></span>
          <h1 className="gr-marquee" style={{ fontSize: 40 }}>Got it!</h1>
          <p className="gr-muted">Thanks for helping GameRoom level up. Every suggestion gets read.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => { setDone(false); setMessage(''); setCategory('') }}>Send another</button>
            <Link href="/gameroom" className="gr-btn gr-btn-go">Back to the games</Link>
          </div>
        </section>
      </Shell>
    )
  }

  return (
    <Shell active="levelup">
      <form className="gr-narrow pt-8 grid gap-6" onSubmit={submit} noValidate>
        <div>
          <p className="gr-eyebrow">Suggestion box</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(32px, 9vw, 48px)' }}>Help us level up</h1>
          <p className="gr-muted mt-2">Ideas, requests and problems go straight to DJ Maskoff. Suggestions stay private.</p>
        </div>

        <fieldset className="gr-field">
          <legend className="gr-label mb-2">What is it about?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUGGESTION_CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                className={`gr-btn ${category === c.id ? 'gr-btn-go' : 'gr-btn-soft'} justify-start text-left`}
                style={{ borderRadius: 14, fontSize: 15 }}
                aria-pressed={category === c.id}
                onClick={() => { setCategory(c.id); setError('') }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-msg">Your suggestion</label>
          <textarea id="gr-msg" className="gr-textarea" value={message} maxLength={1500} onChange={e => { setMessage(e.target.value); setError('') }} placeholder="Tell us what you have in mind" />
        </div>

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-nickname">Nickname <span className="gr-hint">(optional)</span></label>
          <input id="gr-nickname" className="gr-input" value={nickname} maxLength={40} onChange={e => setNickname(e.target.value)} autoComplete="nickname" />
        </div>

        <div className="gr-honey" aria-hidden="true">
          <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
        </div>

        {error && <p className="gr-error" role="alert">{error}</p>}
        <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send suggestion'}</button>
      </form>
    </Shell>
  )
}
