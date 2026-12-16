'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Check, Music, HandCoins } from 'lucide-react'
import { ARTIST_MAX, money, NOTE_MAX, REQUEST_RULES, SONG_MAX, TIERS, TIP_MAX, TIP_MIN, TIP_PRESETS, tipCents, type Tier } from '@/lib/gameroom/requests'
import { NICK_MAX } from '@/lib/gameroom/filter'
import { Shell } from '../_components/Shell'
import { useNickname } from '../_components/guest'

type Mode = 'request' | 'tip'

export default function RequestPage() {
  const [nick] = useNickname()
  const [mode, setMode] = useState<Mode>('request')
  const [song, setSong] = useState('')
  const [artist, setArtist] = useState('')
  const [tier, setTier] = useState<Tier['id']>('free')
  const [tip, setTip] = useState<number | 'other'>(500)
  const [other, setOther] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => { if (nick && !name) setName(nick) }, [nick]) // eslint-disable-line react-hooks/exhaustive-deps

  // Back from Stripe without paying.
  useEffect(() => {
    const canceled = new URLSearchParams(window.location.search).get('canceled')
    if (canceled) {
      if (canceled === 'tip') setMode('tip')
      setNotice('Payment canceled. Nothing was charged.')
      window.history.replaceState(null, '', '/gameroom/request')
    }
  }, [])

  const chosen = TIERS.find(t => t.id === tier)!
  const tipAmount = tip === 'other' ? tipCents(other) : tip
  const cta = mode === 'tip'
    ? (tipAmount && tipAmount >= TIP_MIN ? `Tip ${money(tipAmount)}` : 'Tip the DJ')
    : chosen.cents ? `Pay ${money(chosen.cents)} and request` : 'Send free request'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    if (mode === 'request' && !song.trim()) return setError('What song do you want to hear?')
    if (mode === 'tip') {
      if (tipAmount === null || tipAmount < TIP_MIN) return setError(`Tips start at ${money(TIP_MIN)}`)
      if (tipAmount > TIP_MAX) return setError(`Tips go up to ${money(TIP_MAX)}`)
    }
    setBusy(true)
    try {
      const body = mode === 'tip'
        ? { kind: 'tip', cents: tipAmount, name, note, website }
        : { kind: tier, song, artist, name, note, website }
      const res = await fetch('/api/gameroom/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not send that. Try again.')
      if (data.url) {
        window.location.href = data.url
        return // keep the button busy while Stripe loads
      }
      setDone(true)
      window.scrollTo({ top: 0 })
    } catch (err: any) {
      setError(err.message)
    }
    setBusy(false)
  }

  if (done) {
    return (
      <Shell active="request">
        <section className="gr-narrow pt-12 grid gap-5 justify-items-start">
          <span className="grid place-items-center rounded-full" style={{ width: 64, height: 64, background: 'var(--gr-lime)', color: 'var(--gr-lime-ink)' }}><Check size={34} /></span>
          <h1 className="gr-marquee" style={{ fontSize: 40 }}>On the list!</h1>
          <p className="gr-muted"><b style={{ color: 'var(--gr-text)' }}>{song.trim()}</b>{artist.trim() ? ` by ${artist.trim()}` : ''} is on the DJ&apos;s list. Free requests are not guaranteed to play. Want it for sure? Make it a paid request.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="gr-btn gr-btn-line" onClick={() => { setDone(false); setSong(''); setArtist(''); setNote(''); setTier('free') }}>Request another</button>
            <Link href="/gameroom" className="gr-btn gr-btn-go">Back to the games</Link>
          </div>
        </section>
      </Shell>
    )
  }

  return (
    <Shell active="request">
      <form className="gr-narrow pt-8 grid gap-6" onSubmit={submit} noValidate>
        <div>
          <p className="gr-eyebrow">DJ Maskoff</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(32px, 9vw, 48px)' }}>{mode === 'tip' ? 'Tip the DJ' : 'Request a song'}</h1>
          <p className="gr-muted mt-2">{mode === 'tip' ? 'Show some love for the music. Every tip goes straight to DJ Maskoff.' : 'Tell the DJ what you want to hear.'}</p>
        </div>

        <div className="gr-seg" role="tablist" aria-label="Request or tip">
          <button type="button" role="tab" aria-selected={mode === 'request'} aria-pressed={mode === 'request'} onClick={() => { setMode('request'); setError('') }}><Music size={16} className="inline mr-1.5 -mt-0.5" />Request a song</button>
          <button type="button" role="tab" aria-selected={mode === 'tip'} aria-pressed={mode === 'tip'} onClick={() => { setMode('tip'); setError('') }}><HandCoins size={16} className="inline mr-1.5 -mt-0.5" />Tip the DJ</button>
        </div>

        {notice && <p className="gr-card px-4 py-3 text-sm" role="status">{notice}</p>}

        {mode === 'request' ? (
          <>
            <div className="gr-field">
              <label className="gr-label" htmlFor="gr-song">Song</label>
              <input id="gr-song" className="gr-input" value={song} maxLength={SONG_MAX} onChange={e => { setSong(e.target.value); setError('') }} placeholder="Song title" autoComplete="off" />
            </div>
            <div className="gr-field">
              <label className="gr-label" htmlFor="gr-artist">Artist <span className="gr-hint">(optional)</span></label>
              <input id="gr-artist" className="gr-input" value={artist} maxLength={ARTIST_MAX} onChange={e => setArtist(e.target.value)} placeholder="Who sings it" autoComplete="off" />
            </div>

            <fieldset className="gr-field">
              <legend className="gr-label mb-2">How bad do you want it?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {TIERS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    className={`gr-btn ${tier === t.id ? 'gr-btn-go' : 'gr-btn-soft'} justify-between text-left gr-tier`}
                    aria-pressed={tier === t.id}
                    onClick={() => setTier(t.id)}
                  >
                    <span className="grid gap-0.5 min-w-0">
                      <span>{t.label}</span>
                      <span className="gr-tier-blurb">{t.blurb}</span>
                    </span>
                    <span className="gr-num text-lg flex-none">{t.cents ? money(t.cents) : 'Free'}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        ) : (
          <fieldset className="gr-field">
            <legend className="gr-label mb-2">Amount</legend>
            <div className="grid grid-cols-4 gap-2">
              {TIP_PRESETS.map(c => (
                <button key={c} type="button" className={`gr-btn ${tip === c ? 'gr-btn-go' : 'gr-btn-soft'}`} aria-pressed={tip === c} onClick={() => { setTip(c); setError('') }}>{money(c)}</button>
              ))}
              <button type="button" className={`gr-btn ${tip === 'other' ? 'gr-btn-go' : 'gr-btn-soft'}`} aria-pressed={tip === 'other'} onClick={() => { setTip('other'); setError('') }}>Other</button>
            </div>
            {tip === 'other' && (
              <div className="gr-field mt-3">
                <label className="gr-label" htmlFor="gr-tip">Your amount in dollars</label>
                <input id="gr-tip" className="gr-input" inputMode="decimal" value={other} onChange={e => { setOther(e.target.value.replace(/[^0-9.]/g, '').slice(0, 7)); setError('') }} placeholder={`${TIP_MIN / 100} or more`} autoFocus />
              </div>
            )}
          </fieldset>
        )}

        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-name">Your name <span className="gr-hint">(optional)</span></label>
          <input id="gr-name" className="gr-input" value={name} maxLength={NICK_MAX} onChange={e => setName(e.target.value)} autoComplete="nickname" />
        </div>
        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-note">{mode === 'tip' ? 'Message for the DJ' : 'Shoutout'} <span className="gr-hint">(optional)</span></label>
          <input id="gr-note" className="gr-input" value={note} maxLength={NOTE_MAX} onChange={e => setNote(e.target.value)} placeholder={mode === 'tip' ? 'Great set!' : 'Happy birthday Keisha!'} autoComplete="off" />
        </div>

        <div className="gr-honey" aria-hidden="true">
          <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
        </div>

        {error && <p className="gr-error" role="alert">{error}</p>}
        <div className="grid gap-2">
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy}>{busy ? 'One moment...' : cta}</button>
          <p className="gr-hint text-center">{mode === 'tip' ? 'Tips are not refundable. Secure checkout by Stripe.' : REQUEST_RULES}{mode === 'request' && chosen.cents ? ' Secure checkout by Stripe.' : ''}</p>
        </div>
      </form>
    </Shell>
  )
}
