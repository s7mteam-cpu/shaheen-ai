import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminAccess, requireUser } from "@/lib/server/auth";

/** (338) site switches kept in the database (app_flags), read only by the server */
export async function flagOn(key: string, dflt = false) {
  try { const { data } = await createAdminClient().from("app_flags").select("enabled").eq("key", key).maybeSingle(); return data ? !!data.enabled : dflt; }
  catch { return dflt; }
}

/** (339) «ربط وسائل التواصل»: each platform shown or hidden for customers (full admins always see them, to test). soon = not built yet. */
export const PLATFORMS = [
  { key: "social_instagram", name: "إنستغرام", icon: "📸", what: "النشر والجدولة والكابشن على إنستغرام", dflt: true, soon: false },
  { key: "meta_open", name: "فيسبوك", icon: "📘", what: "النشر على صفحة فيسبوك والإعلانات الممولة", dflt: false, soon: false },
  { key: "social_tiktok", name: "تيك توك", icon: "🎵", what: "الربط والنشر والجدولة على تيك توك (قبل موافقة تيك توك: الحساب لازم يكون خاص، و5 حسابات باليوم)", dflt: false, soon: false },
  { key: "social_snapchat", name: "سناب شات", icon: "👻", what: "قريباً", dflt: true, soon: true },
  { key: "social_youtube", name: "يوتيوب", icon: "▶️", what: "قريباً", dflt: true, soon: true },
  { key: "social_x", name: "إكس (تويتر)", icon: "✖️", what: "قريباً", dflt: true, soon: true },
  { key: "social_threads", name: "ثريدز", icon: "🧵", what: "قريباً", dflt: true, soon: true },
  { key: "social_linkedin", name: "لينكدإن", icon: "💼", what: "قريباً", dflt: true, soon: true },
  { key: "social_pinterest", name: "بنترست", icon: "📌", what: "قريباً", dflt: true, soon: true },
  { key: "social_whatsapp", name: "واتساب للأعمال", icon: "💬", what: "قريباً", dflt: true, soon: true },
] as const;

/** (343) the «قريباً» platforms this person sees (a hidden one disappears for customers; full admins see all) */
export async function soonShown() {
  const full = !!(await adminAccess())?.full;
  const out: string[] = [];
  for (const p of PLATFORMS) if (p.soon && (full || (await flagOn(p.key, p.dflt)))) out.push(p.key.replace(/^social_/, ""));
  return out;
}

/** Instagram for this person: full admins always; customers unless it is hidden */
export async function igShown() {
  const a = await adminAccess();
  return !!a?.full || (await flagOn("social_instagram", true));
}
export async function setFlag(key: string, on: boolean) {
  const { error } = await createAdminClient().from("app_flags").upsert({ key, enabled: on, updated_at: new Date().toISOString() });
  if (error) throw new Error("تعذّر الحفظ. (ملف SQL الخاص بالتحديث 338)");
}

/**
 * (338) Facebook (page publishing + ads): full admins always (the trial); every customer once «meta_open» is on, after Meta
 * approves the app. Returns the user, whether he is a full admin, or null.
 */
export async function metaUser() {
  const a = await adminAccess();
  if (a?.full) return { user: a.user, full: true };
  if (!(await flagOn("meta_open"))) return null;
  const u = await requireUser();
  return u ? { user: u, full: false } : null;
}

/** (345) TikTok for this person: full admins always (the trial); customers once it is shown from the admin page */
export async function ttShown() {
  const a = await adminAccess();
  return !!a?.full || (await flagOn("social_tiktok", false));
}
