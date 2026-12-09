-- 290: «انشر على إنستغرام». The customer links his professional Instagram account once (Instagram's own login page; we never see his password).
-- The access token is kept encrypted (AES-256-GCM, key from the server's settings) and is read only by the server (service role): no client access at all.
create table if not exists public.ig_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ig_user_id text not null,
  username text,
  token_enc text not null,
  token_exp timestamptz,
  refreshed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.ig_accounts enable row level security;
-- (no policies: only the server reads or writes this table)

-- one row per «انشر»: what was sent, and how it went
create table if not exists public.ig_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null,
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  kind text,
  caption text,
  ai boolean not null default false,
  error text,
  media_id text,
  permalink text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ig_posts_user on public.ig_posts(user_id, created_at desc);
alter table public.ig_posts enable row level security;
drop policy if exists "own ig posts" on public.ig_posts;
create policy "own ig posts" on public.ig_posts for select using (auth.uid() = user_id);
