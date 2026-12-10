'use client'

import { EVENT_STATUSES, EVENT_STATUS_LABELS, EVENT_TYPES, slugify, type CrEvent, type EventData } from '@/lib/crooked/events'
import { Field, Money, Panel, StringList, Text, Toggle, UploadButton } from '../ui'
import type { SetEvent } from '../EventsTab'

const TIMEZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Phoenix']

export default function EventDetailsEditor({ event: ev, setEvent }: { event: CrEvent; setEvent: SetEvent }) {
  const d = ev.data
  const setData = <K extends keyof EventData>(k: K, v: EventData[K]) => setEvent(e => ({ ...e, data: { ...e.data, [k]: v } }))
  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v) || 0)) || null)

  return (
    <div className="space-y-5">
      <Panel title="Basics">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Event name"><Text value={ev.name} onChange={v => setEvent(e => ({ ...e, name: v }))} /></Field>
          <Field label="Link" hint={`orcafin.app/crookedrumor/events/${ev.slug || '...'}`}>
            <input className="cr-input !text-[15px] !py-2.5" value={ev.slug} onChange={x => setEvent(e => ({ ...e, slug: x.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }))} onBlur={() => setEvent(e => ({ ...e, slug: slugify(e.slug || e.name) }))} />
          </Field>
          <Field label="Type of event">
            <input className="cr-input !text-[15px] !py-2.5" list="cr-event-types" value={d.eventType} onChange={x => setData('eventType', x.target.value)} />
            <datalist id="cr-event-types">{EVENT_TYPES.map(t => <option key={t} value={t} />)}</datalist>
          </Field>
          <Field label="Status" hint="Registration Open is the only status that takes sign ups.">
            <select className="cr-input !text-[15px] !py-2.5" value={ev.status} onChange={x => setEvent(e => ({ ...e, status: x.target.value as CrEvent['status'] }))}>
              {EVENT_STATUSES.map(s => <option key={s} value={s}>{EVENT_STATUS_LABELS[s]}</option>)}
            </select>
          </Field>
          <div className="md:col-span-2 flex flex-wrap gap-6">
            <Toggle on={ev.visibility === 'public'} onChange={v => setEvent(e => ({ ...e, visibility: v ? 'public' : 'private' }))} label={ev.visibility === 'public' ? 'Public: listed on the events page' : 'Private: only people with the link can see it'} />
          </div>
          <Field label="Description" className="md:col-span-2"><Text area rows={5} value={d.description} onChange={v => setData('description', v)} placeholder="What is this event about? Who should come?" /></Field>
        </div>
      </Panel>

      <Panel title="Flyer">
        <div className="flex flex-wrap gap-4 items-start">
          <div className="w-32 aspect-[4/5] rounded-xl overflow-hidden border-2 border-[var(--cr-ink)] bg-[var(--cr-tan)] flex items-center justify-center text-xs font-bold text-[var(--cr-muted)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {d.flyerUrl ? <img src={d.flyerUrl} alt="" className="w-full h-full object-cover" /> : 'No flyer'}
          </div>
          <div className="flex-1 min-w-[14rem] space-y-3">
            <UploadButton accept="image/*" folder="events" label={d.flyerUrl ? 'Replace flyer' : 'Upload flyer'} onUploaded={url => setData('flyerUrl', url)} />
            <Field label="Or paste an image link"><Text value={d.flyerUrl} onChange={v => setData('flyerUrl', v.trim())} placeholder="https://..." /></Field>
            <p className="text-xs text-[var(--cr-muted)]">Portrait (4:5) works best. The flyer is also the preview image when the link is shared on social media.</p>
          </div>
        </div>
      </Panel>

      <Panel title="When and where">
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Field label="Date"><input type="date" className="cr-input !text-[15px] !py-2.5" value={ev.event_date || ''} onChange={x => setEvent(e => ({ ...e, event_date: x.target.value || null }))} /></Field>
          <Field label="Start time"><input type="time" className="cr-input !text-[15px] !py-2.5" value={d.startTime} onChange={x => setData('startTime', x.target.value)} /></Field>
          <Field label="End time"><input type="time" className="cr-input !text-[15px] !py-2.5" value={d.endTime} onChange={x => setData('endTime', x.target.value)} /></Field>
          <Field label="Artist check in"><input type="time" className="cr-input !text-[15px] !py-2.5" value={d.checkInTime} onChange={x => setData('checkInTime', x.target.value)} /></Field>
          <Field label="Venue name" className="sm:col-span-2"><Text value={d.venueName} onChange={v => setData('venueName', v)} /></Field>
          <Field label="Venue address" className="sm:col-span-2"><Text value={d.venueAddress} onChange={v => setData('venueAddress', v)} /></Field>
          <Field label="Time zone" className="sm:col-span-2">
            <select className="cr-input !text-[15px] !py-2.5" value={d.timezone} onChange={x => setData('timezone', x.target.value)}>
              {TIMEZONES.map(t => <option key={t}>{t}</option>)}
            </select>
          </Field>
        </div>
      </Panel>

      <Panel title="Registration">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <Toggle on={d.allowArtists} onChange={v => setData('allowArtists', v)} label="Take performer applications" />
            <Toggle on={d.allowTeam} onChange={v => setData('allowTeam', v)} label="Take event team sign ups" />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Registration deadline" hint="Last day to apply. Leave blank to keep it open until you close it.">
              <input type="date" className="cr-input !text-[15px] !py-2.5" value={d.deadline} onChange={x => setData('deadline', x.target.value)} />
            </Field>
            <Field label="Max performers" hint="Blank = no limit">
              <input className="cr-input !text-[15px] !py-2.5" inputMode="numeric" value={d.capacity ?? ''} onChange={x => setData('capacity', num(x.target.value))} />
            </Field>
            <Field label="Max event team" hint="Blank = no limit">
              <input className="cr-input !text-[15px] !py-2.5" inputMode="numeric" value={d.teamCapacity ?? ''} onChange={x => setData('teamCapacity', num(x.target.value))} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-6">
            <Toggle on={d.autoApproveArtists} onChange={v => setData('autoApproveArtists', v)} label="Auto approve performers while spots last" />
            <Toggle on={d.autoApproveTeam} onChange={v => setData('autoApproveTeam', v)} label="Auto approve event team" />
          </div>
          <p className="text-xs text-[var(--cr-muted)]">When auto approve is off, applicants are told that applying does not guarantee a spot. Once the limit is reached, new sign ups go to the waitlist.</p>
        </div>
      </Panel>

      <Panel title="Performer fee">
        <div className="grid sm:grid-cols-2 gap-4 items-start">
          <Field label="Registration fee" hint="0 = free. Charged through your existing Stripe account. Event team sign ups are always free.">
            <Money cents={d.feeCents} onChange={c => setData('feeCents', c || 0)} />
          </Field>
          {d.feeCents > 0 && (
            <Field label="When do performers pay?">
              <div className="space-y-2 mt-1">
                {([
                  ['after_approval', 'After I approve them', 'They apply for free. Approving sends a payment link.'],
                  ['on_register', 'When they apply', 'They pay at the end of the form. Approval (manual or automatic) happens after payment.'],
                ] as const).map(([val, title, sub]) => (
                  <label key={val} className="flex gap-2.5 items-start cursor-pointer">
                    <input type="radio" className="mt-1 accent-[var(--cr-red)]" checked={d.paymentTiming === val} onChange={() => setData('paymentTiming', val)} />
                    <span className="text-sm"><b>{title}</b><span className="block text-[var(--cr-muted)]">{sub}</span></span>
                  </label>
                ))}
              </div>
            </Field>
          )}
        </div>
      </Panel>

      <div className="grid md:grid-cols-2 gap-5">
        <Panel title="Artist perks">
          <StringList items={d.perks} onChange={v => setData('perks', v)} placeholder="Professional video of your set" addLabel="Add perk" />
        </Panel>
        <Panel title="Performance requirements">
          <StringList items={d.requirements} onChange={v => setData('requirements', v)} placeholder="Bring your instrumental on a USB drive" addLabel="Add requirement" />
        </Panel>
      </div>

      <Panel title="Terms and conditions">
        <Text area rows={6} value={d.terms} onChange={v => setData('terms', v)} placeholder="Shown on the event page and linked from the agreements on the form." />
      </Panel>

      <Panel title="Tickets">
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Ticket link" hint="An RSVP event page, Eventbrite, anything. Blank hides the button." className="sm:col-span-3"><Text value={d.ticketUrl} onChange={v => setData('ticketUrl', v.trim())} placeholder="https://orcafin.app/RSVP/..." /></Field>
          <Field label="Button text"><Text value={d.ticketLabel} onChange={v => setData('ticketLabel', v)} /></Field>
          <Field label="Price note"><Text value={d.ticketPriceText} onChange={v => setData('ticketPriceText', v)} placeholder="$15 at the door" /></Field>
        </div>
      </Panel>

      <Panel title="Automatic reminder">
        <Field label="Days before the event" hint="Approved applicants get one reminder email this many days out (checked daily). 0 = off. You can also send it by hand from Messages.">
          <input className="cr-input !text-[15px] !py-2.5 !w-28" inputMode="numeric" value={d.reminderDaysBefore} onChange={x => setData('reminderDaysBefore', Math.max(0, Math.min(30, Math.round(Number(x.target.value) || 0))))} />
        </Field>
      </Panel>
    </div>
  )
}
