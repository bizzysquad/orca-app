'use client'

import { useMemo, useState } from 'react'
import { Ban, Check, ChevronDown, CreditCard, Download, ExternalLink, Instagram, Loader2, Mail, Music, Phone, Play, Search, Trash2 } from 'lucide-react'
import {
  fmtMoney,
  instagramUrl,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  REG_STATUS_LABELS,
  type CrEvent,
  type Registration,
  type RegKind,
  type RegStatus,
  type Track,
} from '@/lib/crooked/events'
import { Money } from '../ui'
import { Composer } from './CommsPanel'
import { patchRegs, type SetRegs } from './api'

export const REG_PILL: Record<RegStatus, string> = {
  pending: 'bg-amber-300',
  approved: 'bg-green-300',
  waitlisted: 'bg-sky-200',
  declined: 'bg-gray-200',
  withdrawn: 'bg-gray-200',
}

const FILTERS: ('all' | RegStatus)[] = ['all', 'pending', 'approved', 'waitlisted', 'declined']

export default function RegistrationsPanel({ event, kind, regs, setRegs }: { event: CrEvent; kind: RegKind; regs: Registration[]; setRegs: SetRegs }) {
  const [status, setStatus] = useState<'all' | RegStatus>('all')
  const [unpaidOnly, setUnpaidOnly] = useState(false)
  const [role, setRole] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [emailOnChange, setEmailOnChange] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [composing, setComposing] = useState(false)

  const mine = useMemo(() => regs.filter(r => r.kind === kind), [regs, kind])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return mine.filter(
      r =>
        (status === 'all' || r.status === status) &&
        (!unpaidOnly || r.payment_status === 'requested' || r.payment_status === 'due') &&
        (!role || r.roles.includes(role)) &&
        (!needle || [r.name, r.contact_name, r.email, r.instagram, r.genre, r.phone].some(v => (v || '').toLowerCase().includes(needle)))
    )
  }, [mine, status, unpaidOnly, role, q])
  const picked = mine.filter(r => selected.has(r.id))
  const allShownPicked = shown.length > 0 && shown.every(r => selected.has(r.id))

  const cap = kind === 'artist' ? event.data.capacity : event.data.teamCapacity
  const approved = mine.filter(r => r.status === 'approved').length

  async function act(ids: string[], body: Record<string, unknown>, done?: string) {
    setBusy(true)
    setNote(null)
    const failed = await patchRegs(event.id, { ids, ...body }, setRegs)
    setBusy(false)
    setNote(failed.length ? { ok: false, text: failed.join(' · ') } : done ? { ok: true, text: done } : null)
    return !failed.length
  }

  async function setStatusFor(ids: string[], s: RegStatus) {
    if (s === 'approved' && cap && approved + ids.filter(id => mine.find(r => r.id === id)?.status !== 'approved').length > cap) {
      if (!confirm(`That puts you over the limit of ${cap}. Approve anyway?`)) return
    }
    const ok = await act(ids, { action: 'status', status: s, email: emailOnChange }, `${ids.length} marked ${REG_STATUS_LABELS[s].toLowerCase()}${emailOnChange ? ' and emailed' : ''}.`)
    if (ok) setSelected(new Set())
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(f => {
          const n = f === 'all' ? mine.length : mine.filter(r => r.status === f).length
          return (
            <button key={f} onClick={() => setStatus(f)} className={`px-3 py-1.5 rounded-full border-2 border-[var(--cr-ink)] text-sm font-bold ${status === f ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)]'}`}>
              {f === 'all' ? 'All' : REG_STATUS_LABELS[f]} ({n})
            </button>
          )
        })}
        {kind === 'artist' && event.data.feeCents > 0 && (
          <button onClick={() => setUnpaidOnly(v => !v)} className={`px-3 py-1.5 rounded-full border-2 border-[var(--cr-ink)] text-sm font-bold ${unpaidOnly ? 'bg-[var(--cr-red)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)]'}`}>Unpaid</button>
        )}
        {kind === 'team' && (
          <select className="cr-input !w-auto !py-1.5 !text-sm" value={role} onChange={x => setRole(x.target.value)}>
            <option value="">Any role</option>
            {event.data.teamRoles.map(r => <option key={r}>{r}</option>)}
          </select>
        )}
        <div className="relative ml-auto">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cr-muted)]" />
          <input className="cr-input !py-1.5 !pl-8 !text-sm !w-56" placeholder="Search" value={q} onChange={x => setQ(x.target.value)} />
        </div>
        <a href={`/api/crookedrumors/admin/events/${event.id}/export?kind=${kind}`} className="cr-btn cr-btn-paper cr-btn-sm"><Download size={14} /> CSV</a>
      </div>

      {cap ? (
        <div className="text-sm font-bold">
          {approved} of {cap} {kind === 'artist' ? 'performer' : 'team'} spots filled · <span className={approved >= cap ? 'text-[var(--cr-red)]' : 'text-green-800'}>{Math.max(0, cap - approved)} left</span>
        </div>
      ) : null}

      <div className="sticky top-[104px] z-20 rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-ink)] text-[var(--cr-paper)] px-3 py-2 flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-[var(--cr-red)]" checked={allShownPicked} onChange={x => setSelected(x.target.checked ? new Set(shown.map(r => r.id)) : new Set())} />
          {picked.length ? `${picked.length} selected` : 'Select all'}
        </label>
        {picked.length > 0 && (
          <>
            <button className="px-2.5 py-1 rounded-lg bg-green-300 text-[var(--cr-ink)] font-black" disabled={busy} onClick={() => setStatusFor(Array.from(selected), 'approved')}>Approve</button>
            <button className="px-2.5 py-1 rounded-lg bg-sky-200 text-[var(--cr-ink)] font-black" disabled={busy} onClick={() => setStatusFor(Array.from(selected), 'waitlisted')}>Waitlist</button>
            <button className="px-2.5 py-1 rounded-lg bg-gray-200 text-[var(--cr-ink)] font-black" disabled={busy} onClick={() => confirm(`Decline ${picked.length}?`) && setStatusFor(Array.from(selected), 'declined')}>Decline</button>
            {kind === 'artist' && event.data.feeCents > 0 && (
              <button className="px-2.5 py-1 rounded-lg bg-[var(--cr-paper)] text-[var(--cr-ink)] font-black" disabled={busy} onClick={() => confirm(`Email a payment request to ${picked.length}?`) && act(Array.from(selected), { action: 'request_payment' }, 'Payment requests sent.')}>Request payment</button>
            )}
            <button className="px-2.5 py-1 rounded-lg bg-[var(--cr-paper)] text-[var(--cr-ink)] font-black" onClick={() => setComposing(true)}>Email</button>
          </>
        )}
        <label className="ml-auto flex items-center gap-2 cursor-pointer font-bold">
          <input type="checkbox" className="w-4 h-4 accent-[var(--cr-red)]" checked={emailOnChange} onChange={x => setEmailOnChange(x.target.checked)} />
          Email them when I change a status
        </label>
        {busy && <Loader2 size={16} className="animate-spin" />}
      </div>
      {note && <p className={`text-sm font-bold ${note.ok ? 'text-green-800' : 'text-[var(--cr-red)]'}`}>{note.text}</p>}
      {composing && picked.length > 0 && <Composer event={event} recipients={picked} onCancel={() => setComposing(false)} />}

      {shown.length === 0 ? (
        <div className="cr-card-flat p-8 text-center text-[var(--cr-muted)] font-bold">{mine.length ? 'Nobody matches these filters.' : kind === 'artist' ? 'No performer applications yet.' : 'No event team sign ups yet.'}</div>
      ) : (
        <div className="space-y-2">
          {shown.map(r => (
            <div key={r.id} className="cr-card-flat overflow-hidden">
              <div className="flex items-center gap-3 p-3">
                <input type="checkbox" className="w-4 h-4 accent-[var(--cr-red)] shrink-0" checked={selected.has(r.id)} onChange={x => { const s = new Set(selected); x.target.checked ? s.add(r.id) : s.delete(r.id); setSelected(s) }} aria-label={`Select ${r.name}`} />
                <button className="flex-1 min-w-0 text-left flex flex-wrap items-center gap-x-3 gap-y-1" onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <span className="font-black">{r.name}</span>
                  <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] ${REG_PILL[r.status]}`}>{REG_STATUS_LABELS[r.status]}</span>
                  {r.fee_cents > 0 && (
                    <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] ${r.payment_status === 'paid' ? 'bg-green-100' : r.payment_status === 'requested' || r.payment_status === 'due' ? 'bg-red-100' : 'bg-[var(--cr-paper)]'}`}>
                      {r.payment_status === 'not_required' ? `${fmtMoney(r.fee_cents)} fee if approved` : PAYMENT_STATUS_LABELS[r.payment_status]}
                    </span>
                  )}
                  {(r.tracks || []).length > 0 && <Music size={14} className="text-[var(--cr-red)]" />}
                  <span className="text-sm text-[var(--cr-muted)] truncate">{kind === 'artist' ? r.genre : r.roles.join(', ')}</span>
                  <span className="text-xs text-[var(--cr-muted)] ml-auto">{new Date(r.created_at).toLocaleDateString()}</span>
                </button>
                <ChevronDown size={18} className={`shrink-0 transition-transform ${open === r.id ? 'rotate-180' : ''}`} />
              </div>
              {open === r.id && <Detail event={event} r={r} act={act} setStatus={s => setStatusFor([r.id], s)} busy={busy} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Detail({ event, r, act, setStatus, busy }: { event: CrEvent; r: Registration; act: (ids: string[], body: Record<string, unknown>, done?: string) => Promise<boolean>; setStatus: (s: RegStatus) => void; busy: boolean }) {
  const [notes, setNotes] = useState(r.admin_notes)
  const [manual, setManual] = useState<number | null>(null)
  const ig = instagramUrl(r.instagram)
  const form = r.kind === 'artist' ? event.data.artistForm : event.data.teamForm
  const custom = form.filter(f => !f.builtin && r.answers?.[f.id] !== undefined && r.answers[f.id] !== '' && !(Array.isArray(r.answers[f.id]) && !(r.answers[f.id] as string[]).length))
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[6.5rem_1fr] sm:grid-cols-[8.5rem_1fr] gap-2 py-1.5 border-t border-[var(--cr-tan)] text-sm">
      <div className="text-[11px] font-black uppercase tracking-[0.08em] text-[var(--cr-muted)] pt-0.5">{label}</div>
      <div className="min-w-0 break-words">{value}</div>
    </div>
  )

  return (
    <div className="border-t-2 border-[var(--cr-ink)] bg-[var(--cr-cream)]/60 p-4 grid lg:grid-cols-2 gap-5">
      <div>
        <div className="flex flex-wrap gap-2 mb-3">
          <a href={`mailto:${r.email}`} className="cr-btn cr-btn-paper cr-btn-sm"><Mail size={14} /> {r.email}</a>
          {r.phone && <a href={`tel:${r.phone}`} className="cr-btn cr-btn-paper cr-btn-sm"><Phone size={14} /> {r.phone}</a>}
          {ig && <a href={ig} target="_blank" rel="noreferrer" className="cr-btn cr-btn-paper cr-btn-sm"><Instagram size={14} /> {r.instagram}</a>}
        </div>
        {r.kind === 'artist' && r.contact_name && row('Contact', r.contact_name)}
        {r.contact_method && row('Prefers', r.contact_method)}
        {r.genre && row('Genre', r.genre)}
        {r.availability && row('Availability', r.availability)}
        {r.roles.length > 0 && row('Wants to help with', r.roles.join(', '))}
        {r.experience && row('Experience', <span className="whitespace-pre-wrap">{r.experience}</span>)}
        {r.music_links.length > 0 &&
          row(
            'Music links',
            <div className="space-y-1">
              {r.music_links.map(l => (
                <a key={l} href={l} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-bold underline decoration-2 underline-offset-2 hover:text-[var(--cr-red)] truncate">
                  <ExternalLink size={13} className="shrink-0" /> {l.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
              ))}
            </div>
          )}
        {(r.tracks || []).length > 0 && row('Songs', <div className="space-y-2">{r.tracks.map(t => <TrackPlayer key={t.path} track={t} />)}</div>)}
        {custom.map(f => row(f.label || 'Question', Array.isArray(r.answers[f.id]) ? (r.answers[f.id] as string[]).join(', ') : typeof r.answers[f.id] === 'boolean' ? (r.answers[f.id] ? 'Yes' : 'No') : <span className="whitespace-pre-wrap">{String(r.answers[f.id])}</span>))}
        {r.notes && row('Their notes', <span className="whitespace-pre-wrap">{r.notes}</span>)}
        {r.agreements.length > 0 &&
          row(
            'Agreements',
            <ul className="space-y-1">
              {r.agreements.map(a => (
                <li key={a.id} className="flex items-start gap-1.5">{a.agreed ? <Check size={15} className="text-green-700 shrink-0 mt-0.5" /> : <Ban size={15} className="text-[var(--cr-muted)] shrink-0 mt-0.5" />} <span className={a.agreed ? '' : 'text-[var(--cr-muted)]'}>{a.text}</span></li>
              ))}
            </ul>
          )}
        {row('Submitted', new Date(r.created_at).toLocaleString())}
      </div>

      <div className="space-y-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.1em] mb-2">Decision</div>
          <div className="flex flex-wrap gap-2">
            {(['approved', 'waitlisted', 'declined', 'pending'] as RegStatus[]).map(s => (
              <button key={s} disabled={busy || r.status === s} onClick={() => (s === 'declined' ? confirm(`Decline ${r.name}?`) && setStatus(s) : setStatus(s))} className={`px-3 py-1.5 rounded-lg border-2 border-[var(--cr-ink)] text-sm font-black disabled:opacity-100 ${r.status === s ? `${REG_PILL[s]} ring-2 ring-[var(--cr-ink)]` : 'bg-[var(--cr-paper)] hover:bg-[var(--cr-tan)]'}`}>
                {s === 'approved' ? 'Approve' : s === 'waitlisted' ? 'Waitlist' : s === 'declined' ? 'Decline' : 'Back to pending'}
              </button>
            ))}
          </div>
        </div>

        {r.kind === 'artist' && (
          <div className="rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-black uppercase tracking-[0.1em] flex items-center gap-1.5"><CreditCard size={14} /> Registration fee</div>
              <div className="text-sm font-bold">{fmtMoney(r.amount_paid_cents)} paid of {fmtMoney(r.fee_cents)}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FeeEditor key={r.fee_cents} r={r} act={act} />
              <label className="text-xs font-bold">Payment status
                <select className="cr-input !text-sm !py-2" value={r.payment_status} onChange={x => act([r.id], { action: 'payment_status', payment_status: x.target.value }, 'Payment status updated.')}>
                  {PAYMENT_STATUSES.map(p => <option key={p} value={p}>{PAYMENT_STATUS_LABELS[p]}</option>)}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {r.fee_cents > 0 && r.payment_status !== 'paid' && r.payment_status !== 'waived' && (
                <button className="cr-btn cr-btn-paper cr-btn-sm" disabled={busy} onClick={() => act([r.id], { action: 'request_payment' }, `Payment request emailed to ${r.email}.`)}><Mail size={13} /> Request payment</button>
              )}
              {manual === null ? (
                <button className="cr-btn cr-btn-paper cr-btn-sm" onClick={() => setManual(Math.max(0, r.fee_cents - r.amount_paid_cents))}>Record cash / other payment</button>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <div className="w-28"><Money cents={manual} onChange={c => setManual(c || 0)} /></div>
                  <button className="cr-btn cr-btn-ink cr-btn-sm" disabled={busy || !manual} onClick={async () => { if (await act([r.id], { action: 'manual_payment', amount_cents: manual }, 'Payment recorded.')) setManual(null) }}>Save</button>
                  <button className="text-sm font-bold" onClick={() => setManual(null)}>Cancel</button>
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.1em] mb-1">Private admin notes</div>
          <textarea className="cr-input !text-sm !py-2" rows={3} value={notes} onChange={x => setNotes(x.target.value)} onBlur={() => notes !== r.admin_notes && act([r.id], { action: 'notes', admin_notes: notes }, 'Notes saved.')} placeholder="Only admins see this" />
        </div>

        <button className="text-sm font-bold text-[var(--cr-red)] inline-flex items-center gap-1" onClick={() => confirm(`Delete ${r.name}'s registration and any uploaded songs? This cannot be undone.`) && act([r.id], { action: 'delete' }, 'Deleted.')}>
          <Trash2 size={14} /> Delete registration
        </button>
      </div>
    </div>
  )
}

// Fee override for one person (waive part of it, charge a different
// amount). Saved with a button so typing does not fire a request per key.
function FeeEditor({ r, act }: { r: Registration; act: (ids: string[], body: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const [fee, setFee] = useState(r.fee_cents)
  return (
    <div className="text-xs font-bold">
      Fee for this person
      <Money cents={fee} onChange={c => setFee(c || 0)} />
      {fee !== r.fee_cents && (
        <div className="flex gap-2 mt-1.5">
          <button className="cr-btn cr-btn-ink cr-btn-sm" onClick={() => act([r.id], { action: 'fee', fee_cents: fee }, 'Fee updated.')}>Save fee</button>
          <button className="font-bold" onClick={() => setFee(r.fee_cents)}>Cancel</button>
        </div>
      )}
    </div>
  )
}

export function TrackPlayer({ track }: { track: Track }) {
  const [url, setUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function get(download?: boolean) {
    setBusy(true)
    setErr('')
    const res = await fetch(`/api/crookedrumors/admin/events/track?path=${encodeURIComponent(track.path)}${download ? `&download=${encodeURIComponent(track.name)}` : ''}`)
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setErr(data.error || 'Could not load'); return null }
    return data.url as string
  }
  return (
    <div className="rounded-lg border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Music size={14} className="text-[var(--cr-red)] shrink-0" />
        <span className="flex-1 min-w-[8rem] break-all font-bold text-sm">{track.name}</span>
        {track.size ? <span className="text-xs text-[var(--cr-muted)]">{(track.size / 1048576).toFixed(1)} MB</span> : null}
        {!url && (
          <button className="w-8 h-8 rounded-full bg-[var(--cr-red)] text-[var(--cr-paper)] flex items-center justify-center" disabled={busy} onClick={async () => setUrl(await get())} aria-label={`Play ${track.name}`}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
          </button>
        )}
        <button className="w-8 h-8 rounded-full border-2 border-[var(--cr-ink)] flex items-center justify-center" onClick={async () => { const u = await get(true); if (u) window.location.href = u }} aria-label={`Download ${track.name}`}><Download size={13} /></button>
      </div>
      {url && <audio src={url} controls autoPlay className="w-full mt-2 h-9" />}
      {err && <p className="text-xs font-bold text-[var(--cr-red)] mt-1">{err}</p>}
    </div>
  )
}

