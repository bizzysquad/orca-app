'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react'
import {
  CUSTOM_FIELD_TYPES,
  defaultArtistAgreements,
  defaultArtistForm,
  defaultTeamAgreements,
  defaultTeamForm,
  DEFAULT_TEAM_ROLES,
  FIELD_TYPE_LABELS,
  LOCKED_FIELDS,
  type Agreement,
  type CrEvent,
  type FieldType,
  type FormField,
} from '@/lib/crooked/events'
import { move, newId, Panel, StringList, Toggle } from '../ui'
import type { SetEvent } from '../EventsTab'

const btn = 'w-8 h-8 rounded-lg border-2 border-[var(--cr-ink)] bg-[var(--cr-paper)] flex items-center justify-center disabled:opacity-30 hover:bg-[var(--cr-tan)] shrink-0'

export default function EventFormsEditor({ event: ev, setEvent }: { event: CrEvent; setEvent: SetEvent }) {
  const [which, setWhich] = useState<'artist' | 'team'>('artist')
  const formKey = which === 'artist' ? 'artistForm' : 'teamForm'
  const agKey = which === 'artist' ? 'artistAgreements' : 'teamAgreements'
  const fields = ev.data[formKey]
  const agreements = ev.data[agKey]
  const setFields = (fn: (f: FormField[]) => FormField[]) => setEvent(e => ({ ...e, data: { ...e.data, [formKey]: fn(e.data[formKey]) } }))
  const setAgreements = (fn: (a: Agreement[]) => Agreement[]) => setEvent(e => ({ ...e, data: { ...e.data, [agKey]: fn(e.data[agKey]) } }))
  const patchField = (i: number, p: Partial<FormField>) => setFields(f => f.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const patchAg = (i: number, p: Partial<Agreement>) => setAgreements(a => a.map((x, j) => (j === i ? { ...x, ...p } : x)))

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {(['artist', 'team'] as const).map(k => (
          <button key={k} onClick={() => setWhich(k)} className={`px-4 py-2 rounded-full border-2 border-[var(--cr-ink)] text-sm font-black uppercase ${which === k ? 'bg-[var(--cr-ink)] text-[var(--cr-paper)]' : 'bg-[var(--cr-paper)]'}`}>
            {k === 'artist' ? 'Performer form' : 'Event team form'}
          </button>
        ))}
        <a href={`/crookedrumor/events/${ev.slug}/${which === 'artist' ? 'apply' : 'team'}`} target="_blank" className="ml-auto self-center text-sm font-black uppercase text-[var(--cr-red)]">Preview form ↗</a>
      </div>

      <Panel
        title="Questions"
        actions={
          <button className="text-xs font-black uppercase inline-flex items-center gap-1 opacity-70 hover:opacity-100" onClick={() => confirm('Reset this form to the default questions?') && setFields(() => (which === 'artist' ? defaultArtistForm() : defaultTeamForm()))}>
            <RotateCcw size={13} /> Reset
          </button>
        }
      >
        <div className="space-y-3">
          {fields.map((f, i) => {
            const locked = LOCKED_FIELDS.has(f.builtin || '')
            const hasOptions = !f.builtin && (f.type === 'select' || f.type === 'choice' || f.type === 'multi')
            return (
              <div key={f.id} className={`rounded-xl border-2 border-[var(--cr-ink)] p-3 ${f.enabled || locked ? 'bg-[var(--cr-paper)]' : 'bg-[var(--cr-tan)]/50 opacity-70'}`}>
                <div className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0 space-y-2">
                    <input className="cr-input !text-[15px] !py-2 font-bold" value={f.label} onChange={x => patchField(i, { label: x.target.value })} placeholder="Question" />
                    <input className="cr-input !text-sm !py-1.5" value={f.help} onChange={x => patchField(i, { help: x.target.value })} placeholder="Help text (optional)" />
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                      {f.builtin ? (
                        <span className="text-xs font-black uppercase text-[var(--cr-muted)]">Built in · {FIELD_TYPE_LABELS[f.type]}</span>
                      ) : (
                        <select className="cr-input !w-auto !py-1.5 !text-sm" value={f.type} onChange={x => patchField(i, { type: x.target.value as FieldType })}>
                          {CUSTOM_FIELD_TYPES.map(t => <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>)}
                        </select>
                      )}
                      {locked ? (
                        <span className="text-xs font-bold text-[var(--cr-muted)]">Always required</span>
                      ) : (
                        <Toggle on={f.required} onChange={v => patchField(i, { required: v })} label="Required" />
                      )}
                      {f.builtin === 'roles' && <span className="text-xs font-bold text-[var(--cr-muted)]">Choices come from the roles list below</span>}
                    </div>
                    {hasOptions && (
                      <div className="pl-1">
                        <div className="text-[11px] font-black uppercase tracking-[0.1em] mb-1">Choices</div>
                        <StringList items={f.options} onChange={v => patchField(i, { options: v })} placeholder="Choice" addLabel="Add choice" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-1.5">
                    <button className={btn} disabled={i === 0} onClick={() => setFields(x => move(x, i, -1))} aria-label="Move up"><ArrowUp size={15} /></button>
                    <button className={btn} disabled={i === fields.length - 1} onClick={() => setFields(x => move(x, i, 1))} aria-label="Move down"><ArrowDown size={15} /></button>
                    {!locked && (
                      <button className={`${btn} ${!f.enabled ? '!bg-[var(--cr-ink)] text-[var(--cr-paper)]' : ''}`} onClick={() => patchField(i, { enabled: !f.enabled })} title={f.enabled ? 'Shown. Click to hide' : 'Hidden. Click to show'} aria-label={f.enabled ? 'Hide' : 'Show'}>
                        {f.enabled ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                    )}
                    {!f.builtin && (
                      <button className={`${btn} hover:!bg-[var(--cr-red)] hover:text-[var(--cr-paper)]`} onClick={() => confirm('Remove this question?') && setFields(x => x.filter((_, j) => j !== i))} aria-label="Delete"><Trash2 size={15} /></button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
          <button
            onClick={() => setFields(x => [...x, { id: newId('q'), builtin: null, label: '', help: '', placeholder: '', type: 'short', options: [], required: false, enabled: true }])}
            className="inline-flex items-center gap-1 text-sm font-black uppercase text-[var(--cr-red)]"
          >
            <Plus size={16} strokeWidth={3} /> Add a question
          </button>
        </div>
      </Panel>

      <Panel
        title="Agreements"
        actions={
          <button className="text-xs font-black uppercase inline-flex items-center gap-1 opacity-70 hover:opacity-100" onClick={() => confirm('Reset to the default agreements?') && setAgreements(() => (which === 'artist' ? defaultArtistAgreements() : defaultTeamAgreements()))}>
            <RotateCcw size={13} /> Reset
          </button>
        }
      >
        <div className="space-y-3">
          {agreements.map((a, i) => (
            <div key={a.id} className={`rounded-xl border-2 border-[var(--cr-ink)] p-3 flex gap-2 items-start ${a.enabled ? 'bg-[var(--cr-paper)]' : 'bg-[var(--cr-tan)]/50 opacity-70'}`}>
              <div className="flex-1 min-w-0 space-y-2">
                <textarea className="cr-input !text-[15px] !py-2" rows={2} value={a.text} onChange={x => patchAg(i, { text: x.target.value })} placeholder="I agree to..." />
                <Toggle on={a.required} onChange={v => patchAg(i, { required: v })} label={a.required ? 'Required to submit' : 'Optional'} />
              </div>
              <div className="flex flex-col sm:flex-row gap-1.5">
                <button className={btn} disabled={i === 0} onClick={() => setAgreements(x => move(x, i, -1))} aria-label="Move up"><ArrowUp size={15} /></button>
                <button className={btn} disabled={i === agreements.length - 1} onClick={() => setAgreements(x => move(x, i, 1))} aria-label="Move down"><ArrowDown size={15} /></button>
                <button className={`${btn} ${!a.enabled ? '!bg-[var(--cr-ink)] text-[var(--cr-paper)]' : ''}`} onClick={() => patchAg(i, { enabled: !a.enabled })} aria-label={a.enabled ? 'Hide' : 'Show'}>
                  {a.enabled ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                <button className={`${btn} hover:!bg-[var(--cr-red)] hover:text-[var(--cr-paper)]`} onClick={() => confirm('Remove this agreement?') && setAgreements(x => x.filter((_, j) => j !== i))} aria-label="Delete"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
          <button onClick={() => setAgreements(x => [...x, { id: newId('ag'), text: '', required: true, enabled: true }])} className="inline-flex items-center gap-1 text-sm font-black uppercase text-[var(--cr-red)]">
            <Plus size={16} strokeWidth={3} /> Add an agreement
          </button>
        </div>
      </Panel>

      {which === 'team' && (
        <Panel
          title="Event team roles"
          actions={
            <button className="text-xs font-black uppercase inline-flex items-center gap-1 opacity-70 hover:opacity-100" onClick={() => setEvent(e => ({ ...e, data: { ...e.data, teamRoles: [...DEFAULT_TEAM_ROLES] } }))}>
              <RotateCcw size={13} /> Reset
            </button>
          }
        >
          <p className="text-sm text-[var(--cr-muted)] mb-3">The choices people pick from for &quot;What would you like to help with?&quot;</p>
          <StringList items={ev.data.teamRoles} onChange={v => setEvent(e => ({ ...e, data: { ...e.data, teamRoles: v } }))} placeholder="Role" addLabel="Add role" />
        </Panel>
      )}
    </div>
  )
}
