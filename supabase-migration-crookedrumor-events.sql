-- ============================================================
-- Crooked Rumor: events, registrations (artists + event team), payments
-- Run once in the Supabase SQL editor (Project > SQL Editor > New query).
-- Safe to re-run: every statement is guarded. Does not touch any existing
-- cr_* table.
--
-- Access model (same as the other cr_* tables): RLS on with no policies for
-- anon/authenticated, so applicant details can never be read from the
-- browser. Everything goes through /api/crookedrumors/** with the
-- service-role key; admin endpoints require the CR admin session.
-- Uploaded MP3s live in the PRIVATE storage bucket crooked-rumors-private
-- (created by the app on first upload) and are only played through short
-- lived signed links from the admin dashboard.
-- ============================================================

create extension if not exists "pgcrypto";

create table if not exists public.cr_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  status text not null default 'draft'
    check (status in ('draft','upcoming','registration_open','registration_closed','completed','cancelled')),
  visibility text not null default 'public' check (visibility in ('public','private')),
  archived boolean not null default false,
  event_date date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_cr_events_date on public.cr_events(event_date);

create table if not exists public.cr_event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.cr_events(id) on delete cascade,
  kind text not null check (kind in ('artist','team')),
  status text not null default 'pending'
    check (status in ('pending','approved','waitlisted','declined','withdrawn')),
  -- Secret for the applicant's status / payment page.
  token text not null unique,
  name text not null,
  contact_name text not null default '',
  email text not null,
  phone text not null default '',
  contact_method text not null default '',
  instagram text not null default '',
  genre text not null default '',
  music_links jsonb not null default '[]'::jsonb,
  tracks jsonb not null default '[]'::jsonb,
  availability text not null default '',
  roles text[] not null default '{}',
  experience text not null default '',
  notes text not null default '',
  answers jsonb not null default '{}'::jsonb,
  agreements jsonb not null default '[]'::jsonb,
  admin_notes text not null default '',
  fee_cents integer not null default 0,
  amount_paid_cents integer not null default 0,
  payment_status text not null default 'not_required'
    check (payment_status in ('not_required','due','requested','paid','waived','refunded')),
  checkout_session_id text,
  checkout_created_at timestamptz,
  slot_order integer,
  slot_time text not null default '',
  attendance text not null default 'unknown' check (attendance in ('unknown','checked_in','no_show')),
  ip_hash text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One application per person per event per form. Emails are stored
-- lowercased by the API.
create unique index if not exists uq_cr_event_reg_email on public.cr_event_registrations(event_id, kind, email);
create index if not exists idx_cr_event_reg_event on public.cr_event_registrations(event_id, kind, status);
create index if not exists idx_cr_event_reg_ip on public.cr_event_registrations(ip_hash, created_at desc);

-- One row per Stripe Checkout session; the unique session id means the
-- webhook and the return page can both record it and it counts once.
create table if not exists public.cr_event_payments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.cr_event_registrations(id) on delete cascade,
  stripe_session_id text unique,
  stripe_payment_intent text not null default '',
  amount_cents integer not null,
  method text not null default 'stripe' check (method in ('stripe','manual')),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_cr_event_payments_reg on public.cr_event_payments(registration_id);

-- Every email sent to an applicant. Also how automatic reminders know they
-- already went out.
create table if not exists public.cr_event_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.cr_events(id) on delete cascade,
  registration_id uuid references public.cr_event_registrations(id) on delete set null,
  template text not null default 'custom',
  to_email text not null,
  subject text not null,
  ok boolean not null default true,
  error text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_cr_event_messages_event on public.cr_event_messages(event_id, created_at desc);
create index if not exists idx_cr_event_messages_reg on public.cr_event_messages(registration_id, template);

alter table public.cr_events enable row level security;
alter table public.cr_event_registrations enable row level security;
alter table public.cr_event_payments enable row level security;
alter table public.cr_event_messages enable row level security;

-- Server only access. Newer Supabase projects do not grant table privileges
-- to API roles automatically, so grant the service role explicitly and make
-- sure the browser roles have nothing.
grant select, insert, update, delete on public.cr_events, public.cr_event_registrations, public.cr_event_payments, public.cr_event_messages to service_role;
revoke all on public.cr_events, public.cr_event_registrations, public.cr_event_payments, public.cr_event_messages from anon, authenticated;
