-- GameRoom song requests and tips (2026-12-15).
-- Run once in the Supabase SQL editor. Safe to run again.
--
-- Free requests go on the list with no promise they get played.
-- Paid requests ($3 request, $5 Next Up, $10 Play It Now) are always played
-- and are not refundable. Tips are paid, with an optional name and message.
-- Paid rows start as 'unpaid' and turn 'queued' once Stripe confirms the
-- payment; unpaid rows older than a day are deleted by the daily cleanup.
--
-- Like the other gr_* tables: RLS on, no policies, and only the service role
-- has grants, so the public key can never read or write this table.

create table if not exists public.gr_song_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('free', 'request', 'next', 'now', 'tip')),
  amount_cents integer not null default 0 check (amount_cents >= 0),
  song text,                                   -- null for tips
  artist text,
  name text,                                   -- guest nickname, optional
  note text,                                   -- shoutout or tip message, optional
  status text not null default 'queued' check (status in ('unpaid', 'queued', 'played', 'skipped')),
  stripe_session_id text unique,
  paid_at timestamptz,
  done_at timestamptz,                         -- when it was marked played, skipped or seen
  ip_hash text,                                -- spam control only, cleared after 30 days
  created_at timestamptz not null default now()
);
create index if not exists gr_song_requests_status_idx on public.gr_song_requests (status, created_at);
create index if not exists gr_song_requests_ip_idx on public.gr_song_requests (ip_hash, created_at);

alter table public.gr_song_requests enable row level security;
revoke all on public.gr_song_requests from anon, authenticated;
grant select, insert, update, delete on public.gr_song_requests to service_role;
