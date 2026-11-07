-- Bloomly Kids: parent accounts, child profiles and progress summaries.
--
-- Data minimization: a child is a nickname and an age band. There are no
-- chat transcripts, drawings, photos, family phone numbers or addresses in
-- the database, and disclosures (a child saying they are hurt) are never
-- stored here.
--
-- TODO(legal-review): confirm retention periods, the consent record, and the
-- deletion flow against the current COPPA Rule before launch.

create extension if not exists pgcrypto;

-- One row per child, owned by the parent's auth user.
create table public.children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  nickname text not null default '' check (char_length(nickname) <= 20),
  age_band text not null check (age_band in ('4-7', '8-12')),
  created_at timestamptz not null default now()
);
create index children_parent_idx on public.children (parent_id);

-- Record of each parental consent (and withdrawal).
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  notice_version text not null,
  method text not null check (method in ('email_account', 'card_check', 'signed_form', 'id_check', 'video_call')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index consents_parent_idx on public.consents (parent_id);

-- Parent controls the Edge Function enforces server-side.
create table public.child_settings (
  child_id uuid primary key references public.children (id) on delete cascade,
  daily_minutes integer not null default 30 check (daily_minutes between 0 and 600),
  allowed_topics text[] not null default '{}',
  blocked_topics text[] not null default '{}',
  notify_on_redirect boolean not null default true,
  helpline_region text not null default 'US' check (helpline_region in ('US', 'CA', 'UK', 'AU', 'OTHER')),
  updated_at timestamptz not null default now()
);

-- Progress summaries only: room, skill, metric and a number.
create table public.progress_events (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  room text not null check (room in ('ask', 'homework', 'math', 'story', 'create', 'life')),
  skill text check (char_length(skill) <= 40),
  metric text not null check (char_length(metric) <= 40),
  value integer not null default 1,
  created_at timestamptz not null default now()
);
create index progress_child_time_idx on public.progress_events (child_id, created_at desc);

-- Redirected topics the parent can review. Snippets are redacted on the device.
create table public.flagged_moments (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  room text not null check (room in ('ask', 'homework', 'math', 'story', 'create', 'life')),
  category text not null check (category in ('violence', 'adult', 'personal_info', 'blocked_topic')),
  snippet text not null default '' check (char_length(snippet) <= 120),
  created_at timestamptz not null default now()
);
create index flags_child_time_idx on public.flagged_moments (child_id, created_at desc);

-- Row-level security: a parent sees and changes only their own rows.
alter table public.children enable row level security;
alter table public.consents enable row level security;
alter table public.child_settings enable row level security;
alter table public.progress_events enable row level security;
alter table public.flagged_moments enable row level security;

create policy "parents manage their children" on public.children
  for all to authenticated
  using (parent_id = (select auth.uid()))
  with check (parent_id = (select auth.uid()));

create policy "parents read their consents" on public.consents
  for select to authenticated using (parent_id = (select auth.uid()));
create policy "parents record their consent" on public.consents
  for insert to authenticated with check (parent_id = (select auth.uid()));
create policy "parents revoke their consent" on public.consents
  for update to authenticated
  using (parent_id = (select auth.uid()))
  with check (parent_id = (select auth.uid()));

create or replace function public.owns_child(c uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.children where id = c and parent_id = (select auth.uid()));
$$;

create policy "parents manage their child settings" on public.child_settings
  for all to authenticated
  using (public.owns_child(child_id))
  with check (public.owns_child(child_id));

create policy "parents read progress" on public.progress_events
  for select to authenticated using (public.owns_child(child_id));
create policy "devices add progress" on public.progress_events
  for insert to authenticated with check (public.owns_child(child_id));
create policy "parents delete progress" on public.progress_events
  for delete to authenticated using (public.owns_child(child_id));

create policy "parents read flags" on public.flagged_moments
  for select to authenticated using (public.owns_child(child_id));
create policy "devices add flags" on public.flagged_moments
  for insert to authenticated with check (public.owns_child(child_id));
create policy "parents delete flags" on public.flagged_moments
  for delete to authenticated using (public.owns_child(child_id));

-- Data minimization: drop progress and flags older than a year.
-- Schedule with pg_cron once a project exists, e.g.
--   select cron.schedule('purge-old', '0 3 * * *', 'select public.purge_old_records()');
create or replace function public.purge_old_records()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.progress_events where created_at < now() - interval '365 days';
  delete from public.flagged_moments where created_at < now() - interval '365 days';
$$;
revoke execute on function public.purge_old_records() from public, anon, authenticated;
