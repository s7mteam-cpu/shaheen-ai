import { createAdminClient } from "@/lib/supabase/admin";
import { planAtISO, type PlanItem, type PlanPrefs } from "@/lib/plan";

/**
 * (322) «جدولة النشر»: one send to Instagram that waits for its time. needsOk = at that time he is told and approves it
 * himself; else it goes by itself. The work may still be in the making: at its time the worker waits for it (up to 6 hours).
 * Returns the ids, or an error in Arabic.
 */
export async function scheduleIg(userId: string, jobId: string, o: { caption: string; ttCaption?: string; kind: "feed" | "story" | "both"; ai?: boolean; at: string; needsOk: boolean; fb?: boolean; ig?: boolean; tt?: Record<string, unknown> | null }): Promise<{ ids?: string[]; error?: string }> {
  const t = new Date(o.at).getTime();
  if (!Number.isFinite(t) || t < Date.now() + 60_000) return { error: "اختار وقت بالمستقبل." };
  if (t > Date.now() + 62 * 86400_000) return { error: "الجدولة لحد شهرين قدّام بس." };
  const admin = createAdminClient();
  const { data: same } = await admin.from("ig_posts").select("id").eq("user_id", userId).eq("job_id", jobId).in("status", ["scheduled", "waiting"]);
  if (same?.length) return { ids: same.map((x) => x.id as string) };
  // (338) «فيسبوك كمان»: one more send to his Facebook page, same caption and time (not for a story)
  const rowsIn = [...(o.ig === false ? [] : o.kind === "both" ? ["feed", "story"] : [o.kind]), ...(o.fb && (o.kind !== "story" || o.ig === false) ? ["fb"] : []), ...(o.tt ? ["tt"] : [])].map((k) => ({ user_id: userId, job_id: jobId, caption: k === "story" ? "" : k === "tt" ? (o.ttCaption ?? o.caption) : o.caption, ai: !!o.ai, kind: k, status: "scheduled", scheduled_at: new Date(t).toISOString(), needs_ok: o.needsOk, ...(k === "tt" ? { opts: o.tt } : {}) }));
  const { data, error } = await admin.from("ig_posts").insert(rowsIn).select("id");
  if (error || !data?.length) return { error: "تعذّرت الجدولة. (ملف SQL الخاص بالتحديث 322)" };
  return { ids: data.map((x) => x.id as string) };
}

/**
 * (322) a plan post just made: with «النشر على إنستغرام» set in the plan settings («بموافقتي» or «تلقائي») and his account linked,
 * it is scheduled for its own day and time. A day already behind us, or no account, = nothing (he publishes it himself as before).
 */
export async function schedulePlanItem(userId: string, jobId: string, x: Pick<PlanItem, "date" | "time" | "format"> & { caption?: string }, prefs: PlanPrefs | null | undefined) {
  const mode = prefs?.igMode;
  if (mode !== "ask" && mode !== "auto") return;
  try {
    const admin = createAdminClient();
    const { data: acc } = await admin.from("ig_accounts").select("user_id").eq("user_id", userId).maybeSingle();
    if (!acc) return;
    const at = planAtISO(x.date, x.time, prefs?.tz);
    if (!at || new Date(at).getTime() < Date.now() + 5 * 60_000) return;
    await scheduleIg(userId, jobId, { caption: String(x.caption ?? "").slice(0, 2200), kind: "feed", at, needsOk: mode === "ask" });
  } catch (e) { console.error("plan ig schedule", e); }
}
