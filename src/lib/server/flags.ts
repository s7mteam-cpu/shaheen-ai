import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminAccess, requireUser } from "@/lib/server/auth";

/** (338) site switches kept in the database (app_flags), read only by the server */
export async function flagOn(key: string) {
  try { const { data } = await createAdminClient().from("app_flags").select("enabled").eq("key", key).maybeSingle(); return !!data?.enabled; }
  catch { return false; }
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
