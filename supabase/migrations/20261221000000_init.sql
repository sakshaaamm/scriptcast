-- ScriptCast database: one row per Clerk user, their projects, chat, voices and recordings.
--
-- Clerk is a Supabase third-party auth provider, so auth.jwt()->>'sub' is the signed-in
-- Clerk user id. The app talks to these tables directly with the user's Clerk token, and
-- row-level security limits every query to that user's rows.
--
-- The Edge Functions use the service role instead, because Clerk tokens last 60 seconds and
-- an agent turn can take longer. They verify the token first and filter every query by user id.

create table public.profiles (
  clerk_id text primary key,
  email text not null,
  name text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  title text not null default 'Untitled',
  brief text not null default '' check (char_length(brief) <= 2000),
  format text not null default 'SHORT'
    check (format in ('SHORT', 'EXPLAINER', 'NARRATION', 'STORY', 'AD', 'PODCAST_INTRO')),
  target_seconds integer not null default 30 check (target_seconds between 10 and 180),
  speakers smallint not null default 1 check (speakers in (1, 2)),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'APPROVED')),
  script text not null default '',
  -- Dialogue only: [{ "speaker": "Host" | "Guest", "text": "..." }]
  turns jsonb,
  word_count integer not null default 0,
  -- +1 every time the agent saves a draft, shown as v1, v2...
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The Studio chat. Only the Edge Function writes it, so a reply can't be forged.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- What the agent did during this reply: research, drafts saved, length warnings
  steps jsonb,
  created_at timestamptz not null default now()
);

-- Cloned voices. The sample in Storage is the voice: it's sent with every request.
create table public.voices (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#6D28D9',
  sample_path text,
  preview_path text,
  created_at timestamptz not null default now()
);

-- Each recording keeps its own copy of the script, so later edits don't change old audio.
-- Only the Edge Function creates and finishes these rows.
create table public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  voice text not null,
  guest_voice text,
  script text not null,
  turns jsonb,
  speed numeric not null default 1,
  status text not null default 'RUNNING' check (status in ('RUNNING', 'DONE', 'FAILED')),
  model text,
  audio_path text,
  seconds integer,
  error text,
  created_at timestamptz not null default now()
);

-- One row per OpenRouter request, for the daily limits. Not tied to profiles, so
-- deleting data can't reset a quota. Only the service role can write it.
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id text not null,
  kind text not null check (kind in ('CHAT', 'SPEECH')),
  model text,
  created_at timestamptz not null default now()
);

create index projects_user_updated_idx on public.projects (user_id, updated_at desc);
create index messages_project_created_idx on public.messages (project_id, created_at);
create index voices_user_created_idx on public.voices (user_id, created_at);
create index generations_user_created_idx on public.generations (user_id, created_at desc);
create index generations_project_idx on public.generations (project_id);
create index usage_user_kind_created_idx on public.usage_events (user_id, kind, created_at desc);
create index usage_created_idx on public.usage_events (created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_touch_updated_at
before update on public.projects
for each row execute function public.touch_updated_at();

-- Reserve OpenRouter requests atomically. The advisory lock serializes concurrent callers,
-- so two requests can't both pass the check when one slot is left.
create or replace function public.consume_usage(
  p_user_id text,
  p_kind text,
  p_amount integer,
  p_user_limit integer,
  p_global_limit integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  day_start timestamptz := date_trunc('day', now(), 'UTC');
  global_used integer;
  user_used integer;
begin
  if p_amount < 1 then
    return 'ok';
  end if;

  perform pg_advisory_xact_lock(hashtext('scriptcast.usage'));

  select count(*) into global_used
  from public.usage_events
  where created_at >= day_start;

  if global_used + p_amount > p_global_limit then
    return 'global_limit';
  end if;

  select count(*) into user_used
  from public.usage_events
  where user_id = p_user_id and kind = p_kind and created_at >= day_start;

  if user_used + p_amount > p_user_limit then
    return 'user_limit';
  end if;

  insert into public.usage_events (user_id, kind)
  select p_user_id, p_kind from generate_series(1, p_amount);

  return 'ok';
end;
$$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.messages enable row level security;
alter table public.voices enable row level security;
alter table public.generations enable row level security;
alter table public.usage_events enable row level security;

create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using (clerk_id = (select auth.jwt()->>'sub'));
create policy "Users can create own profile"
  on public.profiles for insert to authenticated
  with check (clerk_id = (select auth.jwt()->>'sub'));
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (clerk_id = (select auth.jwt()->>'sub'))
  with check (clerk_id = (select auth.jwt()->>'sub'));

create policy "Users can manage own projects"
  on public.projects for all to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));

create policy "Users can read own messages"
  on public.messages for select to authenticated
  using (user_id = (select auth.jwt()->>'sub'));

create policy "Users can manage own voices"
  on public.voices for all to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));

create policy "Users can read own generations"
  on public.generations for select to authenticated
  using (user_id = (select auth.jwt()->>'sub'));
create policy "Users can delete own generations"
  on public.generations for delete to authenticated
  using (user_id = (select auth.jwt()->>'sub'));

create policy "Users can read own usage"
  on public.usage_events for select to authenticated
  using (user_id = (select auth.jwt()->>'sub'));

-- Table privileges. RLS above decides which rows; these decide which operations.
revoke all on public.profiles, public.projects, public.messages, public.voices,
  public.generations, public.usage_events from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select on public.messages to authenticated;
grant select, insert, update, delete on public.voices to authenticated;
grant select, delete on public.generations to authenticated;
grant select on public.usage_events to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.consume_usage(text, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_usage(text, text, integer, integer, integer) to service_role;

-- Private audio: recordings and voice samples live in a folder named after the Clerk id.
insert into storage.buckets (id, name, public, file_size_limit)
values ('audio', 'audio', false, 15728640)
on conflict (id) do nothing;

-- Library voice previews are the same for everyone, so they're generated once and cached
-- in a public bucket. Only the service role writes here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('previews', 'previews', true, 2097152, array['audio/mpeg'])
on conflict (id) do nothing;

create policy "Users can read own audio"
  on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));
create policy "Users can upload own audio"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));
create policy "Users can replace own audio"
  on storage.objects for update to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'))
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));
create policy "Users can delete own audio"
  on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.jwt()->>'sub'));