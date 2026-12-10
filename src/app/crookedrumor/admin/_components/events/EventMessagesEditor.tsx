'use client'

import { RotateCcw } from 'lucide-react'
import { DEFAULT_MESSAGES, MESSAGE_KEYS, MESSAGE_LABELS, PLACEHOLDERS, type CrEvent, type MessageKey } from '@/lib/crooked/events'
import { Panel } from '../ui'
import type { SetEvent } from '../EventsTab'

const WHEN: Record<MessageKey, string> = {
  submitted: 'Sent right after someone applies (when they are not approved automatically).',
  approved: 'Sent when you approve someone, or when they are approved automatically.',
  declined: 'Sent when you decline someone (you can choose not to email).',
  waitlisted: 'Sent when someone is waitlisted, by you or because the event is full.',
  payment_request: 'Sent by the Request payment button.',
  payment_confirmed: 'Sent when a registration fee payment goes through.',
  reminder: 'Sent to approved applicants before the event (automatic, or from Messages).',
  updated: 'Offered when you save a new date, time, or venue.',
  cancelled: 'Offered when you set the event to Cancelled.',
}

export default function EventMessagesEditor({ event: ev, setEvent }: { event: CrEvent; setEvent: SetEvent }) {
  const set = (key: MessageKey, part: 'subject' | 'body', value: string) =>
    setEvent(e => {
      const cur = e.data.messages[key] || DEFAULT_MESSAGES[key]
      return { ...e, data: { ...e.data, messages: { ...e.data.messages, [key]: { ...cur, [part]: value } } } }
    })
  const reset = (key: MessageKey) =>
    setEvent(e => {
      const { [key]: _drop, ...rest } = e.data.messages
      return { ...e, data: { ...e.data, messages: rest } }
    })

  return (
    <div className="space-y-5">
      <div className="cr-card-flat p-4 text-sm">
        <b>Placeholders</b> fill in automatically: {PLACEHOLDERS.map(p => <code key={p} className="font-mono bg-[var(--cr-tan)] px-1 rounded mr-1">{p}</code>)}
        <p className="mt-1 text-[var(--cr-muted)]">Every email gets a button to the applicant&apos;s status page, which becomes a Pay button when a fee is due.</p>
      </div>
      {MESSAGE_KEYS.map(key => {
        const tpl = ev.data.messages[key] || DEFAULT_MESSAGES[key]
        const custom = !!ev.data.messages[key]
        return (
          <Panel
            key={key}
            title={MESSAGE_LABELS[key]}
            actions={custom ? <button className="text-xs font-black uppercase inline-flex items-center gap-1 opacity-70 hover:opacity-100" onClick={() => reset(key)}><RotateCcw size={13} /> Default</button> : <span className="text-xs font-bold text-[var(--cr-muted)]">Default</span>}
          >
            <p className="text-xs text-[var(--cr-muted)] -mt-2 mb-3">{WHEN[key]}</p>
            <input className="cr-input !text-[15px] !py-2 font-bold mb-2" value={tpl.subject} onChange={x => set(key, 'subject', x.target.value)} aria-label="Subject" />
            <textarea className="cr-input !text-[15px] !py-2" rows={6} value={tpl.body} onChange={x => set(key, 'body', x.target.value)} aria-label="Message" />
          </Panel>
        )
      })}
    </div>
  )
}
