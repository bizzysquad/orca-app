'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Loader2, Music, Plus, Upload, X } from 'lucide-react'
import {
  fmtMoney,
  formatEventDate,
  REG_LIMITS,
  TRACK_EXT,
  validateRegistration,
  type Agreement,
  type CrEvent,
  type FormField,
  type RegErrors,
  type RegKind,
  type Track,
} from '@/lib/crooked/events'

export interface FormEvent {
  slug: string
  name: string
  event_date: string | null
  feeCents: number
  paymentTiming: 'on_register' | 'after_approval'
  autoApprove: boolean
  full: boolean
  fields: FormField[]
  agreements: Agreement[]
  roles: string[]
  hasTerms: boolean
}

const MIME: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac' }

// Lets validateRegistration run in the browser against just the form config.
function asEvent(e: FormEvent, kind: RegKind): Pick<CrEvent, 'data'> {
  const forms = kind === 'artist' ? { artistForm: e.fields, artistAgreements: e.agreements } : { teamForm: e.fields, teamAgreements: e.agreements }
  return { data: { artistForm: [], teamForm: [], artistAgreements: [], teamAgreements: [], ...forms, teamRoles: e.roles } as any }
}

export default function RegisterForm({ event: e, kind, otherEvents }: { event: FormEvent; kind: RegKind; otherEvents: { slug: string; name: string; event_date: string | null }[] }) {
  const router = useRouter()
  const [values, setValues] = useState<Record<string, any>>({ music_links: [''] })
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<RegErrors>({})
  const [tried, setTried] = useState(false)
  const [honey, setHoney] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ status: string; statusUrl: string | null } | null>(null)
  const [uploading, setUploading] = useState<{ name: string; pct: number } | null>(null)
  const startedAt = useRef(0)
  const doneRef = useRef<HTMLDivElement>(null)

  useEffect(() => { startedAt.current = Date.now() }, [])
  useEffect(() => { if (done) doneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [done])

  const check = (v: Record<string, any>, a: Record<string, boolean>) => validateRegistration(asEvent(e, kind), kind, { values: v, agreements: a }, 'tracks/').errors
  const set = (id: string, v: any) => {
    const next = { ...values, [id]: v }
    setValues(next)
    if (tried) setErrors(check(next, agreed))
  }
  const setAgree = (id: string, v: boolean) => {
    const next = { ...agreed, [id]: v }
    setAgreed(next)
    if (tried) setErrors(check(values, next))
  }

  async function uploadTrack(file: File) {
    setError('')
    const tracks: Track[] = values.tracks || []
    if (tracks.length >= REG_LIMITS.tracks) return setError(`You can upload up to ${REG_LIMITS.tracks} songs`)
    if (!TRACK_EXT.test(file.name)) return setError('Please pick an MP3 (or M4A, WAV, AAC) file')
    if (file.size > REG_LIMITS.trackBytes) return setError(`"${file.name}" is over 20 MB. Try a smaller MP3 or paste a link instead.`)
    setUploading({ name: file.name, pct: 0 })
    try {
      const res = await fetch(`/api/crookedrumors/events/${e.slug}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, size: file.size }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', data.signedUrl)
        xhr.setRequestHeader('Content-Type', MIME[file.name.split('.').pop()!.toLowerCase()] || 'audio/mpeg')
        xhr.setRequestHeader('x-upsert', 'false')
        xhr.upload.onprogress = ev => ev.lengthComputable && setUploading({ name: file.name, pct: Math.round((ev.loaded / ev.total) * 100) })
        xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error('Upload failed. Try again or paste a link instead.')))
        xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
        xhr.send(file)
      })
      set('tracks', [...tracks, { path: data.path, name: file.name, size: file.size }])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(null)
    }
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    setTried(true)
    setError('')
    const errs = check(values, agreed)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = [...e.fields.map(f => f.id), ...e.agreements.map(a => `agree:${a.id}`)].find(k => errs[k])
      document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (uploading) return setError('Hang on, your song is still uploading')
    setBusy(true)
    try {
      const res = await fetch(`/api/crookedrumors/events/${e.slug}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, values, agreements: agreed, website: honey, startedAt: startedAt.current }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors)
        setError(data.error || 'Something went wrong. Please try again.')
        return
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl
        return
      }
      setDone({ status: data.status || 'pending', statusUrl: data.statusUrl })
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const approved = done.status === 'approved'
    const waitlisted = done.status === 'waitlisted'
    return (
      <div ref={doneRef} className="cr-card p-7 md:p-10 text-center" role="status">
        <div className="w-16 h-16 mx-auto rounded-full bg-[var(--cr-red)] text-[var(--cr-paper)] flex items-center justify-center border-[3px] border-[var(--cr-ink)]">
          <Check size={34} strokeWidth={3.5} />
        </div>
        <h2 className="cr-display text-3xl md:text-4xl mt-5">{approved ? "You're in!" : waitlisted ? "You're on the waitlist" : kind === 'artist' ? 'Application sent' : 'Thanks for signing up'}</h2>
        <p className="mt-3 text-lg text-[var(--cr-ink-soft)] max-w-md mx-auto">
          {approved
            ? `Your spot for ${e.name} is confirmed. Check your email for the details.`
            : waitlisted
              ? 'Every spot is filled right now. If one opens up, we will reach out right away.'
              : 'We got it. Our team reviews every submission and will email you with a decision. Submitting does not guarantee a spot.'}
        </p>
        {done.statusUrl && (
          <a href={done.statusUrl} className="cr-btn cr-btn-ink mt-6">Check your status <ArrowRight size={16} strokeWidth={3} /></a>
        )}
        <p className="mt-4 text-sm text-[var(--cr-muted)]">We also emailed you this link so you can check back any time.</p>
      </div>
    )
  }

  const renderField = (f: FormField) => {
    const err = errors[f.id]
    const req = f.required || ['email', 'stage_name', 'full_name'].includes(f.builtin || '')
    const opts = f.builtin === 'roles' ? e.roles : f.options.filter(Boolean)
    const v = values[f.id]
    const label = (
      <span className="block text-sm font-black uppercase tracking-wide mb-1.5">
        {f.label}
        {req ? <span className="text-[var(--cr-red)]"> *</span> : <span className="normal-case font-bold text-[var(--cr-muted)] tracking-normal"> (optional)</span>}
      </span>
    )
    const help = f.help ? <span className="block text-sm text-[var(--cr-muted)] -mt-0.5 mb-2">{f.help}</span> : null
    const errEl = err ? <p className="text-sm font-bold text-[var(--cr-red)] mt-1.5">{err}</p> : null
    const ring = err ? '!border-[var(--cr-red)]' : ''

    let input: React.ReactNode
    switch (f.type) {
      case 'long':
        input = <textarea id={`in-${f.id}`} className={`cr-input ${ring}`} rows={4} value={v || ''} placeholder={f.placeholder} onChange={x => set(f.id, x.target.value)} maxLength={REG_LIMITS.long} />
        break
      case 'select':
        input = (
          <select id={`in-${f.id}`} className={`cr-input ${ring}`} value={v || ''} onChange={x => set(f.id, x.target.value)}>
            <option value="">Choose one</option>
            {opts.map(o => <option key={o}>{o}</option>)}
          </select>
        )
        break
      case 'choice':
      case 'multi': {
        const multi = f.type === 'multi'
        const sel: string[] = multi ? v || [] : v ? [v] : []
        input = (
          <div className="flex flex-wrap gap-2">
            {opts.map(o => {
              const on = sel.includes(o)
              return (
                <button
                  type="button"
                  key={o}
                  onClick={() => set(f.id, multi ? (on ? sel.filter(x => x !== o) : [...sel, o]) : on ? '' : o)}
                  className={`px-3.5 py-2 rounded-full border-2 border-[var(--cr-ink)] text-sm font-bold transition-colors ${on ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)] hover:bg-[var(--cr-tan)]'}`}
                  aria-pressed={on}
                >
                  {on && <Check size={13} strokeWidth={3.5} className="inline -mt-0.5 mr-1" />}
                  {o}
                </button>
              )
            })}
          </div>
        )
        break
      }
      case 'checkbox':
        return (
          <div key={f.id} id={`f-${f.id}`}>
            <label className="flex gap-3 items-start cursor-pointer">
              <input type="checkbox" className="mt-1 w-5 h-5 accent-[var(--cr-red)] shrink-0" checked={!!v} onChange={x => set(f.id, x.target.checked)} />
              <span className="font-bold">{f.label}{req && <span className="text-[var(--cr-red)]"> *</span>}{f.help && <span className="block font-normal text-sm text-[var(--cr-muted)]">{f.help}</span>}</span>
            </label>
            {errEl}
          </div>
        )
      case 'links': {
        const list: string[] = v && v.length ? v : ['']
        input = (
          <div className="space-y-2">
            {list.map((l, i) => (
              <div key={i} className="flex gap-2">
                <input className={`cr-input ${ring}`} inputMode="url" value={l} placeholder={i === 0 ? 'open.spotify.com/artist/...' : 'Another link'} onChange={x => set(f.id, list.map((y, j) => (j === i ? x.target.value : y)))} />
                {list.length > 1 && (
                  <button type="button" onClick={() => set(f.id, list.filter((_, j) => j !== i))} className="px-2 text-[var(--cr-red)]" aria-label="Remove link"><X size={20} /></button>
                )}
              </div>
            ))}
            {list.length < REG_LIMITS.links && (
              <button type="button" onClick={() => set(f.id, [...list, ''])} className="inline-flex items-center gap-1 text-sm font-black uppercase text-[var(--cr-red)]">
                <Plus size={16} strokeWidth={3} /> Add another link
              </button>
            )}
          </div>
        )
        break
      }
      case 'tracks': {
        const tracks: Track[] = v || []
        input = (
          <div className="space-y-2">
            {tracks.map((t, i) => (
              <div key={t.path} className="flex items-center gap-2 cr-card-flat px-3 py-2">
                <Music size={16} className="shrink-0 text-[var(--cr-red)]" />
                <span className="flex-1 truncate text-sm font-bold">{t.name}</span>
                <button type="button" onClick={() => set(f.id, tracks.filter((_, j) => j !== i))} className="text-[var(--cr-red)]" aria-label={`Remove ${t.name}`}><X size={18} /></button>
              </div>
            ))}
            {uploading && (
              <div className="cr-card-flat px-3 py-2 text-sm font-bold flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" /> <span className="truncate flex-1">{uploading.name}</span> {uploading.pct}%
              </div>
            )}
            {tracks.length < REG_LIMITS.tracks && !uploading && (
              <label className="cr-btn cr-btn-paper cr-btn-sm cursor-pointer">
                <Upload size={14} strokeWidth={3} /> {tracks.length ? 'Add another song' : 'Choose an MP3'}
                <input type="file" accept=".mp3,.m4a,.wav,.aac,audio/*" className="hidden" onChange={x => { const file = x.target.files?.[0]; x.target.value = ''; if (file) uploadTrack(file) }} />
              </label>
            )}
          </div>
        )
        break
      }
      default:
        input = (
          <input
            id={`in-${f.id}`}
            className={`cr-input ${ring}`}
            type={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text'}
            inputMode={f.type === 'url' ? 'url' : undefined}
            autoComplete={f.builtin === 'email' ? 'email' : f.builtin === 'phone' ? 'tel' : f.builtin === 'full_name' || f.builtin === 'contact_name' ? 'name' : 'off'}
            value={v || ''}
            placeholder={f.placeholder}
            maxLength={f.type === 'url' ? 500 : REG_LIMITS.short}
            onChange={x => set(f.id, x.target.value)}
          />
        )
    }
    return (
      <div key={f.id} id={`f-${f.id}`}>
        {f.type === 'choice' || f.type === 'multi' || f.type === 'links' || f.type === 'tracks' ? <div>{label}{help}</div> : <label htmlFor={`in-${f.id}`}>{label}{help}</label>}
        {input}
        {errEl}
      </div>
    )
  }

  const switchable = otherEvents.filter(o => o.slug !== e.slug)

  return (
    <form onSubmit={submit} noValidate className="cr-card p-5 md:p-8 space-y-6">
      <div className="cr-card-flat p-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex-1 min-w-[12rem]">
          <div className="cr-label text-[var(--cr-muted)]">{kind === 'artist' ? 'Applying for' : 'Signing up for'}</div>
          <div className="font-black">{e.name} <span className="font-bold text-[var(--cr-muted)]">· {formatEventDate(e.event_date, { short: true })}</span></div>
        </div>
        {switchable.length > 0 && (
          <select
            className="cr-input !w-auto !py-2 !text-sm"
            value=""
            aria-label="Change event"
            onChange={x => x.target.value && router.push(`/crookedrumor/events/${x.target.value}/${kind === 'artist' ? 'apply' : 'team'}`)}
          >
            <option value="">Change event</option>
            {switchable.map(o => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </select>
        )}
      </div>

      {/* honeypot */}
      <div className="hidden" aria-hidden="true">
        <label>Website <input tabIndex={-1} autoComplete="off" value={honey} onChange={x => setHoney(x.target.value)} /></label>
      </div>

      {e.fields.map(renderField)}

      {e.agreements.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="text-sm font-black uppercase tracking-wide">Agreements</div>
          {e.agreements.map(a => (
            <div key={a.id} id={`f-agree:${a.id}`}>
              <label className="flex gap-3 items-start cursor-pointer">
                <input type="checkbox" className="mt-1 w-5 h-5 accent-[var(--cr-red)] shrink-0" checked={!!agreed[a.id]} onChange={x => setAgree(a.id, x.target.checked)} />
                <span className="text-[15px] font-semibold">
                  {a.text}
                  {a.required ? <span className="text-[var(--cr-red)]"> *</span> : <span className="text-[var(--cr-muted)] font-normal"> (optional)</span>}
                </span>
              </label>
              {errors[`agree:${a.id}`] && <p className="text-sm font-bold text-[var(--cr-red)] mt-1 ml-8">{errors[`agree:${a.id}`]}</p>}
            </div>
          ))}
          {e.hasTerms && (
            <a href={`/crookedrumor/events/${e.slug}#terms`} target="_blank" className="inline-block text-sm font-bold underline decoration-2 underline-offset-2 hover:text-[var(--cr-red)]">Read the terms and conditions</a>
          )}
        </div>
      )}

      <div className="rounded-xl bg-[var(--cr-tan)] p-4 text-sm leading-relaxed space-y-1.5">
        {kind === 'artist' && e.feeCents > 0 && (
          <p className="font-bold">
            {e.paymentTiming === 'on_register'
              ? `Registration fee: ${fmtMoney(e.feeCents)}, paid securely on the next screen.`
              : `Registration fee: ${fmtMoney(e.feeCents)}. You only pay if you are approved, and we will email you a payment link.`}
          </p>
        )}
        {e.full ? (
          <p>Every spot is filled right now, so your {kind === 'artist' ? 'application' : 'sign up'} goes on the waitlist.</p>
        ) : e.autoApprove ? (
          <p>Spots are confirmed automatically while they last{kind === 'artist' && e.feeCents > 0 && e.paymentTiming === 'on_register' ? ', once your payment goes through' : ''}.</p>
        ) : (
          <p>Submitting {kind === 'artist' ? 'an application' : 'this form'} does not guarantee a {kind === 'artist' ? 'performance slot' : 'spot on the team'}. We review every submission and will email you with a decision.</p>
        )}
      </div>

      {error && <p className="font-bold text-[var(--cr-red)]" role="alert">{error}</p>}

      <button type="submit" disabled={busy || !!uploading} className="cr-btn cr-btn-red w-full text-base">
        {busy ? <Loader2 size={18} className="animate-spin" /> : null}
        {kind === 'artist' ? (e.feeCents > 0 && e.paymentTiming === 'on_register' ? 'Continue to payment' : 'Submit application') : 'Sign me up'}
        {!busy && <ArrowRight size={18} strokeWidth={3} />}
      </button>
    </form>
  )
}
