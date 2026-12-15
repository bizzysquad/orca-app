'use client'

// GameRoom host controls for DJ Maskoff: the suggestion box and anonymous play
// stats. Reviews are moderated in ORCA > DJ Maskoff.

import { useEffect, useMemo, useState } from 'react'
import { LogOut, Trash2 } from 'lucide-react'
import { GAMES, SUGGESTION_CATEGORIES } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'

interface Suggestion { id: string; category: string; nickname: string | null; message: string; status: string; created_at: string }
interface StatRow { day: string; game_id: string; plays: number; finishes: number }

type Tab = 'suggestions' | 'stats'

const SUGGESTION_STATUSES = [
  { id: 'new', label: 'New' }, { id: 'review', label: 'Under Review' }, { id: 'planned', label: 'Planned' },
  { id: 'building', label: 'In Development' }, { id: 'done', label: 'Completed' }, { id: 'archived', label: 'Archived' },
]
const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(SUGGESTION_CATEGORIES.map(c => [c.id, c.label]))
const GAME_NAME: Record<string, string> = Object.fromEntries(GAMES.map(g => [g.id, g.name]))

async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) { window.location.href = '/gameroom/host/login'; throw new Error('Signed out') }
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data as T
}

export default function HostPage() {
  const [tab, setTab] = useState<Tab>('suggestions')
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
        <div className="gr-seg" style={{ maxWidth: 360 }}>
          <button type="button" aria-pressed={tab === 'suggestions'} onClick={() => setTab('suggestions')}>Suggestions</button>
          <button type="button" aria-pressed={tab === 'stats'} onClick={() => setTab('stats')}>Stats</button>
        </div>
        {tab === 'suggestions' && <SuggestionsTab />}
        {tab === 'stats' && <StatsTab />}
      </div>
    </Shell>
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
  const [days, setDays] = useState(30)
  const [error, setError] = useState('')

  useEffect(() => {
    setRows(null)
    api<{ rows: StatRow[] }>(`/api/gameroom/host/stats?days=${days}`).then(d => setRows(d.rows)).catch(e => setError(e.message))
  }, [days])

  const byGame = useMemo(() => sum(rows || [], r => r.game_id), [rows])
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
