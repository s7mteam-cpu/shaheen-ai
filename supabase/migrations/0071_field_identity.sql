-- v325: «هوية المجال»: كل عميل ياخذ هوية واحدة من هويات مجاله (الأقل استخداماً). يُحفظ رقمها هنا.
alter table public.brand_kits add column if not exists field_identity text;
