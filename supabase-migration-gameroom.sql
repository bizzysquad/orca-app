-- DJ Maskoff Presents: GameRoom, plus the shared DJ review table.
-- Safe to re-run. Creates new tables only; nothing existing is altered.
--
-- Every table has row level security on and NO policies, and the browser
-- roles (anon, authenticated) get no grants, so the public key can never read
-- or write these tables. Only the server (service role) touches them, through
-- /api/reviews/* and /api/gameroom/*.
--
-- Guests have no accounts and no player table. Temporary game data (rooms,
-- scores, reports) carries expires_at and is deleted by the app.

-- ─── shared reviews (DJ website + GameRoom) ─────────────────────────────────
create table if not exists public.dj_reviews (
  id uuid primary key default gen_random_uuid(),
  name text,                                   -- optional display name
  rating smallint not null check (rating between 1 and 5),
  review text not null,
  event_name text,                             -- optional
  rating_music smallint check (rating_music between 1 and 5),
  rating_entertainment smallint check (rating_entertainment between 1 and 5),
  rating_games smallint check (rating_games between 1 and 5),
  public_ok boolean not null default true,     -- guest allows public display
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'spam')),
  source text not null default 'website' check (source in ('website', 'gameroom', 'legacy')),
  legacy_id text unique,                       -- id from the old profiles.local_data list
  ip_hash text,                                -- spam control only, cleared after 30 days
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists dj_reviews_status_idx on public.dj_reviews (status, created_at desc);
create index if not exists dj_reviews_ip_idx on public.dj_reviews (ip_hash, created_at);

-- Copy the reviews the DJ site stored in profiles.local_data
-- ('orca-dj-testimonials'). They were already showing on the site, so the
-- approved ones stay approved. Old rows are left in place.
insert into public.dj_reviews (name, rating, review, event_name, status, source, legacy_id, created_at)
select
  nullif(trim(t->>'name'), ''),
  least(5, greatest(1, coalesce(nullif(t->>'rating', '')::numeric::int, 5))),
  t->>'review',
  nullif(trim(t->>'event_type'), ''),
  case when t->>'status' = 'approved' then 'approved' else 'pending' end,
  'legacy',
  t->>'id',
  coalesce(nullif(t->>'created_at', '')::timestamptz, now())
from public.profiles p,
     jsonb_array_elements(case when jsonb_typeof(p.local_data->'orca-dj-testimonials') = 'array'
                               then p.local_data->'orca-dj-testimonials' else '[]'::jsonb end) t
where coalesce(t->>'review', '') <> '' and coalesce(t->>'id', '') <> ''
on conflict (legacy_id) do nothing;

-- ─── GameRoom events ────────────────────────────────────────────────────────
create table if not exists public.gr_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,                   -- QR code target /gameroom/e/<slug>
  name text not null,
  venue text,
  location text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'live', 'ended')),
  settings jsonb not null default '{}'::jsonb, -- games on/off, mature, timers, retention
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── multiplayer rooms (temporary) ─────────────────────────────────────────
create table if not exists public.gr_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  game_id text not null,
  visibility text not null default 'private' check (visibility in ('private', 'open')),
  event_id uuid references public.gr_events(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  version integer not null default 1,
  seats jsonb not null default '[]'::jsonb,    -- nickname + token hash per seat
  state jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists gr_rooms_expires_idx on public.gr_rooms (expires_at);
create index if not exists gr_rooms_open_idx on public.gr_rooms (visibility, status, event_id);

-- ─── event leaderboard entries (server checked, temporary) ────────────────
create table if not exists public.gr_scores (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.gr_events(id) on delete cascade,
  game_id text not null,
  nickname text not null,
  guest_hash text not null,                    -- hashed guest cookie, this event only
  score integer not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists gr_scores_board_idx on public.gr_scores (event_id, game_id, score desc);
create index if not exists gr_scores_expires_idx on public.gr_scores (expires_at);

-- ─── custom questions (trivia, Cap or Facts, Table Talk, ...) ─────────────
create table if not exists public.gr_questions (
  id uuid primary key default gen_random_uuid(),
  game_id text not null,
  event_id uuid references public.gr_events(id) on delete cascade, -- null = every event
  category text not null,
  prompt text not null,
  choices jsonb,                               -- array of strings, when the game has choices
  answer text,                                 -- correct choice / 'true' / 'false'
  mature boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists gr_questions_game_idx on public.gr_questions (game_id, active);

-- ─── Help Us Level Up (private) ────────────────────────────────────────────
create table if not exists public.gr_suggestions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('game', 'feature', 'bug', 'venue', 'category', 'general')),
  nickname text,
  message text not null,
  event_id uuid references public.gr_events(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'review', 'planned', 'building', 'done', 'archived')),
  ip_hash text,                                -- spam control only, cleared after 30 days
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gr_suggestions_status_idx on public.gr_suggestions (status, created_at desc);
create index if not exists gr_suggestions_ip_idx on public.gr_suggestions (ip_hash, created_at);

-- ─── reports about rooms or nicknames (temporary) ─────────────────────────
create table if not exists public.gr_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.gr_events(id) on delete cascade,
  room_code text,
  nickname text,
  reason text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- ─── aggregate counts only (no per person rows) ───────────────────────────
create table if not exists public.gr_stats (
  day date not null,
  event_key text not null default '',          -- '' = casual play outside events
  game_id text not null,
  plays integer not null default 0,
  finishes integer not null default 0,
  primary key (day, event_key, game_id)
);

create or replace function public.gr_bump_stat(p_event_key text, p_game_id text, p_field text)
returns void language plpgsql as $$
begin
  if p_field not in ('plays', 'finishes') then raise exception 'bad field'; end if;
  insert into public.gr_stats (day, event_key, game_id, plays, finishes)
  values ((now() at time zone 'America/New_York')::date, coalesce(p_event_key, ''), p_game_id,
          case when p_field = 'plays' then 1 else 0 end, case when p_field = 'finishes' then 1 else 0 end)
  on conflict (day, event_key, game_id) do update
    set plays = public.gr_stats.plays + excluded.plays,
        finishes = public.gr_stats.finishes + excluded.finishes;
end $$;

-- ─── lock down: RLS on, no policies, server role only ────────────────────
alter table public.dj_reviews enable row level security;
alter table public.gr_events enable row level security;
alter table public.gr_rooms enable row level security;
alter table public.gr_scores enable row level security;
alter table public.gr_questions enable row level security;
alter table public.gr_suggestions enable row level security;
alter table public.gr_reports enable row level security;
alter table public.gr_stats enable row level security;

revoke all on public.dj_reviews, public.gr_events, public.gr_rooms, public.gr_scores,
  public.gr_questions, public.gr_suggestions, public.gr_reports, public.gr_stats from anon, authenticated;
grant select, insert, update, delete on public.dj_reviews, public.gr_events, public.gr_rooms, public.gr_scores,
  public.gr_questions, public.gr_suggestions, public.gr_reports, public.gr_stats to service_role;

revoke all on function public.gr_bump_stat(text, text, text) from public, anon, authenticated;
grant execute on function public.gr_bump_stat(text, text, text) to service_role;
