-- v327: «قريباً» لحساب معيّن: الأدمن يفعّلها من إدارة العميل، والعميل ما يشوف غير شاشة «قريباً» (بدل إيقاف الموقع كله)
alter table public.profiles add column if not exists soon_lock boolean not null default false;
