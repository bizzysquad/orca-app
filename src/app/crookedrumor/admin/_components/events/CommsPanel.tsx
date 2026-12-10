'use client'

import { useMemo, useState } from 'react'
import { BellRing, Check, Loader2, Send, X } from 'lucide-react'
import { MESSAGE_KEYS, MESSAGE_LABELS, PLACEHOLDERS, type CrEvent, type MessageKey, type Registration } from '@/lib/crooked/events'
import { Panel } from '../ui'

// Email composer: a saved template or a custom message to a set of people.
export function Composer({ event, recipients, onDone, onCancel }: { event: CrEvent; recipients: Registration[]; onDone?: (text: string) => void; onCancel?: () => void }) {
  const [mode, setMode] = useState<'custom' | MessageKey>('custom')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function send() {
    if (!recipients.length) return
    if (mode === 'custom' && (!subject.trim() || !body.trim())) return setResult({ ok: false, text: 'Add a subject and a message.' })
    if (!confirm(`Send this email to ${recipients.length} ${recipients.length === 1 ? 'person' : 'people'}?`)) return
    setBusy(true)
    setResult(null)
    const res = await fetch(`/api/crookedrumors/admin/events/${event.id}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: recipients.map(r => r.id), ...(mode === 'custom' ? { subject, body } : { template: mode }) }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) return setResult({ ok: false, text: data.error || 'Send failed' })
    const text = `Sent to ${data.sent}.${data.failed?.length ? ` Failed: ${data.failed.join('; ')}` : ''}`
    setResult({ ok: !data.failed?.length, text })
    if (!data.failed?.length) { setSubject(''); setBody('') }
    onDone?.(text)
  }

  return (
    <div className="rounded-xl border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-black uppercase">Email {recipients.length} {recipients.length === 1 ? 'person' : 'people'}</div>
        {onCancel && <button onClick={onCancel} aria-label="Close"><X size={18} /></button>}
      </div>
      <select className="cr-input !text-[15px] !py-2" value={mode} onChange={x => setMode(x.target.value as any)}>
        <option value="custom">Write a custom message</option>
        {MESSAGE_KEYS.map(k => <option key={k} value={k}>Template: {MESSAGE_LABELS[k]}</option>)}
      </select>
      {mode === 'custom' ? (
        <>
          <input className="cr-input !text-[15px] !py-2 font-bold" placeholder="Subject" value={subject} onChange={x => setSubject(x.target.value)} />
          <textarea className="cr-input !text-[15px] !py-2" rows={6} placeholder={'Hey {first_name},\n\n...'} value={body} onChange={x => setBody(x.target.value)} />
          <p className="text-xs text-[var(--cr-muted)]">Placeholders: {PLACEHOLDERS.join(' ')}</p>
        </>
      ) : (
        <p className="text-sm text-[var(--cr-muted)]">Uses the saved &quot;{MESSAGE_LABELS[mode]}&quot; template from Email templates.</p>
      )}
      <div className="flex items-center gap-3">
        <button className="cr-btn cr-btn-red cr-btn-sm" disabled={busy || !recipients.length} onClick={send}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} strokeWidth={3} />} Send
        </button>
        {result && <span className={`text-sm font-bold ${result.ok ? 'text-green-800' : 'text-[var(--cr-red)]'}`}>{result.text}</span>}
      </div>
    </div>
  )
}

const GROUPS: { id: string; label: string; match: (r: Registration) => boolean }[] = [
  { id: 'approved', label: 'Everyone approved', match: r => r.status === 'approved' },
  { id: 'approved_artist', label: 'Approved performers', match: r => r.status === 'approved' && r.kind === 'artist' },
  { id: 'approved_team', label: 'Approved event team', match: r => r.status === 'approved' && r.kind === 'team' },
  { id: 'pending', label: 'Pending review', match: r => r.status === 'pending' },
  { id: 'waitlisted', label: 'Waitlisted', match: r => r.status === 'waitlisted' },
  { id: 'unpaid', label: 'Fee unpaid', match: r => (r.payment_status === 'requested' || r.payment_status === 'due') && r.status !== 'declined' && r.status !== 'withdrawn' },
  { id: 'active', label: 'Everyone still in the running', match: r => r.status !== 'declined' && r.status !== 'withdrawn' },
]

export default function CommsPanel({ event, regs, messages, reload }: { event: CrEvent; regs: Registration[]; messages: any[]; reload: () => void }) {
  const [group, setGroup] = useState('approved')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const recipients = useMemo(() => regs.filter(GROUPS.find(g => g.id === group)!.match), [regs, group])
  const nameOf = (id: string | null) => regs.find(r => r.id === id)?.name || ''

  async function reminders() {
    if (!confirm('Send the reminder email now to approved applicants who have not had one yet?')) return
    setBusy(true)
    const res = await fetch(`/api/crookedrumors/admin/events/${event.id}/message`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reminders: true }) })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    setNote(res.ok ? `Reminders sent: ${data.sent}.${data.failed?.length ? ' ' + data.failed.join(' ') : ''}` : data.error || 'Failed')
    reload()
  }

  return (
    <div className="space-y-5">
      <Panel title="Mass email">
        <div className="flex flex-wrap gap-2 mb-4">
          {GROUPS.map(g => {
            const n = regs.filter(g.match).length
            return (
              <button key={g.id} onClick={() => setGroup(g.id)} className={`px-3 py-1.5 rounded-full border-2 border-[var(--cr-ink)] text-sm font-bold ${group === g.id ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)]'}`}>
                {g.label} ({n})
              </button>
            )
          })}
        </div>
        <Composer event={event} recipients={recipients} onDone={() => reload()} />
        <p className="text-xs text-[var(--cr-muted)] mt-2">To email specific people, select them in the Performers or Event team list.</p>
      </Panel>

      <Panel title="Event reminder">
        <p className="text-sm mb-3">
          {event.data.reminderDaysBefore > 0
            ? `Goes out automatically ${event.data.reminderDaysBefore} day${event.data.reminderDaysBefore === 1 ? '' : 's'} before the event to approved applicants (each person gets it once).`
            : 'Automatic reminders are off for this event (Event details → Automatic reminder).'}
        </p>
        <div className="flex items-center gap-3">
          <button className="cr-btn cr-btn-paper cr-btn-sm" disabled={busy} onClick={reminders}>{busy ? <Loader2 size={14} className="animate-spin" /> : <BellRing size={14} />} Send reminders now</button>
          {note && <span className="text-sm font-bold">{note}</span>}
        </div>
      </Panel>

      <Panel title="Sent emails">
        {messages.length === 0 ? (
          <p className="text-sm text-[var(--cr-muted)]">Nothing sent yet.</p>
        ) : (
          <div className="divide-y-2 divide-[var(--cr-tan)] text-sm">
            {messages.map(m => (
              <div key={m.id} className="py-2 flex gap-3 items-start">
                {m.ok ? <Check size={16} className="text-green-700 shrink-0 mt-0.5" /> : <X size={16} className="text-[var(--cr-red)] shrink-0 mt-0.5" />}
                <div className="flex-1 min-w-0">
                  <div className="font-bold truncate">{m.subject}</div>
                  <div className="text-xs text-[var(--cr-muted)]">
                    {nameOf(m.registration_id) || m.to_email} · {m.template === 'custom' ? 'Custom' : MESSAGE_LABELS[m.template as MessageKey] || m.template} · {new Date(m.created_at).toLocaleString()}
                    {!m.ok && m.error ? <span className="text-[var(--cr-red)]"> · {m.error}</span> : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}

