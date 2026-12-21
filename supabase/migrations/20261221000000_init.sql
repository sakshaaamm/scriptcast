-- ScriptCast database: one row per Clerk user, their projects, chat, voices and recordings.
-- Clerk is configured as a Supabase third-party auth provider, so auth.jwt()->>'sub'
-- is the signed-in Clerk user id. Every table below is protected by row-level security.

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
  brief text not null default '',
  format text not null default 'SHORT'
    check (format in ('SHORT', 'EXPLAINER', 'NARRATION', 'STORY', 'AD', 'PODCAST_INTRO')),
  target_seconds integer not null default 30 check (target_seconds between 10 and 180),
  speakers smallint not null default 1 check (speakers in (1, 2)),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'APPROVED')),
  script text not null default '',
  turns jsonb,
  word_count integer not null default 0,
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

create table public.voices (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  name text not null,
  color text not null default '#2F6BFF',
  sample_path text,
  preview_path text,
  created_at timestamptz not null default now()
);

create table public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  voice text not null,
  guest_voice text,
  script text not null,
  turns jsonb,
  status text not null default 'RUNNING' check (status in ('RUNNING', 'DONE', 'FAILED')),
  model text,
  audio_path text,
  seconds integer,
  cost_usd numeric not null default 0,
  error text,
  created_at timestamptz not null default now()
);

-- One row per OpenRouter request. Users can read their own usage but only the
-- Edge Functions (service role) can insert it, so the daily limits can't be forged.
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id text not null references public.profiles (clerk_id) on delete cascade,
  kind text not null check (kind in ('CHAT', 'SPEECH')),
  model text,
  cost_usd numeric not null default 0,
  created_at timestamptz not null default now()
);

create index projects_user_updated_idx on public.projects (user_id, updated_at desc);
create index messages_project_created_idx on public.messages (project_id, created_at);
create index voices_user_created_idx on public.voices (user_id, created_at);
create index generations_user_created_idx on public.generations (user_id, created_at desc);
create index usage_user_created_idx on public.usage_events (user_id, created_at desc);
create index usage_created_idx on public.usage_events (created_at desc);

-- Keep projects ordered by their latest change.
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

create policy "Users can manage own messages"
  on public.messages for all to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));

create policy "Users can manage own voices"
  on public.voices for all to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));

create policy "Users can manage own generations"
  on public.generations for all to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));

create policy "Users can read own usage"
  on public.usage_events for select to authenticated
  using (user_id = (select auth.jwt()->>'sub'));

-- Private audio: recordings and voice samples live under a folder named for the Clerk id.
insert into storage.buckets (id, name, public)
values ('audio', 'audio', false)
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

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.projects, public.messages, public.voices, public.generations to authenticated;
grant select on public.usage_events to authenticated;