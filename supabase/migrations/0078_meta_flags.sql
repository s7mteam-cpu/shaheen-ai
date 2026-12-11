-- 338: «🔓 افتح فيسبوك والإعلانات للعملاء». One row per switch; only the server reads or writes it (no policies).
create table if not exists public.app_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.app_flags enable row level security;
insert into public.app_flags (key, enabled) values ('meta_open', false) on conflict (key) do nothing;
