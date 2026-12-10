-- 322: «جدولة النشر على إنستغرام». A send can wait for its time (scheduled_at); with needs_ok the customer is told at that time
-- and approves it himself («waiting»), else it goes by itself. «cancelled» = he cancelled it before its time.
alter table public.ig_posts add column if not exists scheduled_at timestamptz;
alter table public.ig_posts add column if not exists needs_ok boolean not null default false;
alter table public.ig_posts drop constraint if exists ig_posts_status_check;
alter table public.ig_posts add constraint ig_posts_status_check check (status in ('queued','running','done','failed','scheduled','waiting','cancelled'));
create index if not exists ig_posts_due on public.ig_posts(status, scheduled_at);
