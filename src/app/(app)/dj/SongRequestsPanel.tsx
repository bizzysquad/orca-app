'use client'

// GameRoom song requests and tips (ORCA > DJ Maskoff > Songs).
// Queue order: Play It Now, Next Up, paid, then free; oldest first in each.
// Paid requests are promised plays, so they can only be marked Played.
// Free ones can also be skipped. Refreshes every 15 seconds.

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { Panel, PanelTitle, Button, Choice } from '@/components/ui/kit'
import { isPaid, money, queueOrder, tierFor, type RequestKind, type RequestStatus } from '@/lib/gameroom/requests'

interface Row {
  id: string
  kind: RequestKind
  amount_cents: number
  song: string | null
  artist: string | null
  name: string | null
  note: string | null
  status: RequestStatus
  paid_at: string | null
  done_at: string | null
  created_at: string
  flags: string[]
}

type View = 'queue' | 'done' | 'tips'

const FLAG_LABEL: Record<string, string> = { language: 'Explicit words', link: 'Has a link', email: 'Has an email', phone: 'Has a phone number' }

function when(iso: string): string {
  const d = new Date(iso)
  const today = new Date().toDateString() === d.toDateString()
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return today ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}

export default function SongRequestsPanel({ onCount }: { onCount?: (n: number) => void }) {
  const { theme } = useTheme()
  const [rows, setRows] = useState<Row[]>([])
  const [view, setView] = useState<View>('queue')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/gameroom/requests/admin', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not load requests')
      setRows(data.rows || [])
      setError('')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 15000)
    return () => clearInterval(t)
  }, [load])

  const queue = queueOrder(rows)
  const newTips = rows.filter(r => r.kind === 'tip' && r.status === 'queued')
  useEffect(() => { onCount?.(queue.length) }, [queue.length, onCount])

  const move = async (id: string, status: RequestStatus) => {
    setBusy(id)
    try {
      const res = await fetch('/api/gameroom/requests/admin', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not update that request')
      setRows(prev => prev.map(r => (r.id === id ? { ...r, status, done_at: status === 'queued' ? null : new Date().toISOString() } : r)))
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const done = rows.filter(r => r.kind !== 'tip' && (r.status === 'played' || r.status === 'skipped'))
    .sort((a, b) => Date.parse(b.done_at || b.created_at) - Date.parse(a.done_at || a.created_at))
  const tips = rows.filter(r => r.kind === 'tip').sort((a, b) => Date.parse(b.paid_at || b.created_at) - Date.parse(a.paid_at || a.created_at))
  const todayStr = new Date().toDateString()
  const paidRows = rows.filter(r => r.amount_cents > 0 && r.paid_at)
  const today = paidRows.filter(r => new Date(r.paid_at!).toDateString() === todayStr).reduce((s, r) => s + r.amount_cents, 0)
  const owed = queue.filter(r => isPaid(r.kind)).length

  const tierColor = (k: RequestKind) => (k === 'now' ? theme.bad : k === 'next' ? theme.accent : k === 'request' ? theme.ok : theme.subtext)

  return (
    <Panel>
      <PanelTitle
        title="Song requests"
        sub="From GameRoom. Paid requests are promised plays and are not refundable. Free ones are up to you."
        right={<span className="text-[13px] tnum" style={{ color: theme.subtext }}>Today {money(today)}</span>}
      />
      <div className="mb-3">
        <Choice<View> value={view} onChange={setView} options={[
          { value: 'queue', label: `Queue${queue.length ? ` (${queue.length})` : ''}` },
          { value: 'done', label: 'Played' },
          { value: 'tips', label: `Tips${newTips.length ? ` (${newTips.length} new)` : ''}` },
        ]} />
      </div>
      {error && <p className="text-[13px] mb-2" style={{ color: theme.bad }}>{error}</p>}
      {view === 'queue' && owed > 0 && <p className="text-[13px] mb-2" style={{ color: theme.accent }}>{owed} paid {owed === 1 ? 'request is' : 'requests are'} waiting to be played.</p>}

      {!loaded ? null : view === 'tips' ? (
        tips.length === 0 ? <p className="text-[13px]" style={{ color: theme.subtext }}>No tips in the last two weeks.</p> : (
          <ul>
            {tips.map((r, i) => (
              <li key={r.id} className="py-3 flex items-start gap-3" style={{ borderTop: i ? `1px solid ${theme.border}` : undefined }}>
                <span className="text-[15px] font-semibold tnum" style={{ color: theme.ok, minWidth: 56 }}>{money(r.amount_cents)}</span>
                <span className="flex-1 min-w-0">
                  <span className="text-[13px] font-medium" style={{ color: theme.text }}>{r.name || 'A guest'}</span>
                  <span className="text-[11px] ml-2" style={{ color: theme.subtext }}>{when(r.paid_at || r.created_at)}</span>
                  {r.note && <p className="text-[13px] mt-0.5" style={{ color: theme.subtext }}>{r.note}</p>}
                </span>
                {r.status === 'queued' && <Button size="sm" disabled={busy === r.id} onClick={() => move(r.id, 'played')}>Seen</Button>}
              </li>
            ))}
          </ul>
        )
      ) : (view === 'queue' ? queue : done).length === 0 ? (
        <p className="text-[13px]" style={{ color: theme.subtext }}>{view === 'queue' ? 'No requests waiting.' : 'Nothing played in the last two weeks.'}</p>
      ) : (
        <ul>
          {(view === 'queue' ? queue : done).map((r, i) => (
            <li key={r.id} className="py-3" style={{ borderTop: i ? `1px solid ${theme.border}` : undefined }}>
              <div className="flex items-start gap-3">
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md flex-none mt-0.5" style={{ color: tierColor(r.kind), border: `1px solid ${tierColor(r.kind)}55` }}>
                  {r.kind === 'free' ? 'Free' : `${tierFor(r.kind)?.label} ${money(r.amount_cents)}`}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="text-[14px] font-semibold" style={{ color: theme.text }}>{r.song}</span>
                  {r.artist && <span className="text-[13px]" style={{ color: theme.subtext }}> · {r.artist}</span>}
                  <p className="text-[11px] mt-0.5" style={{ color: theme.subtext }}>
                    {r.name || 'A guest'} · {when(r.paid_at || r.created_at)}{r.status === 'skipped' ? ' · Skipped' : ''}
                  </p>
                  {r.note && <p className="text-[13px] mt-0.5" style={{ color: theme.subtext }}>&ldquo;{r.note}&rdquo;</p>}
                  {r.flags.length > 0 && <p className="text-[11px] mt-0.5" style={{ color: theme.bad }}>{r.flags.map(f => FLAG_LABEL[f] || f).join(' · ')}</p>}
                </span>
                <span className="flex gap-1.5 flex-none">
                  {view === 'queue' ? (
                    <>
                      <Button size="sm" variant="primary" disabled={busy === r.id} onClick={() => move(r.id, 'played')}>Played</Button>
                      {r.kind === 'free' && <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => move(r.id, 'skipped')}>Skip</Button>}
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => move(r.id, 'queued')}>Undo</Button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
