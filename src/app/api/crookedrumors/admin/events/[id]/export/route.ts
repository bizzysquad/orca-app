import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { REG_STATUS_LABELS, PAYMENT_STATUS_LABELS, type Registration } from '@/lib/crooked/events'
import { getEventById, REG_COLUMNS } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'

function cell(v: unknown): string {
  let s = Array.isArray(v) ? v.join(' | ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '')
  // Stop spreadsheet apps from running a cell as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// CSV of one event's registrations. ?kind=artist|team (default both).
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  const ev = await getEventById(params.id)
  if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  const kind = req.nextUrl.searchParams.get('kind')
  let q = getCrAdmin().from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).order('created_at', { ascending: true }).limit(5000)
  if (kind === 'artist' || kind === 'team') q = q.eq('kind', kind)
  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const regs = (data || []) as unknown as Registration[]

  // Custom questions become their own columns, labelled from the forms.
  const custom = [...ev.data.artistForm, ...ev.data.teamForm].filter(f => !f.builtin)
  const agreementTexts = Array.from(new Set(regs.flatMap(r => (r.agreements || []).map(a => a.text))))
  const header = [
    'Type', 'Status', 'Name', 'Contact name', 'Email', 'Phone', 'Preferred contact', 'Instagram', 'Genre', 'Music links', 'Uploaded songs',
    'Availability', 'Roles', 'Experience', 'Notes', ...custom.map(f => f.label), ...agreementTexts.map(t => `Agreed: ${t}`),
    'Fee', 'Paid', 'Payment status', 'Lineup #', 'Set time', 'Attendance', 'Admin notes', 'Submitted',
  ]
  const lines = [header.map(cell).join(',')]
  for (const r of regs) {
    lines.push(
      [
        r.kind === 'artist' ? 'Performer' : 'Event team', REG_STATUS_LABELS[r.status], r.name, r.contact_name, r.email, r.phone, r.contact_method, r.instagram, r.genre,
        r.music_links, (r.tracks || []).map(t => t.name), r.availability, r.roles, r.experience, r.notes,
        ...custom.map(f => r.answers?.[f.id] ?? ''),
        ...agreementTexts.map(t => (r.agreements || []).some(a => a.text === t && a.agreed)),
        (r.fee_cents / 100).toFixed(2), (r.amount_paid_cents / 100).toFixed(2), PAYMENT_STATUS_LABELS[r.payment_status],
        r.slot_order ?? '', r.slot_time, r.attendance.replace('_', ' '), r.admin_notes, r.created_at,
      ].map(cell).join(',')
    )
  }
  const file = `${ev.slug}-${kind || 'registrations'}.csv`
  return new NextResponse('﻿' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}"`, 'Cache-Control': 'no-store' },
  })
}
