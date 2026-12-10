// Crooked Rumor events: shared types, defaults, and validation.
// Imported by the public forms (client), the API routes (server), and the
// admin Events tab, so the rules are identical everywhere. The server is the
// one that actually enforces them.

import { normalizeUrl } from './team.ts'

// ── Event ────────────────────────────────────────────────────────────────

export const EVENT_STATUSES = ['draft', 'upcoming', 'registration_open', 'registration_closed', 'completed', 'cancelled'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]
export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: 'Draft',
  upcoming: 'Upcoming',
  registration_open: 'Registration Open',
  registration_closed: 'Registration Closed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const EVENT_TYPES = ['Artist showcase', 'Live performance', 'Networking event', 'Tournament', 'Workshop', 'Party', 'Other'] as const

export type PaymentTiming = 'on_register' | 'after_approval'

export type FieldType = 'short' | 'long' | 'email' | 'phone' | 'url' | 'select' | 'choice' | 'multi' | 'checkbox' | 'links' | 'tracks'
export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short: 'Short answer',
  long: 'Paragraph',
  email: 'Email',
  phone: 'Phone',
  url: 'Link',
  select: 'Dropdown',
  choice: 'Pick one',
  multi: 'Pick any',
  checkbox: 'Yes / no checkbox',
  links: 'Music links',
  tracks: 'MP3 upload',
}
// Types an admin can pick for a custom question.
export const CUSTOM_FIELD_TYPES: FieldType[] = ['short', 'long', 'url', 'select', 'choice', 'multi', 'checkbox']

// A question on a form. Built in questions (builtin != null) map to their own
// columns on the registration and can be hidden but not deleted; custom ones
// land in registration.answers[id].
export interface FormField {
  id: string
  builtin: string | null
  label: string
  help: string
  placeholder: string
  type: FieldType
  options: string[]
  required: boolean
  enabled: boolean
}

export interface Agreement {
  id: string
  text: string
  required: boolean
  enabled: boolean
}

export const MESSAGE_KEYS = [
  'submitted',
  'approved',
  'declined',
  'waitlisted',
  'payment_request',
  'payment_confirmed',
  'reminder',
  'updated',
  'cancelled',
] as const
export type MessageKey = (typeof MESSAGE_KEYS)[number]
export interface MessageTemplate {
  subject: string
  body: string
}

export interface EventData {
  eventType: string
  description: string
  flyerUrl: string
  startTime: string // HH:MM, 24h
  endTime: string
  checkInTime: string
  timezone: string
  venueName: string
  venueAddress: string
  // Artist registration fee. Team / volunteer sign ups are always free.
  feeCents: number
  paymentTiming: PaymentTiming
  deadline: string // yyyy-mm-dd, last day to apply (inclusive). '' = until registration is closed
  capacity: number | null // performers; null = no limit
  teamCapacity: number | null
  perks: string[]
  requirements: string[]
  terms: string
  allowArtists: boolean
  allowTeam: boolean
  autoApproveArtists: boolean
  autoApproveTeam: boolean
  artistForm: FormField[]
  artistAgreements: Agreement[]
  teamForm: FormField[]
  teamAgreements: Agreement[]
  teamRoles: string[]
  ticketUrl: string
  ticketLabel: string
  ticketPriceText: string
  reminderDaysBefore: number // 0 = no automatic reminder
  messages: Partial<Record<MessageKey, MessageTemplate>>
}

export interface CrEvent {
  id: string
  slug: string
  name: string
  status: EventStatus
  visibility: 'public' | 'private'
  archived: boolean
  event_date: string | null // yyyy-mm-dd
  data: EventData
  created_at: string
  updated_at: string
}

// ── Registrations ────────────────────────────────────────────────────────

export type RegKind = 'artist' | 'team'
export const REG_STATUSES = ['pending', 'approved', 'waitlisted', 'declined', 'withdrawn'] as const
export type RegStatus = (typeof REG_STATUSES)[number]
export const REG_STATUS_LABELS: Record<RegStatus, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  waitlisted: 'Waitlisted',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
}

export const PAYMENT_STATUSES = ['not_required', 'due', 'requested', 'paid', 'waived', 'refunded'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_required: 'No fee',
  due: 'Due at registration',
  requested: 'Payment requested',
  paid: 'Paid',
  waived: 'Waived',
  refunded: 'Refunded',
}

export const ATTENDANCE = ['unknown', 'checked_in', 'no_show'] as const
export type Attendance = (typeof ATTENDANCE)[number]

export interface Track {
  path: string
  name: string
  size: number
}

export interface Registration {
  id: string
  event_id: string
  kind: RegKind
  status: RegStatus
  token: string
  name: string // stage name (artist) or full name (team)
  contact_name: string
  email: string
  phone: string
  contact_method: string
  instagram: string
  genre: string
  music_links: string[]
  tracks: Track[]
  availability: string
  roles: string[]
  experience: string
  notes: string
  answers: Record<string, string | string[] | boolean>
  agreements: { id: string; text: string; agreed: boolean }[]
  admin_notes: string
  fee_cents: number
  amount_paid_cents: number
  payment_status: PaymentStatus
  slot_order: number | null
  slot_time: string
  attendance: Attendance
  created_at: string
  updated_at: string
}

// ── Defaults ─────────────────────────────────────────────────────────────

export const CONTACT_METHODS = ['Text', 'Call', 'Email', 'Instagram DM']

export const DEFAULT_TEAM_ROLES = [
  'Event setup and breakdown',
  'Photography and videography',
  'Social media and content creation',
  'Artist coordination',
  'Event hosting',
  'Promotion and marketing',
  'Merchandise sales',
  'Guest check in',
  'General event assistance',
]

const f = (builtin: string, label: string, type: FieldType, required: boolean, extra: Partial<FormField> = {}): FormField => ({
  id: builtin,
  builtin,
  label,
  help: '',
  placeholder: '',
  type,
  options: [],
  required,
  enabled: true,
  ...extra,
})

export function defaultArtistForm(): FormField[] {
  return [
    f('stage_name', 'Artist or stage name', 'short', true),
    f('contact_name', 'Contact name', 'short', true, { help: 'Who we talk to about the show' }),
    f('email', 'Email', 'email', true),
    f('phone', 'Phone number', 'phone', true),
    f('contact_method', 'Best way to reach you', 'choice', false, { options: CONTACT_METHODS }),
    f('instagram', 'Instagram handle', 'short', true, { placeholder: '@yourname' }),
    f('genre', 'Music genre', 'short', true, { placeholder: 'Hip hop, R&B, Afrobeats...' }),
    f('music_links', 'Links to your music', 'links', false, { help: 'Spotify, Apple Music, YouTube, SoundCloud, anything we can listen to' }),
    f('tracks', 'Upload MP3s', 'tracks', false, { help: 'Up to 3 songs, 20 MB each' }),
    f('notes', 'Anything else we should know?', 'long', false, { help: 'Special requests, set details, questions' }),
  ]
}

export function defaultTeamForm(): FormField[] {
  return [
    f('full_name', 'Full name', 'short', true),
    f('email', 'Email', 'email', true),
    f('phone', 'Phone number', 'phone', true),
    f('instagram', 'Instagram handle', 'short', false, { placeholder: '@yourname' }),
    f('contact_method', 'Best way to reach you', 'choice', false, { options: CONTACT_METHODS }),
    f('availability', 'Availability', 'short', true, { help: 'When can you help? Setup, during the show, breakdown, all night...' }),
    f('roles', 'What would you like to help with?', 'multi', true),
    f('experience', 'Relevant experience', 'long', false),
  ]
}

const ag = (id: string, text: string): Agreement => ({ id, text, required: true, enabled: true })

export function defaultArtistAgreements(): Agreement[] {
  return [
    ag('supporters', 'I agree to bring at least 5 to 7 supporters to the event.'),
    ag('promote', 'I agree to actively promote the event on my social media.'),
    ag('collab', 'I agree to take part in a collaborative Instagram post with Crooked Rumor.'),
    ag('checkin', 'I agree to arrive at the check in time I am given.'),
    ag('media', "I agree to the event's photography and videography terms."),
    ag('terms', "I agree to the event's terms and conditions."),
  ]
}

export function defaultTeamAgreements(): Agreement[] {
  return [ag('calltime', 'I agree to arrive at the call time I am given.'), ag('terms', "I agree to the event's terms and conditions.")]
}

export const DEFAULT_MESSAGES: Record<MessageKey, MessageTemplate> = {
  submitted: {
    subject: 'We got your application for {event}',
    body:
      'Hey {first_name},\n\nThanks for applying to {event} on {date}. Our team will review it and get back to you.\n\nSubmitting an application does not guarantee a spot. We will email you as soon as a decision is made.\n\n{payment_line}',
  },
  approved: {
    subject: "You're in: {event}",
    body:
      'Hey {first_name},\n\nGood news. You are approved for {event}.\n\nDate: {date}\nTime: {time}\nCheck in: {check_in}\nVenue: {venue}, {address}\n\n{payment_line}\n\nWe will be in touch with more details before the event.',
  },
  declined: {
    subject: 'About your application for {event}',
    body:
      'Hey {first_name},\n\nThank you for applying to {event}. We are not able to offer you a spot this time, but we would love to see you apply for future Crooked Rumor events.',
  },
  waitlisted: {
    subject: "You're on the waitlist for {event}",
    body:
      'Hey {first_name},\n\nThanks for applying to {event}. Every spot is filled right now, so we have put you on the waitlist. If a spot opens up we will reach out right away.',
  },
  payment_request: {
    subject: 'Complete your registration for {event}',
    body: 'Hey {first_name},\n\nTo lock in your spot for {event} on {date}, please pay the {amount} registration fee using the button below.',
  },
  payment_confirmed: {
    subject: 'Payment received for {event}',
    body: 'Hey {first_name},\n\nWe received your payment of {amount} for {event}. Thank you!',
  },
  reminder: {
    subject: 'Reminder: {event} is coming up',
    body:
      'Hey {first_name},\n\nJust a reminder that {event} is on {date}.\n\nCheck in: {check_in}\nVenue: {venue}, {address}\n\nSee you there!',
  },
  updated: {
    subject: 'Update: {event}',
    body:
      'Hey {first_name},\n\nSome details for {event} have changed. Here is the latest:\n\nDate: {date}\nTime: {time}\nCheck in: {check_in}\nVenue: {venue}, {address}',
  },
  cancelled: {
    subject: '{event} has been cancelled',
    body:
      'Hey {first_name},\n\nWe are sorry to let you know that {event} on {date} has been cancelled. If you paid a registration fee, we will reach out about your refund.',
  },
}

export const MESSAGE_LABELS: Record<MessageKey, string> = {
  submitted: 'Application received',
  approved: 'Approved',
  declined: 'Declined',
  waitlisted: 'Waitlisted',
  payment_request: 'Payment request',
  payment_confirmed: 'Payment confirmation',
  reminder: 'Event reminder',
  updated: 'Event details changed',
  cancelled: 'Event cancelled',
}

export const PLACEHOLDERS = ['{name}', '{first_name}', '{event}', '{date}', '{time}', '{check_in}', '{venue}', '{address}', '{amount}', '{payment_line}', '{status_link}']

export function defaultEventData(): EventData {
  return {
    eventType: 'Artist showcase',
    description: '',
    flyerUrl: '',
    startTime: '19:00',
    endTime: '23:00',
    checkInTime: '18:00',
    timezone: 'America/New_York',
    venueName: '',
    venueAddress: '',
    feeCents: 0,
    paymentTiming: 'after_approval',
    deadline: '',
    capacity: 12,
    teamCapacity: null,
    perks: [],
    requirements: [],
    terms: '',
    allowArtists: true,
    allowTeam: true,
    autoApproveArtists: false,
    autoApproveTeam: false,
    artistForm: defaultArtistForm(),
    artistAgreements: defaultArtistAgreements(),
    teamForm: defaultTeamForm(),
    teamAgreements: defaultTeamAgreements(),
    teamRoles: [...DEFAULT_TEAM_ROLES],
    ticketUrl: '',
    ticketLabel: 'Get tickets',
    ticketPriceText: '',
    reminderDaysBefore: 2,
    messages: {},
  }
}

// Older or partial stored docs never crash newer code. Built in fields that
// a later version adds get appended (enabled) to the stored form.
export function normalizeEventData(raw: any): EventData {
  const d = defaultEventData()
  const r = raw && typeof raw === 'object' ? raw : {}
  const out: EventData = { ...d, ...r }
  const mergeForm = (stored: any, defaults: FormField[]) => {
    if (!Array.isArray(stored)) return defaults
    const fields = stored.filter((x: any) => x && typeof x.id === 'string').map((x: any) => ({ ...f(x.id, '', 'short', false), builtin: null, ...x, options: Array.isArray(x.options) ? x.options : [] }))
    for (const def of defaults) if (!fields.some((x: FormField) => x.builtin === def.builtin)) fields.push(def)
    return fields as FormField[]
  }
  out.artistForm = mergeForm(r.artistForm, defaultArtistForm())
  out.teamForm = mergeForm(r.teamForm, defaultTeamForm())
  out.artistAgreements = Array.isArray(r.artistAgreements) ? r.artistAgreements : defaultArtistAgreements()
  out.teamAgreements = Array.isArray(r.teamAgreements) ? r.teamAgreements : defaultTeamAgreements()
  out.teamRoles = Array.isArray(r.teamRoles) ? r.teamRoles.filter((x: any) => typeof x === 'string' && x.trim()) : [...DEFAULT_TEAM_ROLES]
  out.perks = Array.isArray(r.perks) ? r.perks : []
  out.requirements = Array.isArray(r.requirements) ? r.requirements : []
  out.messages = r.messages && typeof r.messages === 'object' ? r.messages : {}
  out.feeCents = Math.max(0, Math.round(Number(r.feeCents) || 0))
  out.paymentTiming = r.paymentTiming === 'on_register' ? 'on_register' : 'after_approval'
  const limit = (v: any) => (v === null || v === '' ? null : Math.max(0, Math.round(Number(v) || 0)) || null)
  out.capacity = r.capacity === undefined ? d.capacity : limit(r.capacity)
  out.teamCapacity = r.teamCapacity === undefined ? null : limit(r.teamCapacity)
  out.reminderDaysBefore = Math.max(0, Math.min(30, Math.round(Number(r.reminderDaysBefore ?? d.reminderDaysBefore) || 0)))
  return out
}

// Built in fields that must stay on (and required) so we can identify and
// reach the applicant.
export const LOCKED_FIELDS = new Set(['email', 'stage_name', 'full_name'])

// ── Formatting ───────────────────────────────────────────────────────────

export function formatEventDate(date: string | null, opts: { short?: boolean } = {}): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Date to be announced'
  const d = new Date(`${date}T12:00:00Z`)
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: opts.short ? 'short' : 'long',
    month: opts.short ? 'short' : 'long',
    day: 'numeric',
    ...(opts.short ? {} : { year: 'numeric' }),
  })
}

export function formatTime(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '')
  if (!m) return ''
  const h = Number(m[1])
  const min = m[2]
  return `${((h + 11) % 12) + 1}${min === '00' ? '' : ':' + min} ${h < 12 ? 'AM' : 'PM'}`
}

export function timeRange(d: Pick<EventData, 'startTime' | 'endTime'>): string {
  const a = formatTime(d.startTime)
  const b = formatTime(d.endTime)
  return a && b ? `${a} to ${b}` : a || ''
}

export function fmtMoney(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`
}

// yyyy-mm-dd "today" in the event's time zone.
export function todayIn(tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'event'
  )
}

// ── Registration window ──────────────────────────────────────────────────

export type RegWindow = { open: true } | { open: false; reason: string }

export function registrationWindow(ev: Pick<CrEvent, 'status' | 'archived' | 'event_date' | 'data'>, kind: RegKind): RegWindow {
  if (ev.archived) return { open: false, reason: 'This event is no longer available.' }
  if (kind === 'artist' && !ev.data.allowArtists) return { open: false, reason: 'This event is not taking performer applications.' }
  if (kind === 'team' && !ev.data.allowTeam) return { open: false, reason: 'This event is not taking event team sign ups.' }
  switch (ev.status) {
    case 'registration_open':
      break
    case 'cancelled':
      return { open: false, reason: 'This event has been cancelled.' }
    case 'completed':
      return { open: false, reason: 'This event has already happened.' }
    case 'upcoming':
      return { open: false, reason: 'Registration is not open yet. Check back soon.' }
    default:
      return { open: false, reason: 'Registration is closed.' }
  }
  const today = todayIn(ev.data.timezone)
  if (ev.data.deadline && today > ev.data.deadline) return { open: false, reason: 'The registration deadline has passed.' }
  if (ev.event_date && today > ev.event_date) return { open: false, reason: 'This event has already happened.' }
  return { open: true }
}

// ── Submission validation ────────────────────────────────────────────────

export const REG_LIMITS = { short: 200, long: 3000, links: 6, tracks: 3, trackBytes: 20 * 1024 * 1024 }
export const TRACK_EXT = /\.(mp3|m4a|wav|aac)$/i

export interface RegistrationInput {
  values: Record<string, unknown> // field id → value
  agreements: Record<string, boolean>
}

export interface CleanRegistration {
  name: string
  contact_name: string
  email: string
  phone: string
  contact_method: string
  instagram: string
  genre: string
  music_links: string[]
  tracks: Track[]
  availability: string
  roles: string[]
  experience: string
  notes: string
  answers: Record<string, string | string[] | boolean>
  agreements: { id: string; text: string; agreed: boolean }[]
}

export type RegErrors = Record<string, string>

const cleanLine = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const cleanBlock = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

export function formFor(ev: Pick<CrEvent, 'data'>, kind: RegKind): { fields: FormField[]; agreements: Agreement[] } {
  const fields = (kind === 'artist' ? ev.data.artistForm : ev.data.teamForm).filter(x => x.enabled || LOCKED_FIELDS.has(x.builtin || ''))
  const agreements = (kind === 'artist' ? ev.data.artistAgreements : ev.data.teamAgreements).filter(a => a.enabled && a.text.trim())
  return { fields, agreements }
}

export function fieldOptions(ev: Pick<CrEvent, 'data'>, field: FormField): string[] {
  if (field.builtin === 'roles') return ev.data.teamRoles
  return field.options.filter(o => o.trim())
}

// trackPrefix: tracks must have been uploaded into this event's folder.
export function validateRegistration(
  ev: Pick<CrEvent, 'data'>,
  kind: RegKind,
  raw: RegistrationInput,
  trackPrefix?: string
): { value: CleanRegistration; errors: RegErrors } {
  const { fields, agreements } = formFor(ev, kind)
  const values = (raw && typeof raw.values === 'object' && raw.values) || {}
  const agreed = (raw && typeof raw.agreements === 'object' && raw.agreements) || {}
  const errors: RegErrors = {}
  const value: CleanRegistration = {
    name: '',
    contact_name: '',
    email: '',
    phone: '',
    contact_method: '',
    instagram: '',
    genre: '',
    music_links: [],
    tracks: [],
    availability: '',
    roles: [],
    experience: '',
    notes: '',
    answers: {},
    agreements: [],
  }

  for (const field of fields) {
    const v = (values as any)[field.id]
    const required = field.required || LOCKED_FIELDS.has(field.builtin || '')
    const opts = fieldOptions(ev, field)
    let clean: string | string[] | boolean
    switch (field.type) {
      case 'long':
        clean = cleanBlock(v, REG_LIMITS.long)
        break
      case 'email':
        clean = cleanLine(v, 200).toLowerCase()
        if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) errors[field.id] = 'Please enter a valid email address'
        break
      case 'phone':
        clean = cleanLine(v, 40)
        if (clean && clean.replace(/\D/g, '').length < 7) errors[field.id] = 'Please enter a valid phone number'
        break
      case 'url': {
        clean = cleanLine(v, 500)
        if (clean) {
          const u = normalizeUrl(clean)
          if (u === null) errors[field.id] = 'That link does not look right'
          else clean = u
        }
        break
      }
      case 'select':
      case 'choice':
        clean = cleanLine(v, REG_LIMITS.short)
        if (clean && opts.length && !opts.includes(clean)) clean = ''
        break
      case 'multi':
        clean = Array.from(new Set((Array.isArray(v) ? v : []).map(String).filter(x => opts.includes(x))))
        break
      case 'checkbox':
        clean = v === true
        break
      case 'links': {
        const list = (Array.isArray(v) ? v : []).map(x => cleanLine(x, 500)).filter(Boolean).slice(0, REG_LIMITS.links)
        const out: string[] = []
        for (const l of list) {
          const u = normalizeUrl(l)
          if (u === null) errors[field.id] = `"${l.slice(0, 40)}" does not look like a link`
          else if (u) out.push(u)
        }
        clean = out
        break
      }
      case 'tracks': {
        const list = (Array.isArray(v) ? v : []).slice(0, REG_LIMITS.tracks)
        const out: Track[] = []
        for (const t of list) {
          const path = String(t?.path || '')
          if (!trackPrefix || !path.startsWith(trackPrefix) || !/^[\w-]+\.(mp3|m4a|wav|aac)$/i.test(path.slice(trackPrefix.length))) continue
          out.push({ path, name: cleanLine(t?.name, 160) || 'Track', size: Math.max(0, Number(t?.size) || 0) })
        }
        value.tracks = out
        if (required && !out.length) errors[field.id] = 'Please upload at least one song'
        continue
      }
      default:
        clean = cleanLine(v, REG_LIMITS.short)
    }

    const empty = clean === '' || clean === false || (Array.isArray(clean) && clean.length === 0)
    if (required && empty && !errors[field.id]) errors[field.id] = field.type === 'checkbox' ? 'Please check this box' : 'This one is required'

    switch (field.builtin) {
      case 'stage_name':
      case 'full_name':
        value.name = clean as string
        break
      case 'contact_name':
      case 'email':
      case 'phone':
      case 'contact_method':
      case 'instagram':
      case 'genre':
      case 'availability':
      case 'experience':
      case 'notes':
        ;(value as any)[field.builtin] = clean
        break
      case 'music_links':
        value.music_links = clean as string[]
        break
      case 'roles':
        value.roles = clean as string[]
        break
      default:
        value.answers[field.id] = clean
    }
  }

  // Team sign ups use the full name as the contact name.
  if (kind === 'team' && !value.contact_name) value.contact_name = value.name

  for (const a of agreements) {
    const yes = (agreed as any)[a.id] === true
    if (a.required && !yes) errors[`agree:${a.id}`] = 'Please check this box to continue'
    value.agreements.push({ id: a.id, text: a.text, agreed: yes })
  }
  return { value, errors }
}

// "@name", "name", or a full profile URL → a link the admin can open.
export function instagramUrl(handle: string): string | null {
  const h = (handle || '').trim()
  if (!h) return null
  if (/^https?:\/\//i.test(h)) return normalizeUrl(h)
  if (/\s/.test(h)) return null
  return `https://instagram.com/${h.replace(/^@/, '')}`
}
