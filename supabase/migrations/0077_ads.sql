-- 329: «📣 اعمله إعلان» (تجريبي، للإدارة بس لحد ما توافق ميتا). The customer's own ad account, his money goes to Meta directly.
create table if not exists public.ad_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_enc text not null,
  token_exp timestamptz,
  ad_account_id text,
  account_name text,
  currency text,
  page_id text,
  page_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ig_post_id uuid,
  media_id text,
  goal text,
  daily_budget numeric,
  currency text,
  days int,
  targeting jsonb,
  campaign_id text,
  adset_id text,
  creative_id text,
  ad_id text,
  status text not null default 'paused' check (status in ('paused','active','failed','ended')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ads_user on public.ads(user_id, created_at desc);
alter table public.ad_links enable row level security;
alter table public.ads enable row level security;
drop policy if exists ads_own on public.ads;
create policy ads_own on public.ads for select using (auth.uid() = user_id);
-- ad_links holds the token: no policy, only the server (service role) reads it
