'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, Archive, ArchiveRestore, ArrowLeft, CalendarDays, Copy, ExternalLink, Eye, EyeOff, Loader2, Mail, Mic, Plus, Save, Settings2, ListChecks, ListOrdered, MessageSquare, Trash2, Users,
} from 'lucide-react'
import { EVENT_STATUS_LABELS, fmtMoney, formatEventDate, type CrEvent, type EventStatus, type Registration } from '@/lib/crooked/events'
import EventDetailsEditor from './events/EventDetailsEditor'
import EventFormsEditor from './events/EventFormsEditor'
import EventMessagesEditor from './events/EventMessagesEditor'
import RegistrationsPanel from './events/RegistrationsPanel'
import LineupPanel from './events/LineupPanel'
import CommsPanel from './events/CommsPanel'

interface Summary {
  artists: Record<string, number>
  team: Record<string, number>
  paidCents: number
}

export const STATUS_PILL: Record<EventStatus, string> = {
  draft: 'bg-gray-200',
  upcoming: 'bg-sky-200',
  registration_open: 'bg-green-300',
  registration_closed: 'bg-amber-200',
  completed: 'bg-violet-200',
  cancelled: 'bg-red-200',
}

export default function EventsTab() {
  const [events, setEvents] = useState<CrEvent[] | null>(null)
  const [summary, setSummary] = useState<Record<string, Summary>>({})
  const [dbReady, setDbReady] = useState(true)
  const [showArchived, setShowArchived] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/crookedrumors/admin/events', { cache: 'no-store' })
    if (res.status === 401) { window.location.href = '/crookedrumor/admin/login'; return }
    const data = await res.json()
    setEvents(data.events || [])
    setSummary(data.summary || {})
    setDbReady(data.dbReady !== false)
    if (data.error && data.dbReady !== false) setError(data.error)
  }, [])

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('event')
    if (id) setOpenId(id)
    load()
  }, [load])

  function open(id: string | null) {
    setOpenId(id)
    const p = new URLSearchParams(window.location.search)
    if (id) p.set('event', id)
    else { p.delete('event'); p.delete('view') }
    window.history.replaceState(null, '', `?${p.toString()}`)
    if (!id) load()
  }

  async function create(body: Record<string, unknown>) {
    setBusy(true)
    setError('')
    const res = await fetch('/api/crookedrumors/admin/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setError(data.error || 'Could not create the event')
    open(data.event.id)
  }

  if (openId) return <EventWorkspace id={openId} onBack={() => open(null)} onDuplicate={id => create({ duplicateOf: id })} />

  const list = (events || []).filter(e => e.archived === showArchived)

  return (
    <div className="space-y-5">
      {!dbReady && (
        <div className="rounded-xl border-[3px] border-[var(--cr-red)] bg-[#fff1dc] p-4 flex gap-3">
          <AlertTriangle className="text-[var(--cr-red)] shrink-0" />
          <div className="text-sm">
            <div className="font-black uppercase">Events are not set up yet</div>
            Run <code className="font-mono bg-[var(--cr-tan)] px-1 rounded">supabase-migration-crookedrumor-events.sql</code> (in the ORCA folder) in Supabase → SQL Editor.
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="cr-display text-3xl">Events</h2>
          <p className="text-sm text-[var(--cr-muted)]">Showcases, live shows, networking nights, tournaments. Each one gets its own page, forms, and lineup.</p>
        </div>
        <div className="flex gap-2">
          <a href="/crookedrumor/events" target="_blank" className="cr-btn cr-btn-paper cr-btn-sm"><ExternalLink size={14} /> Public page</a>
          <button
            className="cr-btn cr-btn-red cr-btn-sm"
            disabled={busy || !dbReady}
            onClick={() => {
              const name = prompt('Event name')
              if (name?.trim()) create({ name })
            }}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={3} />} New event
          </button>
        </div>
      </div>
      {error && <p className="text-sm font-bold text-[var(--cr-red)]">{error}</p>}

      <div className="flex gap-2">
        {[false, true].map(a => (
          <button key={String(a)} onClick={() => setShowArchived(a)} className={`px-3 py-1.5 rounded-full border-2 border-[var(--cr-ink)] text-sm font-bold ${showArchived === a ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)]'}`}>
            {a ? 'Archived' : 'Active'} ({(events || []).filter(e => e.archived === a).length})
          </button>
        ))}
      </div>

      {!events ? (
        <div className="py-16 flex justify-center"><Loader2 className="animate-spin" size={28} /></div>
      ) : list.length === 0 ? (
        <div className="cr-card-flat p-8 text-center text-[var(--cr-muted)] font-bold">{showArchived ? 'No archived events.' : 'No events yet. Create your first one.'}</div>
      ) : (
        <div className="grid gap-3">
          {list.map(ev => {
            const s = summary[ev.id] || { artists: {}, team: {}, paidCents: 0 }
            const approved = s.artists.approved || 0
            const pending = (s.artists.pending || 0) + (s.team.pending || 0)
            const team = Object.entries(s.team).filter(([k]) => k !== 'declined' && k !== 'withdrawn').reduce((a, [, n]) => a + n, 0)
            return (
              <button key={ev.id} onClick={() => open(ev.id)} className="cr-card-flat p-3 md:p-4 flex gap-3 md:gap-4 items-center text-left hover:bg-[var(--cr-tan)]/40">
                <div className="w-14 h-16 shrink-0 rounded-lg overflow-hidden border-2 border-[var(--cr-ink)] bg-[var(--cr-ink)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {ev.data.flyerUrl ? <img src={ev.data.flyerUrl} alt="" className="w-full h-full object-cover" /> : <CalendarDays className="m-auto mt-4 text-[var(--cr-paper)]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-lg truncate">{ev.name}</span>
                    <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] ${STATUS_PILL[ev.status]}`}>{EVENT_STATUS_LABELS[ev.status]}</span>
                    {ev.visibility === 'private' && <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] bg-[var(--cr-paper)] inline-flex items-center gap-1"><EyeOff size={11} /> Private</span>}
                  </div>
                  <div className="text-sm text-[var(--cr-muted)] font-bold">{formatEventDate(ev.event_date, { short: true })}{ev.data.venueName ? ` · ${ev.data.venueName}` : ''}</div>
                  <div className="text-sm mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <span><Mic size={13} className="inline -mt-0.5" /> {approved}{ev.data.capacity ? `/${ev.data.capacity}` : ''} performers</span>
                    <span><Users size={13} className="inline -mt-0.5" /> {team} team</span>
                    {pending > 0 && <span className="font-black text-[var(--cr-red)]">{pending} to review</span>}
                    {s.paidCents > 0 && <span>{fmtMoney(s.paidCents)} collected</span>}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── One event ───────────────────────────────────────────────────────────

const VIEWS = [
  { id: 'performers', label: 'Performers', icon: Mic },
  { id: 'team', label: 'Event team', icon: Users },
  { id: 'lineup', label: 'Lineup & check in', icon: ListOrdered },
  { id: 'comms', label: 'Messages', icon: MessageSquare },
  { id: 'details', label: 'Event details', icon: Settings2 },
  { id: 'forms', label: 'Forms', icon: ListChecks },
  { id: 'templates', label: 'Email templates', icon: Mail },
] as const
type ViewId = (typeof VIEWS)[number]['id']
const EDIT_VIEWS: ViewId[] = ['details', 'forms', 'templates']

export type SetEvent = (fn: (e: CrEvent) => CrEvent) => void

function EventWorkspace({ id, onBack, onDuplicate }: { id: string; onBack: () => void; onDuplicate: (id: string) => void }) {
  const [saved, setSaved] = useState<CrEvent | null>(null)
  const [draft, setDraft] = useState<CrEvent | null>(null)
  const [regs, setRegs] = useState<Registration[]>([])
  const [messages, setMessages] = useState<any[]>([])
  const [view, setView] = useState<ViewId>('performers')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string; conflict?: boolean } | null>(null)
  const [missing, setMissing] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`/api/crookedrumors/admin/events/${id}`, { cache: 'no-store' })
    if (res.status === 401) { window.location.href = '/crookedrumor/admin/login'; return }
    if (!res.ok) return setMissing(true)
    const data = await res.json()
    setSaved(data.event)
    setDraft(data.event)
    setRegs(data.registrations || [])
    setMessages(data.messages || [])
  }, [id])

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('view') as ViewId | null
    if (v && VIEWS.some(x => x.id === v)) setView(v)
    load()
  }, [load])

  const dirty = useMemo(() => !!saved && !!draft && JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const setEvent: SetEvent = fn => { setDraft(d => (d ? fn(d) : d)); setMsg(null) }

  function switchView(v: ViewId) {
    setView(v)
    const p = new URLSearchParams(window.location.search)
    p.set('view', v)
    window.history.replaceState(null, '', `?${p.toString()}`)
  }

  async function save(override?: Partial<CrEvent>, force = false) {
    if (!draft || !saved) return
    const next = { ...draft, ...override }
    const approvedCount = regs.filter(r => r.status === 'approved').length
    const activeCount = regs.filter(r => ['approved', 'pending', 'waitlisted'].includes(r.status)).length
    let notify: 'updated' | 'cancelled' | undefined
    if (next.status === 'cancelled' && saved.status !== 'cancelled' && activeCount > 0) {
      if (confirm(`Email all ${activeCount} applicants that the event is cancelled?`)) notify = 'cancelled'
    } else if (approvedCount > 0 && next.status !== 'draft') {
      const a = saved.data
      const b = next.data
      const changed = saved.event_date !== next.event_date || a.startTime !== b.startTime || a.endTime !== b.endTime || a.checkInTime !== b.checkInTime || a.venueName !== b.venueName || a.venueAddress !== b.venueAddress
      if (changed && confirm(`The date, time, or venue changed. Email the ${approvedCount} approved applicants about it?`)) notify = 'updated'
    }
    setSaving(true)
    setMsg(null)
    const res = await fetch(`/api/crookedrumors/admin/events/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: next, expectedUpdatedAt: saved.updated_at, force, notify }),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) return setMsg({ kind: 'err', text: data.error || 'Save failed', conflict: data.conflict })
    setSaved(data.event)
    setDraft(data.event)
    const n = data.notified
    setMsg({ kind: n?.failed?.length ? 'err' : 'ok', text: `Saved.${n ? ` Emailed ${n.sent} ${n.sent === 1 ? 'person' : 'people'}.${n.failed.length ? ` ${n.failed.length} failed.` : ''}` : ''}` })
    if (n) load()
  }

  async function remove() {
    if (!confirm('Delete this event for good?')) return
    const res = await fetch(`/api/crookedrumors/admin/events/${id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return alert(data.error || 'Delete failed')
    onBack()
  }

  if (missing) return <div className="cr-card-flat p-8 text-center font-bold">Event not found. <button className="underline" onClick={onBack}>Back to events</button></div>
  if (!draft || !saved) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin" size={28} /></div>

  const publicUrl = `/crookedrumor/events/${saved.slug}`
  const published = saved.status !== 'draft'
  const counts = {
    performers: regs.filter(r => r.kind === 'artist').length,
    team: regs.filter(r => r.kind === 'team').length,
  }
  const pendingArtists = regs.filter(r => r.kind === 'artist' && r.status === 'pending').length
  const pendingTeam = regs.filter(r => r.kind === 'team' && r.status === 'pending').length

  return (
    <div className="space-y-5">
      <button onClick={() => { if (!dirty || confirm('Leave without saving your changes?')) onBack() }} className="inline-flex items-center gap-1.5 text-sm font-black uppercase hover:text-[var(--cr-red)]">
        <ArrowLeft size={16} strokeWidth={3} /> All events
      </button>

      <div className="cr-card !shadow-[4px_4px_0_var(--cr-ink)] p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="cr-display text-3xl">{saved.name}</h2>
              <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] ${STATUS_PILL[saved.status]}`}>{EVENT_STATUS_LABELS[saved.status]}</span>
              {saved.visibility === 'private' && <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] inline-flex items-center gap-1"><EyeOff size={11} /> Private link</span>}
              {saved.archived && <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-[var(--cr-ink)] bg-gray-200">Archived</span>}
            </div>
            <div className="text-sm font-bold text-[var(--cr-muted)] mt-1">{formatEventDate(saved.event_date)}{saved.data.venueName ? ` · ${saved.data.venueName}` : ''}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {published ? (
              <button className="cr-btn cr-btn-paper cr-btn-sm" disabled={saving || dirty} title={dirty ? 'Save your changes first' : ''} onClick={() => confirm('Unpublish? The event page goes back to draft and stops taking sign ups.') && save({ status: 'draft' })}>
                <EyeOff size={14} /> Unpublish
              </button>
            ) : (
              <>
                <button className="cr-btn cr-btn-paper cr-btn-sm" disabled={saving || dirty} title={dirty ? 'Save your changes first' : ''} onClick={() => save({ status: 'upcoming' })}><Eye size={14} /> Publish</button>
                <button className="cr-btn cr-btn-red cr-btn-sm" disabled={saving || dirty} title={dirty ? 'Save your changes first' : ''} onClick={() => save({ status: 'registration_open' })}><Eye size={14} /> Publish & open registration</button>
              </>
            )}
            <a href={publicUrl} target="_blank" className="cr-btn cr-btn-paper cr-btn-sm"><ExternalLink size={14} /> {published ? 'View page' : 'Preview'}</a>
            <button className="cr-btn cr-btn-paper cr-btn-sm" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${publicUrl}`).then(() => setMsg({ kind: 'ok', text: 'Link copied.' }))}><Copy size={14} /> Copy link</button>
            <button className="cr-btn cr-btn-paper cr-btn-sm" onClick={() => { if (!dirty || confirm('Unsaved changes will not be copied. Duplicate anyway?')) onDuplicate(saved.id) }}><Copy size={14} /> Duplicate</button>
            <button className="cr-btn cr-btn-paper cr-btn-sm" disabled={saving || dirty} title={dirty ? 'Save your changes first' : ''} onClick={() => save({ archived: !saved.archived })}>
              {saved.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />} {saved.archived ? 'Unarchive' : 'Archive'}
            </button>
            {regs.length === 0 && <button className="cr-btn cr-btn-paper cr-btn-sm hover:!bg-[var(--cr-red)] hover:text-[var(--cr-paper)]" onClick={remove}><Trash2 size={14} /> Delete</button>}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
          <Stat label="Performers approved" value={`${regs.filter(r => r.kind === 'artist' && r.status === 'approved').length}${saved.data.capacity ? ` / ${saved.data.capacity}` : ''}`} sub={saved.data.capacity ? `${Math.max(0, saved.data.capacity - regs.filter(r => r.kind === 'artist' && r.status === 'approved').length)} spots left` : 'No limit'} />
          <Stat label="To review" value={String(pendingArtists + pendingTeam)} sub={`${pendingArtists} performers · ${pendingTeam} team`} />
          <Stat label="Event team" value={String(regs.filter(r => r.kind === 'team' && r.status === 'approved').length)} sub={`${counts.team} signed up`} />
          <Stat label="Fees collected" value={fmtMoney(regs.reduce((s, r) => s + r.amount_paid_cents, 0))} sub={`${regs.filter(r => r.payment_status === 'requested' || r.payment_status === 'due').length} unpaid`} />
        </div>
      </div>

      <nav className="cr-scroll-x flex overflow-x-auto gap-1 border-b-[3px] border-[var(--cr-ink)]">
        {VIEWS.map(v => (
          <button key={v.id} onClick={() => switchView(v.id)} className={`shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-extrabold uppercase rounded-t-lg ${view === v.id ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'opacity-70 hover:opacity-100'}`}>
            <v.icon size={15} /> {v.label}
            {v.id === 'performers' && counts.performers > 0 && <span className="text-[11px] opacity-80">({counts.performers})</span>}
            {v.id === 'team' && counts.team > 0 && <span className="text-[11px] opacity-80">({counts.team})</span>}
          </button>
        ))}
      </nav>

      {view === 'performers' || view === 'team' ? (
        <RegistrationsPanel key={view} event={saved} kind={view === 'performers' ? 'artist' : 'team'} regs={regs} setRegs={setRegs} />
      ) : view === 'lineup' ? (
        <LineupPanel event={saved} regs={regs} setRegs={setRegs} />
      ) : view === 'comms' ? (
        <CommsPanel event={saved} regs={regs} messages={messages} reload={load} />
      ) : view === 'details' ? (
        <EventDetailsEditor event={draft} setEvent={setEvent} />
      ) : view === 'forms' ? (
        <EventFormsEditor event={draft} setEvent={setEvent} />
      ) : (
        <EventMessagesEditor event={draft} setEvent={setEvent} />
      )}

      {(dirty || msg) && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-[var(--cr-paper)] border-t-[3px] border-[var(--cr-ink)]">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-3">
            <div className="flex-1 text-sm font-bold min-w-0">
              {msg ? <span className={msg.kind === 'ok' ? 'text-green-800' : 'text-[var(--cr-red)]'}>{msg.text}</span> : 'Unsaved changes to this event'}
            </div>
            {dirty && !EDIT_VIEWS.includes(view) && <span className="hidden sm:block text-xs text-[var(--cr-muted)]">Edited in Details / Forms / Templates</span>}
            {dirty && <button onClick={() => { if (confirm('Discard your changes?')) { setDraft(saved); setMsg(null) } }} className="cr-btn cr-btn-paper cr-btn-sm" disabled={saving}>Discard</button>}
            {msg?.conflict ? (
              <button onClick={() => save(undefined, true)} className="cr-btn cr-btn-red cr-btn-sm" disabled={saving}>Overwrite</button>
            ) : dirty ? (
              <button onClick={() => save()} className="cr-btn cr-btn-red cr-btn-sm" disabled={saving}>{saving ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} strokeWidth={3} />} Save</button>
            ) : (
              <button onClick={() => setMsg(null)} className="cr-btn cr-btn-paper cr-btn-sm">OK</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-cream)] p-3">
      <div className="text-[10px] font-black uppercase tracking-[0.1em] text-[var(--cr-muted)]">{label}</div>
      <div className="cr-display text-2xl mt-1">{value}</div>
      <div className="text-xs font-bold text-[var(--cr-muted)]">{sub}</div>
    </div>
  )
}
