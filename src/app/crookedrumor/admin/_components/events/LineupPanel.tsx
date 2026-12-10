'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Loader2, Printer, UserX } from 'lucide-react'
import { formatEventDate, formatTime, type Attendance, type CrEvent, type Registration } from '@/lib/crooked/events'
import { Panel } from '../ui'
import { patchRegs, type SetRegs } from './api'

const byLineup = (a: Registration, b: Registration) =>
  (a.slot_order ?? 1e9) - (b.slot_order ?? 1e9) || a.created_at.localeCompare(b.created_at)

export default function LineupPanel({ event, regs, setRegs }: { event: CrEvent; regs: Registration[]; setRegs: SetRegs }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const artists = useMemo(() => regs.filter(r => r.kind === 'artist' && r.status === 'approved').sort(byLineup), [regs])
  const team = useMemo(() => regs.filter(r => r.kind === 'team' && r.status === 'approved').sort((a, b) => a.name.localeCompare(b.name)), [regs])

  async function run(body: Record<string, unknown>) {
    setBusy(true)
    setErr('')
    const failed = await patchRegs(event.id, body, setRegs)
    setBusy(false)
    if (failed.length) setErr(failed.join(' · '))
  }

  function reorder(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= artists.length) return
    const order = artists.map(r => r.id)
    ;[order[i], order[j]] = [order[j], order[i]]
    run({ ids: order, action: 'lineup', order })
  }

  const checkedIn = (list: Registration[]) => list.filter(r => r.attendance === 'checked_in').length

  return (
    <div className="space-y-5 cr-print-lineup">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-bold text-[var(--cr-muted)]">
          {formatEventDate(event.event_date)}{event.data.checkInTime ? ` · Artist check in ${formatTime(event.data.checkInTime)}` : ''}
        </div>
        <div className="flex items-center gap-2">
          {busy && <Loader2 size={16} className="animate-spin" />}
          <button className="cr-btn cr-btn-paper cr-btn-sm" onClick={() => window.print()}><Printer size={14} /> Print</button>
        </div>
      </div>
      {err && <p className="text-sm font-bold text-[var(--cr-red)]">{err}</p>}

      <Panel title={`Performer lineup (${checkedIn(artists)}/${artists.length} checked in)`}>
        {artists.length === 0 ? (
          <p className="text-sm text-[var(--cr-muted)]">Approved performers show up here. Use the arrows to set the running order.</p>
        ) : (
          <div className="space-y-2">
            {artists.map((r, i) => (
              <div key={r.id} className="rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] p-2.5 flex flex-wrap items-center gap-2.5">
                <span className="cr-display text-2xl w-9 text-center">{i + 1}</span>
                <div className="flex-1 min-w-[9rem]">
                  <div className="font-black">{r.name}</div>
                  <div className="text-xs text-[var(--cr-muted)] font-bold">{[r.genre, r.phone].filter(Boolean).join(' · ')}</div>
                </div>
                <SetTime r={r} onSave={v => run({ ids: [r.id], action: 'slot', slot_time: v })} />
                <AttendanceButtons r={r} onChange={a => run({ ids: [r.id], action: 'attendance', attendance: a })} />
                <div className="flex gap-1 print:hidden">
                  <button className="w-8 h-8 rounded-lg border-2 border-[var(--cr-ink)] flex items-center justify-center disabled:opacity-30" disabled={busy || i === 0} onClick={() => reorder(i, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
                  <button className="w-8 h-8 rounded-lg border-2 border-[var(--cr-ink)] flex items-center justify-center disabled:opacity-30" disabled={busy || i === artists.length - 1} onClick={() => reorder(i, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title={`Event team (${checkedIn(team)}/${team.length} checked in)`}>
        {team.length === 0 ? (
          <p className="text-sm text-[var(--cr-muted)]">Approved event team members show up here.</p>
        ) : (
          <div className="space-y-2">
            {team.map(r => (
              <div key={r.id} className="rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] p-2.5 flex flex-wrap items-center gap-2.5">
                <div className="flex-1 min-w-[9rem]">
                  <div className="font-black">{r.name}</div>
                  <div className="text-xs text-[var(--cr-muted)] font-bold">{[r.roles.join(', '), r.phone].filter(Boolean).join(' · ')}</div>
                </div>
                <SetTime r={r} placeholder="Call time" onSave={v => run({ ids: [r.id], action: 'slot', slot_time: v })} />
                <AttendanceButtons r={r} onChange={a => run({ ids: [r.id], action: 'attendance', attendance: a })} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}

function SetTime({ r, onSave, placeholder = 'Set time' }: { r: Registration; onSave: (v: string) => void; placeholder?: string }) {
  const [v, setV] = useState(r.slot_time)
  return (
    <input
      className="cr-input !w-32 !py-1.5 !text-sm"
      value={v}
      placeholder={placeholder}
      onChange={x => setV(x.target.value)}
      onBlur={() => v !== r.slot_time && onSave(v.trim())}
      onKeyDown={x => x.key === 'Enter' && (x.target as HTMLInputElement).blur()}
      aria-label={`${placeholder} for ${r.name}`}
    />
  )
}

function AttendanceButtons({ r, onChange }: { r: Registration; onChange: (a: Attendance) => void }) {
  return (
    <div className="flex gap-1">
      <button
        onClick={() => onChange(r.attendance === 'checked_in' ? 'unknown' : 'checked_in')}
        className={`px-2.5 py-1.5 rounded-lg border-2 border-[var(--cr-ink)] text-xs font-black uppercase inline-flex items-center gap-1 ${r.attendance === 'checked_in' ? 'bg-green-300' : 'bg-[var(--cr-paper)]'}`}
      >
        <Check size={13} strokeWidth={3} /> Here
      </button>
      <button
        onClick={() => onChange(r.attendance === 'no_show' ? 'unknown' : 'no_show')}
        className={`px-2.5 py-1.5 rounded-lg border-2 border-[var(--cr-ink)] text-xs font-black uppercase inline-flex items-center gap-1 ${r.attendance === 'no_show' ? 'bg-red-200' : 'bg-[var(--cr-paper)]'}`}
      >
        <UserX size={13} /> No show
      </button>
    </div>
  )
}
