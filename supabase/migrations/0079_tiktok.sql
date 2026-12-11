-- 345: «تيك توك». The customer links his TikTok once (TikTok's own login page; we never see his password).
-- Both keys (the 2-24 hour access key and the months-long renewal key) are kept encrypted, read only by the server.
create table if not exists public.tt_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  open_id text not null,
  name text,
  avatar text,
  token_enc text not null,
  token_exp timestamptz,
  refresh_enc text not null,
  refresh_exp timestamptz,
  scope text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.tt_accounts enable row level security;
-- (no policies: only the server reads or writes this table)

-- a send to TikTok is one more ig_posts row (kind 'tt'), with its TikTok choices (who sees it, comments, branded content…)
alter table public.ig_posts add column if not exists opts jsonb;
