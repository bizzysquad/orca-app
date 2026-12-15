'use client'

// Join or create a tournament: every posted tournament with its sign up,
// live scores and winners, plus a form to submit a new tournament for the
// director to approve.

import Link from 'next/link'
import { useState } from 'react'
import { useSpades } from '../_components/useSpades'
import { Shell, SpadeIcon } from '../_components/ui'
import { SignupCard, SignupForm } from '../_components/Signup'

export default function Tournaments() {
  const { data, loading, online, act, reload } = useSpades<any>('public', { events: '1' })
  const [openId, setOpenId] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const events: any[] = data?.events || []
  const mine = data?.mySignup || null
  const waiting = loading && !data

  return (
    <Shell active="tournaments" online={online} viewer={data?.viewer}>
      <div className="sp-wrap-narrow grid gap-5">
        <header className="text-center">
          <SpadeIcon size={40} className="mx-auto" />
          <h1 className="sp-display text-4xl mt-2">Tournaments</h1>
          <p className="mt-2" style={{ color: 'var(--sp-muted)' }}>Sign up for a tournament, follow the scores, or submit one of your own.</p>
        </header>

        {code && (
          <div className="sp-card-paper p-5 text-center grid gap-2">
            <p className="sp-label">You are signed up. Your access code</p>
            <p className="sp-display sp-num" style={{ fontSize: 40, letterSpacing: '0.08em' }}>{code}</p>
            <p className="text-sm">Screenshot this. If you switch phones, open orcafin.app/spades/join and type it.</p>
            <button className="sp-btn sp-btn-sm justify-self-center" onClick={() => setCode(null)}>Got it</button>
          </div>
        )}

        {mine && <SignupCard s={mine} act={act} />}

        <section aria-label="Tournaments" className="grid gap-3" id="signup">
          <h2 className="sp-display text-2xl">Join a tournament</h2>
          {waiting ? (
            <div className="sp-card p-5 text-center" style={{ color: 'var(--sp-muted)' }} role="status">Loading tournaments</div>
          ) : events.length === 0 ? (
            <div className="sp-card p-5 text-center" style={{ color: 'var(--sp-muted)' }}>No tournament posted right now. Check back soon, or submit your own below.</div>
          ) : events.map(e => {
            const signedHere = mine && mine.slug === e.slug
            const canSign = e.registrationOpen && !signedHere
            const state = e.status === 'completed' ? 'Finished' : e.rosterLocked ? 'In progress' : e.registrationOpen ? 'Sign ups open' : 'Sign ups closed'
            return (
              <div key={e.slug} className="sp-card p-4 grid gap-3" style={{ borderColor: canSign ? 'var(--sp-gold)' : undefined }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-xl leading-tight">{e.name}</div>
                    <div className="text-sm mt-1" style={{ color: 'var(--sp-muted)' }}>
                      {e.championship ? '🏆 Championship for the trophy' : 'Just for fun'}
                      {e.startsAt ? ` · ${new Date(e.startsAt).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : ''}
                      {e.venue ? ` · ${e.venue}` : ''}
                    </div>
                    {!e.rosterLocked && e.signedUp && (
                      <div className="text-sm" style={{ color: 'var(--sp-muted)' }}>{e.signedUp.teams} team{e.signedUp.teams === 1 ? '' : 's'}{e.signedUp.solo ? ` · ${e.signedUp.solo} looking for a partner` : ''}</div>
                    )}
                  </div>
                  <span className={`sp-chip ${e.rosterLocked && e.status !== 'completed' ? 'sp-chip-live' : e.registrationOpen ? 'sp-chip-warn' : 'sp-chip-dim'}`}>{state}</span>
                </div>
                {canSign && (openId === e.id ? (
                  <SignupForm event={e} act={act} onDone={c => { setCode(c); setOpenId(null); reload() }} />
                ) : (
                  <button className="sp-btn sp-btn-gold sp-btn-block" style={{ minHeight: 60, fontSize: 18 }} onClick={() => setOpenId(e.id)}>Sign up</button>
                ))}
                {(e.rosterLocked || !canSign) && <Link href={`/spades/bracket?t=${e.slug}`} className="sp-btn sp-btn-sm sp-btn-ghost justify-self-start">{e.rosterLocked ? 'Live scores' : 'Who signed up'}</Link>}
              </div>
            )
          })}
        </section>

        <nav className="grid gap-3" aria-label="Scores and winners">
          <Link href="/spades/bracket" className="sp-btn sp-btn-block" style={{ minHeight: 56 }}>View scores</Link>
          <Link href="/spades/winners" className="sp-btn sp-btn-ghost sp-btn-block">Winners and records</Link>
        </nav>

        <SubmitTournament act={act} />
      </div>
    </Shell>
  )
}

function SubmitTournament({ act }: { act: (action: string, payload?: Record<string, unknown>) => Promise<any> }) {
  const empty = { name: '', startsAt: '', venue: '', target: '250', championship: false, organizer: '', contact: '' }
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [open, setOpen] = useState(false)
  const choice = (on: boolean) => ({ background: on ? 'rgba(224,173,79,0.18)' : 'rgba(0,0,0,0.22)', border: `2px solid ${on ? 'var(--sp-gold)' : 'transparent'}` })
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const r = await act('submitTournament', { ...f, target: Number(f.target) || 250, startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : undefined, venue: f.venue || undefined })
    setBusy(false)
    if (r.ok) {
      setF(empty)
      setMsg({ ok: true, text: 'Sent. Your tournament shows up here once it is approved. We will reach out at the contact you gave if we have questions.' })
    } else setMsg({ ok: false, text: r.error || 'Could not send it. Try again.' })
  }
  return (
    <section className="sp-card p-4 grid gap-3" aria-label="Create a tournament">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="sp-display text-2xl">Create a tournament</h2>
          <p className="text-sm mt-1" style={{ color: 'var(--sp-muted)' }}>Running a spades night? Send the details. Once it is approved it goes up here with sign ups open.</p>
        </div>
        {!open && <button className="sp-btn sp-btn-sm sp-btn-gold" onClick={() => { setOpen(true); setMsg(null) }}>Start</button>}
      </div>
      {msg?.ok && <div className="sp-banner sp-banner-ok text-sm" role="status">{msg.text}</div>}
      {open && (
        <form onSubmit={submit} className="grid gap-3">
          <label className="sp-field"><span>Tournament name</span><input className="sp-input" maxLength={120} value={f.name} placeholder="Friday Night Spades" onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label className="sp-field"><span>Date and time (optional)</span><input type="datetime-local" className="sp-input" value={f.startsAt} onChange={e => setF({ ...f, startsAt: e.target.value })} /></label>
          <label className="sp-field"><span>Where (optional)</span><input className="sp-input" maxLength={120} value={f.venue} onChange={e => setF({ ...f, venue: e.target.value })} /></label>
          <label className="sp-field"><span>Games play to</span><input className="sp-input" inputMode="numeric" value={f.target} onChange={e => setF({ ...f, target: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></label>
          <span className="sp-label">Is it for a trophy?</span>
          <div className="grid sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Championship">
            {[{ v: false, t: 'Just for fun' }, { v: true, t: 'Championship for the trophy' }].map(o => (
              <button key={String(o.v)} type="button" role="radio" aria-checked={f.championship === o.v} onClick={() => setF({ ...f, championship: o.v })} className="p-3 rounded-xl text-left font-black" style={choice(f.championship === o.v)}>{o.t}</button>
            ))}
          </div>
          <label className="sp-field"><span>Your name</span><input className="sp-input" maxLength={60} autoComplete="name" value={f.organizer} onChange={e => setF({ ...f, organizer: e.target.value })} /></label>
          <label className="sp-field"><span>Phone or email (only the organizers see it)</span><input className="sp-input" maxLength={80} autoComplete="tel" value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })} /></label>
          <p className="text-xs" style={{ color: 'var(--sp-muted)' }}>House rules: first hand bids itself, then 10 points per book bid, a set scores 0, extra books earn nothing, no bid minimum. Free to enter. No gambling or wagering.</p>
          {msg && !msg.ok && <div className="sp-banner sp-banner-bad text-sm" role="alert">{msg.text}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="sp-btn sp-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="sp-btn sp-btn-gold" disabled={busy || !f.name.trim() || !f.organizer.trim() || !f.contact.trim()}>{busy ? 'Sending' : 'Submit'}</button>
          </div>
        </form>
      )}
    </section>
  )
}
