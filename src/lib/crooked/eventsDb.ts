// Crooked Rumor events: server only helpers (service role DB access, emails,
// Stripe). API routes are thin wrappers around these.
import { randomBytes } from 'node:crypto'
import { getCrAdmin, loadSite } from './db'
import { getStripe } from './stripe'
import { esc, FROM, wrap } from './notify'
import {
  DEFAULT_MESSAGES,
  fmtMoney,
  formatEventDate,
  formatTime,
  normalizeEventData,
  timeRange,
  todayIn,
  type CrEvent,
  type MessageKey,
  type MessageTemplate,
  type PaymentStatus,
  type RegKind,
  type Registration,
  type RegStatus,
} from './events'
import type { SiteSettings } from './types'

export const PRIVATE_BUCKET = 'crooked-rumors-private'

// Admin views get every column except the rate limit fingerprint.
export const REG_COLUMNS =
  'id, event_id, kind, status, token, name, contact_name, email, phone, contact_method, instagram, genre, music_links, tracks, availability, roles, experience, notes, answers, agreements, admin_notes, fee_cents, amount_paid_cents, payment_status, slot_order, slot_time, attendance, created_at, updated_at'

export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === 'PGRST205' || error.code === '42P01' || /schema cache|does not exist/i.test(error.message || ''))
}

export function rowToEvent(row: any): CrEvent {
  return { ...row, archived: !!row.archived, data: normalizeEventData(row.data) }
}

export async function getEventBySlug(slug: string): Promise<CrEvent | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null
  const { data } = await getCrAdmin().from('cr_events').select('*').eq('slug', slug).maybeSingle()
  return data ? rowToEvent(data) : null
}

export async function getEventById(id: string): Promise<CrEvent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data } = await getCrAdmin().from('cr_events').select('*').eq('id', id).maybeSingle()
  return data ? rowToEvent(data) : null
}

// Public listing: published, public, not archived.
export async function listPublicEvents(): Promise<{ events: CrEvent[]; dbReady: boolean }> {
  try {
    const { data, error } = await getCrAdmin()
      .from('cr_events')
      .select('*')
      .eq('archived', false)
      .eq('visibility', 'public')
      .neq('status', 'draft')
      .order('event_date', { ascending: true, nullsFirst: false })
      .limit(200)
    if (error) return { events: [], dbReady: false }
    return { events: (data || []).map(rowToEvent), dbReady: true }
  } catch {
    return { events: [], dbReady: false }
  }
}

export async function countApproved(eventId: string, kind: RegKind): Promise<number> {
  const { count } = await getCrAdmin()
    .from('cr_event_registrations')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId)
    .eq('kind', kind)
    .eq('status', 'approved')
  return count || 0
}

export function capacityFor(ev: CrEvent, kind: RegKind): number | null {
  return kind === 'artist' ? ev.data.capacity : ev.data.teamCapacity
}

export async function spotsLeft(ev: CrEvent, kind: RegKind): Promise<number | null> {
  const cap = capacityFor(ev, kind)
  if (!cap) return null
  return Math.max(0, cap - (await countApproved(ev.id, kind)))
}

// Where an automatically approved application lands.
export async function autoStatus(ev: CrEvent, kind: RegKind): Promise<RegStatus> {
  const auto = kind === 'artist' ? ev.data.autoApproveArtists : ev.data.autoApproveTeam
  if (!auto) return 'pending'
  const left = await spotsLeft(ev, kind)
  return left === 0 ? 'waitlisted' : 'approved'
}

export function newToken(): string {
  return randomBytes(18).toString('base64url')
}

export function feeFor(ev: CrEvent, kind: RegKind): number {
  return kind === 'artist' ? ev.data.feeCents : 0
}

export function amountDue(r: Pick<Registration, 'fee_cents' | 'amount_paid_cents' | 'payment_status'>): number {
  if (r.payment_status !== 'due' && r.payment_status !== 'requested') return 0
  return Math.max(0, r.fee_cents - r.amount_paid_cents)
}

// Payment state once a registration is approved: a fee that is not yet
// settled becomes "requested".
export function paymentOnApprove(r: Pick<Registration, 'fee_cents' | 'amount_paid_cents' | 'payment_status'>): PaymentStatus {
  if (r.payment_status === 'paid' || r.payment_status === 'waived' || r.payment_status === 'refunded') return r.payment_status
  if (r.fee_cents > 0 && r.amount_paid_cents < r.fee_cents) return r.payment_status === 'due' ? 'due' : 'requested'
  return 'not_required'
}

export function statusUrl(origin: string, token: string) {
  return `${origin}/crookedrumor/registration/${token}`
}

// ── Email ────────────────────────────────────────────────────────────────

function templateFor(ev: CrEvent, key: MessageKey): MessageTemplate {
  const o = ev.data.messages[key]
  const d = DEFAULT_MESSAGES[key]
  return { subject: o?.subject?.trim() || d.subject, body: o?.body?.trim() || d.body }
}

function vars(ev: CrEvent, r: Registration, origin: string): Record<string, string> {
  const due = amountDue(r)
  const link = statusUrl(origin, r.token)
  return {
    name: r.name,
    first_name: (r.kind === 'artist' ? r.contact_name || r.name : r.name).split(' ')[0] || r.name,
    event: ev.name,
    date: formatEventDate(ev.event_date),
    time: timeRange(ev.data) || 'To be announced',
    check_in: formatTime(ev.data.checkInTime) || 'We will send it before the event',
    venue: ev.data.venueName || 'To be announced',
    address: ev.data.venueAddress || '',
    amount: fmtMoney(due || r.fee_cents),
    payment_line: due > 0 ? `Your registration fee of ${fmtMoney(due)} is due. Use the button below to pay securely.` : '',
    status_link: link,
  }
}

function fill(text: string, v: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m))
}

function bodyHtml(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/,\s*\n/g, '\n') // "Venue: X, " when the address is blank
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .split('\n\n')
    .map(p => `<p style="margin:0 0 12px;">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

export function renderMessage(ev: CrEvent, r: Registration, tpl: MessageTemplate, origin: string) {
  const v = vars(ev, r, origin)
  const subject = fill(tpl.subject, v).replace(/\s+/g, ' ').trim().slice(0, 200)
  const due = amountDue(r)
  const button = due > 0 ? { text: `Pay ${fmtMoney(due)}`, url: v.status_link } : { text: 'View your registration', url: v.status_link }
  return { subject, html: wrap(esc(ev.name), bodyHtml(fill(tpl.body, v)), button) }
}

async function resendSend(to: string, subject: string, html: string, replyTo?: string): Promise<{ ok: boolean; error: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { ok: false, error: 'Email is not configured (RESEND_API_KEY is missing).' }
  try {
    const { Resend } = await import('resend')
    const result = await new Resend(apiKey).emails.send({ from: FROM, to, subject, html, ...(replyTo ? { replyTo } : {}) })
    return result.error ? { ok: false, error: result.error.message } : { ok: true, error: '' }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Send failed' }
  }
}

// Sends one templated (or custom) email to an applicant and logs it. Never
// throws: a failed email must not fail the action that triggered it.
export async function sendToApplicant(
  ev: CrEvent,
  r: Registration,
  message: MessageKey | MessageTemplate,
  origin: string,
  settings?: SiteSettings
): Promise<{ ok: boolean; error: string }> {
  const tpl = typeof message === 'string' ? templateFor(ev, message) : message
  const { subject, html } = renderMessage(ev, r, tpl, origin)
  const s = settings || (await loadSite()).site.settings
  const result = await resendSend(r.email, subject, html, s.contactEmail || undefined)
  if (!result.ok) console.error('[cr events email]', result.error)
  await getCrAdmin()
    .from('cr_event_messages')
    .insert({
      event_id: ev.id,
      registration_id: r.id,
      template: typeof message === 'string' ? message : 'custom',
      to_email: r.email,
      subject,
      ok: result.ok,
      error: result.error.slice(0, 500),
    })
    .then(({ error }) => error && console.error('[cr events email log]', error.message))
  return result
}

// Sends to many applicants, a few at a time.
export async function sendToMany(ev: CrEvent, regs: Registration[], message: MessageKey | MessageTemplate, origin: string) {
  const { site } = await loadSite()
  let sent = 0
  const failed: string[] = []
  const queue = [...regs]
  async function worker() {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const res = await sendToApplicant(ev, r, message, origin, site.settings)
      if (res.ok) sent++
      else failed.push(`${r.email}: ${res.error}`)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return { sent, failed }
}

export async function notifyAdminNewRegistration(ev: CrEvent, r: Registration, origin: string) {
  const { site } = await loadSite()
  const to = site.settings.notifyEmail
  if (!to) return
  const rows: [string, string][] = [
    ['Event', ev.name],
    ['Type', r.kind === 'artist' ? 'Performer' : 'Event team'],
    ['Email', r.email],
    ...(r.phone ? [['Phone', r.phone] as [string, string]] : []),
    ...(r.instagram ? [['Instagram', r.instagram] as [string, string]] : []),
    ...(r.genre ? [['Genre', r.genre] as [string, string]] : []),
    ...(r.roles.length ? [['Roles', r.roles.join(', ')] as [string, string]] : []),
    ['Status', r.status],
  ]
  const table = `<table style="width:100%;border-collapse:collapse;margin-top:12px;">${rows
    .map(([k, v]) => `<tr><td style="padding:7px 0;border-top:1px solid #E5D6B8;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#8A7B66;width:110px;">${k}</td><td style="padding:7px 0;border-top:1px solid #E5D6B8;font-size:14px;color:#141210;">${esc(v)}</td></tr>`)
    .join('')}</table>`
  const what = r.kind === 'artist' ? 'performer application' : 'event team sign up'
  const res = await resendSend(
    to,
    `New ${what}: ${r.name} (${ev.name})`,
    wrap(`New ${what}`, `${esc(r.name)} signed up for ${esc(ev.name)}.${table}`, { text: 'Review in admin', url: `${origin}/crookedrumor/admin?tab=events&event=${ev.id}` }),
    r.email
  )
  if (!res.ok) console.error('[cr events admin alert]', res.error)
}

// ── Status changes ───────────────────────────────────────────────────────

const STATUS_EMAIL: Partial<Record<RegStatus, MessageKey>> = { approved: 'approved', declined: 'declined', waitlisted: 'waitlisted' }

export async function setRegistrationStatus(
  ev: CrEvent,
  r: Registration,
  status: RegStatus,
  opts: { email: boolean; origin: string }
): Promise<Registration> {
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (status === 'approved') patch.payment_status = paymentOnApprove(r)
  const { data, error } = await getCrAdmin().from('cr_event_registrations').update(patch).eq('id', r.id).select(REG_COLUMNS).single()
  if (error || !data) throw new Error(error?.message || 'Update failed')
  const updated = data as unknown as Registration
  const key = STATUS_EMAIL[status]
  if (opts.email && key && status !== r.status) await sendToApplicant(ev, updated, key, opts.origin)
  return updated
}

// ── Stripe ───────────────────────────────────────────────────────────────

const REUSE_MS = 50 * 60 * 1000

export async function createRegistrationCheckout(ev: CrEvent, r: Registration & { checkout_session_id?: string | null; checkout_created_at?: string | null }, origin: string): Promise<string> {
  if (r.status === 'declined' || r.status === 'withdrawn') throw new Error('This registration is closed.')
  const amount = amountDue(r)
  if (amount < 50) throw new Error('Nothing is due on this registration.')
  const stripe = getStripe()

  // A second click (or a second tab) reuses the open checkout instead of
  // creating another one, so nobody can be charged twice by accident.
  if (r.checkout_session_id && r.checkout_created_at && Date.now() - new Date(r.checkout_created_at).getTime() < REUSE_MS) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(r.checkout_session_id)
      if (existing.status === 'open' && existing.url && existing.amount_total === amount) return existing.url
      if (existing.status === 'complete') {
        await handleEventPayment(existing as any, origin)
        throw new Error('This registration is already paid.')
      }
    } catch (err: any) {
      if (/already paid/.test(err?.message || '')) throw err
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: r.email,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amount,
          product_data: { name: `Crooked Rumor: ${ev.name}`, description: `Registration fee · ${r.name}` },
        },
      },
    ],
    payment_intent_data: { description: `Crooked Rumor event registration: ${ev.name} (${r.name})` },
    metadata: { source: 'crookedrumor_event', registrationId: r.id, eventId: ev.id },
    success_url: `${statusUrl(origin, r.token)}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${statusUrl(origin, r.token)}?canceled=1`,
  })
  if (!session.url) throw new Error('Could not start checkout')
  await getCrAdmin()
    .from('cr_event_registrations')
    .update({ checkout_session_id: session.id, checkout_created_at: new Date().toISOString() })
    .eq('id', r.id)
  return session.url
}

async function settle(registrationId: string) {
  const supabase = getCrAdmin()
  const [{ data: reg }, { data: payments }] = await Promise.all([
    supabase.from('cr_event_registrations').select(REG_COLUMNS).eq('id', registrationId).single(),
    supabase.from('cr_event_payments').select('amount_cents').eq('registration_id', registrationId),
  ])
  if (!reg) return null
  const r = reg as unknown as Registration
  const paid = (payments || []).reduce((s, p: any) => s + (p.amount_cents || 0), 0)
  const payment_status: PaymentStatus = paid >= r.fee_cents && r.fee_cents > 0 ? 'paid' : r.payment_status
  const { data } = await supabase
    .from('cr_event_registrations')
    .update({ amount_paid_cents: paid, payment_status, updated_at: new Date().toISOString() })
    .eq('id', registrationId)
    .select(REG_COLUMNS)
    .single()
  return (data || reg) as unknown as Registration
}

// Idempotent: the unique stripe_session_id means the webhook and the return
// page can both call this for the same checkout and it only counts once.
// Sends the payment confirmation, and auto approves when the event says so.
export async function handleEventPayment(
  session: { id: string; payment_status?: string | null; amount_total?: number | null; payment_intent?: unknown; metadata?: Record<string, string> | null },
  origin: string
): Promise<Registration | null> {
  if (session.payment_status !== 'paid') return null
  const regId = session.metadata?.registrationId
  if (!regId) return null
  const supabase = getCrAdmin()
  const { data: inserted, error } = await supabase
    .from('cr_event_payments')
    .upsert(
      { registration_id: regId, stripe_session_id: session.id, stripe_payment_intent: String(session.payment_intent || ''), amount_cents: session.amount_total || 0 },
      { onConflict: 'stripe_session_id', ignoreDuplicates: true }
    )
    .select('id')
  if (error) throw new Error(error.message)
  if (!inserted || inserted.length === 0) {
    const { data } = await supabase.from('cr_event_registrations').select(REG_COLUMNS).eq('id', regId).maybeSingle()
    return (data as unknown as Registration) || null
  }

  let r = await settle(regId)
  if (!r) return null
  const ev = await getEventById(r.event_id)
  if (!ev) return r
  const { site } = await loadSite()
  await sendToApplicant(ev, r, 'payment_confirmed', origin, site.settings)
  if (r.status === 'pending' && r.payment_status === 'paid') {
    const next = await autoStatus(ev, r.kind)
    if (next !== 'pending') r = await setRegistrationStatus(ev, r, next, { email: true, origin })
  }
  return r
}

export async function recordManualPayment(registrationId: string, amountCents: number, note: string): Promise<Registration | null> {
  const { error } = await getCrAdmin()
    .from('cr_event_payments')
    .insert({ registration_id: registrationId, amount_cents: amountCents, method: 'manual', note: note.slice(0, 300) })
  if (error) throw new Error(error.message)
  return settle(registrationId)
}

// ── Reminders ────────────────────────────────────────────────────────────

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Emails every approved applicant of events happening within each event's
// reminder window. Each person gets one reminder per event, ever.
export async function sendDueReminders(origin: string, onlyEventId?: string) {
  const supabase = getCrAdmin()
  let q = supabase.from('cr_events').select('*').eq('archived', false).in('status', ['upcoming', 'registration_open', 'registration_closed']).not('event_date', 'is', null)
  if (onlyEventId) q = q.eq('id', onlyEventId)
  const { data: rows, error } = await q
  if (error) throw new Error(error.message)
  const report: { event: string; sent: number; failed: number }[] = []
  for (const ev of (rows || []).map(rowToEvent)) {
    const days = ev.data.reminderDaysBefore
    const today = todayIn(ev.data.timezone)
    if (!ev.event_date || ev.event_date < today) continue
    if (!onlyEventId && (days <= 0 || ev.event_date > addDays(today, days))) continue
    const { data: regs } = await supabase.from('cr_event_registrations').select(REG_COLUMNS).eq('event_id', ev.id).eq('status', 'approved')
    if (!regs?.length) continue
    const { data: sentRows } = await supabase.from('cr_event_messages').select('registration_id').eq('event_id', ev.id).eq('template', 'reminder').eq('ok', true)
    const already = new Set((sentRows || []).map((x: any) => x.registration_id))
    const todo = (regs as unknown as Registration[]).filter(r => !already.has(r.id))
    if (!todo.length) continue
    const res = await sendToMany(ev, todo, 'reminder', origin)
    report.push({ event: ev.name, sent: res.sent, failed: res.failed.length })
  }
  return report
}
