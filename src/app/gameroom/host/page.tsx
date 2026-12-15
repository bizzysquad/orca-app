'use client'

// GameRoom host controls for DJ Maskoff: events (create, go live, end, QR
// codes, games on or off, mature content, timers), the suggestion box and
// anonymous play stats. Reviews are moderated in ORCA > DJ Maskoff.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, ExternalLink, LogOut, Plus, QrCode, Radio, Square, Trash2 } from 'lucide-react'
import { canMove, TIMER_LIMITS, type EventSettings, type EventStatus } from '@/lib/gameroom/events'
import { GAMES, SUGGESTION_CATEGORIES } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'

interface HostEvent {
  id: string; slug: string; name: string; venue: string | null; location: string | null
  starts_at: string | null; ends_at: string | null; status: EventStatus; settings: EventSettings; created_at: string
}
interface Suggestion { id: string; category: string; nickname: string | null; message: string; status: string; created_at: string }
interface StatRow { day: string; event_key: string; game_id: string; plays: number; finishes: number }

type Tab = 'events' | 'suggestions' | 'stats'

const STATUS_LABEL: Record<EventStatus, string> = { draft: 'Draft', live: 'Live', ended: 'Ended' }
const SUGGESTION_STATUSES = [
  { id: 'new', label: 'New' }, { id: 'review', label: 'Under Review' }, { id: 'planned', label: 'Planned' },
  { id: 'building', label: 'In Development' }, { id: 'done', label: 'Completed' }, { id: 'archived', label: 'Archived' },
]
const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(SUGGESTION_CATEGORIES.map(c => [c.id, c.label]))
const TOGGLE_GAMES = GAMES.filter(g => g.status !== 'soon')
const GAME_NAME: Record<string, string> = Object.fromEntries(GAMES.map(g => [g.id, g.name]))

async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) { window.location.href = '/gameroom/host/login'; throw new Error('Signed out') }
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data as T
}

// datetime-local wants local "YYYY-MM-DDTHH:mm".
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)
const fmtWhen = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'No date set')

export default function HostPage() {
  const [tab, setTab] = useState<Tab>('events')
  const signOut = async () => { await fetch('/api/gameroom/host/login', { method: 'DELETE' }); window.location.href = '/gameroom/host/login' }
  return (
    <Shell focus>
      <div className="gr-wrap pt-6 pb-16 grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="gr-eyebrow">Host controls</p>
            <h1 className="gr-marquee mt-1" style={{ fontSize: 'clamp(30px, 8vw, 44px)' }}>GameRoom HQ</h1>
          </div>
          <button type="button" className="gr-btn gr-btn-line gr-btn-sm" onClick={signOut}><LogOut size={16} />Sign out</button>
        </div>
        <div className="gr-seg" style={{ maxWidth: 520 }}>
          <button type="button" aria-pressed={tab === 'events'} onClick={() => setTab('events')}>Events</button>
          <button type="button" aria-pressed={tab === 'suggestions'} onClick={() => setTab('suggestions')}>Suggestions</button>
          <button type="button" aria-pressed={tab === 'stats'} onClick={() => setTab('stats')}>Stats</button>
        </div>
        {tab === 'events' && <EventsTab />}
        {tab === 'suggestions' && <SuggestionsTab />}
        {tab === 'stats' && <StatsTab />}
      </div>
    </Shell>
  )
}

// ─── events ─────────────────────────────────────────────────────────────────

function EventsTab() {
  const [events, setEvents] = useState<HostEvent[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  const load = useCallback(() => {
    api<{ events: HostEvent[] }>('/api/gameroom/host/events').then(d => setEvents(d.events)).catch(e => setError(e.message))
  }, [])
  useEffect(() => { load() }, [load])

  const replace = (ev: HostEvent) => setEvents(list => (list || []).map(x => (x.id === ev.id ? ev : x)))

  return (
    <section className="grid gap-4">
      {error && <p className="gr-error" role="alert">{error}</p>}
      {creating ? (
        <EventForm
          onCancel={() => setCreating(false)}
          onSaved={ev => { setEvents(list => [ev, ...(list || [])]); setCreating(false) }}
        />
      ) : (
        <button type="button" className="gr-btn gr-btn-go justify-self-start" onClick={() => setCreating(true)}><Plus size={18} />New event</button>
      )}
      {events === null && !error && <p className="gr-muted">Loading...</p>}
      {events?.length === 0 && !creating && <p className="gr-muted">No events yet. Create one, then go live when doors open.</p>}
      {events?.map(ev => <EventCard key={ev.id} ev={ev} onChange={replace} onDelete={() => setEvents(list => (list || []).filter(x => x.id !== ev.id))} />)}
    </section>
  )
}

function EventForm({ ev, onSaved, onCancel }: { ev?: HostEvent; onSaved: (e: HostEvent) => void; onCancel: () => void }) {
  const [name, setName] = useState(ev?.name || '')
  const [venue, setVenue] = useState(ev?.venue || '')
  const [location, setLocation] = useState(ev?.location || '')
  const [starts, setStarts] = useState(toLocalInput(ev?.starts_at || null))
  const [ends, setEnds] = useState(toLocalInput(ev?.ends_at || null))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = { name, venue, location, starts_at: fromLocalInput(starts), ends_at: fromLocalInput(ends) }
      const d = ev
        ? await api<{ event: HostEvent }>('/api/gameroom/host/events', { method: 'PATCH', body: JSON.stringify({ id: ev.id, ...body }) })
        : await api<{ event: HostEvent }>('/api/gameroom/host/events', { method: 'POST', body: JSON.stringify(body) })
      onSaved(d.event)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="gr-card gr-card-pad grid gap-4" onSubmit={save} style={{ borderColor: 'var(--gr-line-hi)' }}>
      <h2 className="gr-marquee" style={{ fontSize: 22 }}>{ev ? 'Edit event' : 'New event'}</h2>
      <div className="gr-field"><label className="gr-label" htmlFor="ev-name">Event name</label><input id="ev-name" className="gr-input" value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Friday Night GameRoom" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="gr-field"><label className="gr-label" htmlFor="ev-venue">Venue</label><input id="ev-venue" className="gr-input" value={venue} maxLength={120} onChange={e => setVenue(e.target.value)} placeholder="Korner Pocket" /></div>
        <div className="gr-field"><label className="gr-label" htmlFor="ev-loc">Location</label><input id="ev-loc" className="gr-input" value={location} maxLength={120} onChange={e => setLocation(e.target.value)} placeholder="Raleigh, NC" /></div>
        <div className="gr-field"><label className="gr-label" htmlFor="ev-start">Starts</label><input id="ev-start" type="datetime-local" className="gr-input" value={starts} onChange={e => setStarts(e.target.value)} /></div>
        <div className="gr-field"><label className="gr-label" htmlFor="ev-end">Ends</label><input id="ev-end" type="datetime-local" className="gr-input" value={ends} onChange={e => setEnds(e.target.value)} /></div>
      </div>
      {error && <p className="gr-error" role="alert">{error}</p>}
      <div className="flex gap-3">
        <button type="button" className="gr-btn gr-btn-line" onClick={onCancel}>Cancel</button>
        <button type="submit" className="gr-btn gr-btn-go" disabled={busy}>{busy ? 'Saving...' : ev ? 'Save' : 'Create event'}</button>
      </div>
    </form>
  )
}

function EventCard({ ev, onChange, onDelete }: { ev: HostEvent; onChange: (e: HostEvent) => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [settings, setSettings] = useState<EventSettings>(ev.settings)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => setSettings(ev.settings), [ev.settings])

  const link = typeof window !== 'undefined' ? `${window.location.origin}/gameroom/e/${ev.slug}` : `/gameroom/e/${ev.slug}`
  const dirty = JSON.stringify(settings) !== JSON.stringify(ev.settings)

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      const d = await api<{ event: HostEvent }>('/api/gameroom/host/events', { method: 'PATCH', body: JSON.stringify({ id: ev.id, ...body }) })
      onChange(d.event)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete ${ev.name}? Its temporary game data goes with it.`)) return
    try {
      await api(`/api/gameroom/host/events?id=${encodeURIComponent(ev.id)}`, { method: 'DELETE' })
      onDelete()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {}
  }

  if (editing) return <EventForm ev={ev} onCancel={() => setEditing(false)} onSaved={e => { onChange(e); setEditing(false) }} />

  const statusColor = ev.status === 'live' ? 'var(--gr-lime)' : ev.status === 'ended' ? 'var(--gr-dim)' : 'var(--gr-muted)'
  const toggleGame = (id: string) => setSettings(s => ({ ...s, off: s.off.includes(id) ? s.off.filter(x => x !== id) : [...s.off, id] }))
  const setTimer = (k: 'trivia' | 'capFacts', v: string) => setSettings(s => ({ ...s, timers: { ...s.timers, [k]: Number(v) } }))

  return (
    <article className="gr-card gr-card-pad grid gap-4" style={{ borderColor: ev.status === 'live' ? 'var(--gr-lime)' : undefined }}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <span className="gr-chip" style={{ color: statusColor, borderColor: statusColor }}>{ev.status === 'live' && <Radio size={12} />}{STATUS_LABEL[ev.status]}</span>
          <h2 className="gr-marquee mt-2" style={{ fontSize: 24 }}>{ev.name}</h2>
          <p className="gr-muted text-sm mt-1">{[ev.venue, ev.location].filter(Boolean).join(', ') || 'No venue set'} · {fmtWhen(ev.starts_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canMove(ev.status, 'live') && <button type="button" className="gr-btn gr-btn-go gr-btn-sm" disabled={busy} onClick={() => patch({ status: 'live' })}><Radio size={15} />{ev.status === 'ended' ? 'Go live again' : 'Go live'}</button>}
          {ev.status === 'live' && <button type="button" className="gr-btn gr-btn-line gr-btn-sm" disabled={busy} onClick={() => { if (window.confirm('End this event? Guests drop back to casual play.')) patch({ status: 'ended' }) }}><Square size={14} />End event</button>}
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={() => setShowQr(v => !v)}><QrCode size={15} />QR code</button>
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" className="gr-iconbtn" aria-label={`Delete ${ev.name}`} onClick={remove}><Trash2 size={17} /></button>
        </div>
      </div>

      {showQr && (
        <div className="grid gap-3 sm:grid-cols-[200px_1fr] items-start">
          <img src={`/api/gameroom/host/qr?slug=${ev.slug}`} alt={`QR code for ${ev.name}`} width={200} height={200} className="rounded-xl bg-white" />
          <div className="grid gap-2 content-start">
            <p className="text-sm gr-muted">Guests who scan this land in this event{ev.status === 'live' ? '' : ' once you go live'}. Print it big for table tents or put it on the screen.</p>
            <code className="text-sm break-all" style={{ color: 'var(--gr-text)' }}>{link}</code>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
              <a className="gr-btn gr-btn-soft gr-btn-sm" href={`/api/gameroom/host/qr?slug=${ev.slug}&download=1`}><Download size={15} />Download PNG</a>
              <a className="gr-btn gr-btn-line gr-btn-sm" href={`/gameroom/e/${ev.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={15} />Open</a>
            </div>
          </div>
        </div>
      )}

      <details className="grid gap-3">
        <summary className="cursor-pointer font-bold">Games and settings{dirty ? ' (unsaved)' : ''}</summary>
        <div className="grid gap-4 pt-3">
          <fieldset className="grid gap-2">
            <legend className="gr-label mb-1">Games on tonight</legend>
            <div className="flex flex-wrap gap-2">
              {TOGGLE_GAMES.map(g => {
                const on = !settings.off.includes(g.id)
                return <button key={g.id} type="button" aria-pressed={on} className={`gr-btn gr-btn-sm ${on ? 'gr-btn-go' : 'gr-btn-soft'}`} onClick={() => toggleGame(g.id)}>{g.name}</button>
              })}
            </div>
          </fieldset>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" className="gr-check" checked={settings.mature} onChange={e => setSettings(s => ({ ...s, mature: e.target.checked }))} />
            <span>Allow mature content (Table Talk After Dark). Guests still have to confirm they are 21 or older.</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="gr-field"><label className="gr-label" htmlFor={`t1-${ev.id}`}>Culture Check seconds</label><input id={`t1-${ev.id}`} type="number" min={TIMER_LIMITS.min} max={TIMER_LIMITS.max} className="gr-input" value={settings.timers.trivia} onChange={e => setTimer('trivia', e.target.value)} /></div>
            <div className="gr-field"><label className="gr-label" htmlFor={`t2-${ev.id}`}>Cap or Facts seconds</label><input id={`t2-${ev.id}`} type="number" min={TIMER_LIMITS.min} max={TIMER_LIMITS.max} className="gr-input" value={settings.timers.capFacts} onChange={e => setTimer('capFacts', e.target.value)} /></div>
            <div className="gr-field"><label className="gr-label" htmlFor={`rh-${ev.id}`}>Keep game data (hours after end)</label><input id={`rh-${ev.id}`} type="number" min={1} max={336} className="gr-input" value={settings.retentionHours} onChange={e => setSettings(s => ({ ...s, retentionHours: Number(e.target.value) }))} /></div>
          </div>
          <p className="gr-hint">Guests pick up changes the next time they open the event link or scan the code.</p>
          <div className="flex gap-3">
            <button type="button" className="gr-btn gr-btn-line gr-btn-sm" disabled={!dirty} onClick={() => setSettings(ev.settings)}>Undo</button>
            <button type="button" className="gr-btn gr-btn-go gr-btn-sm" disabled={!dirty || busy} onClick={() => patch({ settings })}>Save settings</button>
          </div>
        </div>
      </details>
      {error && <p className="gr-error" role="alert">{error}</p>}
    </article>
  )
}

// ─── suggestions ──────────────────────────────────────────────────────────

function SuggestionsTab() {
  const [items, setItems] = useState<Suggestion[] | null>(null)
  const [filter, setFilter] = useState('open')
  const [error, setError] = useState('')

  useEffect(() => {
    api<{ suggestions: Suggestion[] }>('/api/gameroom/host/suggestions').then(d => setItems(d.suggestions)).catch(e => setError(e.message))
  }, [])

  const setStatus = async (id: string, status: string) => {
    const before = items
    setItems(list => (list || []).map(s => (s.id === id ? { ...s, status } : s)))
    try { await api('/api/gameroom/host/suggestions', { method: 'PATCH', body: JSON.stringify({ id, status }) }) }
    catch (err: any) { setItems(before); setError(err.message) }
  }
  const remove = async (id: string) => {
    if (!window.confirm('Delete this suggestion?')) return
    try { await api(`/api/gameroom/host/suggestions?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); setItems(list => (list || []).filter(s => s.id !== id)) }
    catch (err: any) { setError(err.message) }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const s of items || []) c[s.status] = (c[s.status] || 0) + 1
    return c
  }, [items])
  const shown = (items || []).filter(s => filter === 'all' ? true : filter === 'open' ? s.status !== 'archived' && s.status !== 'done' : s.status === filter)

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {[{ id: 'open', label: 'Open' }, ...SUGGESTION_STATUSES, { id: 'all', label: 'All' }].map(f => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} className={`gr-btn gr-btn-sm ${filter === f.id ? 'gr-btn-go' : 'gr-btn-soft'}`} onClick={() => setFilter(f.id)}>
            {f.label}{counts[f.id] ? ` (${counts[f.id]})` : ''}
          </button>
        ))}
      </div>
      {error && <p className="gr-error" role="alert">{error}</p>}
      {items === null && !error && <p className="gr-muted">Loading...</p>}
      {items && shown.length === 0 && <p className="gr-muted">Nothing here.</p>}
      {shown.map(s => (
        <article key={s.id} className="gr-card gr-card-pad grid gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="gr-chip">{CATEGORY_LABEL[s.category] || s.category}</span>
            <span className="gr-muted">{s.nickname || 'Anonymous'} · {new Date(s.created_at).toLocaleDateString()}</span>
          </div>
          <p className="whitespace-pre-line">{s.message}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`st-${s.id}`}>Status</label>
            <select id={`st-${s.id}`} className="gr-input" style={{ width: 'auto', minHeight: 42, padding: '6px 12px', fontSize: 15 }} value={s.status} onChange={e => setStatus(s.id, e.target.value)}>
              {SUGGESTION_STATUSES.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <button type="button" className="gr-iconbtn" aria-label="Delete suggestion" onClick={() => remove(s.id)}><Trash2 size={16} /></button>
          </div>
        </article>
      ))}
    </section>
  )
}

// ─── stats ─────────────────────────────────────────────────────────────────

function StatsTab() {
  const [rows, setRows] = useState<StatRow[] | null>(null)
  const [events, setEvents] = useState<HostEvent[]>([])
  const [days, setDays] = useState(30)
  const [error, setError] = useState('')

  useEffect(() => {
    setRows(null)
    api<{ rows: StatRow[] }>(`/api/gameroom/host/stats?days=${days}`).then(d => setRows(d.rows)).catch(e => setError(e.message))
  }, [days])
  useEffect(() => { api<{ events: HostEvent[] }>('/api/gameroom/host/events').then(d => setEvents(d.events)).catch(() => {}) }, [])

  const byGame = useMemo(() => sum(rows || [], r => r.game_id), [rows])
  const byEvent = useMemo(() => sum((rows || []).filter(r => r.event_key), r => r.event_key), [rows])
  const eventName = (id: string) => events.find(e => e.id === id)?.name || 'Deleted event'
  const total = byGame.reduce((a, r) => ({ plays: a.plays + r.plays, finishes: a.finishes + r.finishes }), { plays: 0, finishes: 0 })

  return (
    <section className="grid gap-5">
      <div className="gr-seg" style={{ maxWidth: 360 }}>
        {[7, 30, 90].map(d => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>)}
      </div>
      {error && <p className="gr-error" role="alert">{error}</p>}
      {rows === null && !error && <p className="gr-muted">Loading...</p>}
      {rows && (
        <>
          <div className="grid grid-cols-2 gap-3" style={{ maxWidth: 420 }}>
            <Tile label="Games started" value={total.plays} />
            <Tile label="Games finished" value={total.finishes} />
          </div>
          <StatTable title="By game" rows={byGame.map(r => ({ ...r, name: GAME_NAME[r.key] || r.key }))} />
          {byEvent.length > 0 && <StatTable title="By event" rows={byEvent.map(r => ({ ...r, name: eventName(r.key) }))} />}
          <p className="gr-hint">Counts only. GameRoom does not track who played.</p>
        </>
      )}
    </section>
  )
}

function sum(rows: StatRow[], key: (r: StatRow) => string) {
  const m = new Map<string, { key: string; plays: number; finishes: number }>()
  for (const r of rows) {
    const k = key(r)
    const cur = m.get(k) || { key: k, plays: 0, finishes: 0 }
    cur.plays += r.plays
    cur.finishes += r.finishes
    m.set(k, cur)
  }
  return Array.from(m.values()).sort((a, b) => b.plays - a.plays)
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="gr-card gr-card-pad">
      <p className="gr-eyebrow">{label}</p>
      <p className="gr-marquee gr-num mt-2" style={{ fontSize: 34 }}>{value.toLocaleString()}</p>
    </div>
  )
}

function StatTable({ title, rows }: { title: string; rows: { name: string; plays: number; finishes: number }[] }) {
  return (
    <div className="gr-card overflow-hidden">
      <h3 className="gr-eyebrow px-4 pt-4 pb-2">{title}</h3>
      {rows.length === 0 ? <p className="gr-muted px-4 pb-4">No plays yet.</p> : (
        <table className="w-full text-left">
          <thead><tr className="gr-muted text-sm"><th className="px-4 py-2 font-semibold">Name</th><th className="px-4 py-2 font-semibold text-right">Started</th><th className="px-4 py-2 font-semibold text-right">Finished</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name} style={{ borderTop: '1px solid var(--gr-line)' }}>
                <td className="px-4 py-3 font-bold">{r.name}</td>
                <td className="px-4 py-3 text-right gr-num">{r.plays}</td>
                <td className="px-4 py-3 text-right gr-num">{r.finishes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
