-- Pantry Pop backend. Every table is prefixed itemSort_ and protected by row-level
-- security, so the publishable key shipped in the app can only do what the
-- policies below allow. Players sign in anonymously (or with an email code), so
-- they are always the "authenticated" role with their own auth.uid().

-- Cloud saves: one row per player, readable and writable only by that player.
create table if not exists public."itemSort_saves" (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  level      integer not null default 1,
  saved_at   timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public."itemSort_saves" enable row level security;
drop policy if exists "itemSort_saves select own" on public."itemSort_saves";
create policy "itemSort_saves select own" on public."itemSort_saves"
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "itemSort_saves insert own" on public."itemSort_saves";
create policy "itemSort_saves insert own" on public."itemSort_saves"
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "itemSort_saves update own" on public."itemSort_saves";
create policy "itemSort_saves update own" on public."itemSort_saves"
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Remote config: tune prices, rewards and ad limits without an app update.
-- "game_config" holds JSON overrides with the shape of CONFIG in src/meta/config.ts.
create table if not exists public."itemSort_config" (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public."itemSort_config" enable row level security;
drop policy if exists "itemSort_config read" on public."itemSort_config";
create policy "itemSort_config read" on public."itemSort_config"
  for select to anon, authenticated using (true);
insert into public."itemSort_config" (key, value) values ('game_config', '{}'::jsonb)
  on conflict (key) do nothing;

-- Analytics events: players can add their own, nobody can read them through the API.
create table if not exists public."itemSort_events" (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 64),
  params      jsonb not null default '{}'::jsonb,
  platform    text check (char_length(platform) <= 16),
  app_version text check (char_length(app_version) <= 32),
  created_at  timestamptz not null default now()
);
create index if not exists "itemSort_events_name_time" on public."itemSort_events" (name, created_at);
alter table public."itemSort_events" enable row level security;
drop policy if exists "itemSort_events insert own" on public."itemSort_events";
create policy "itemSort_events insert own" on public."itemSort_events"
  for insert to authenticated with check (user_id = auth.uid());

-- Error reports from the game, same rules as events.
create table if not exists public."itemSort_errors" (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  message     text not null check (char_length(message) <= 2000),
  stack       text check (char_length(stack) <= 8000),
  platform    text check (char_length(platform) <= 16),
  app_version text check (char_length(app_version) <= 32),
  created_at  timestamptz not null default now()
);
create index if not exists "itemSort_errors_time" on public."itemSort_errors" (created_at);
alter table public."itemSort_errors" enable row level security;
drop policy if exists "itemSort_errors insert own" on public."itemSort_errors";
create policy "itemSort_errors insert own" on public."itemSort_errors"
  for insert to authenticated with check (user_id = auth.uid());
