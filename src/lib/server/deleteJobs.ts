import { createAdminClient } from "@/lib/supabase/admin";

/**
 * (321) Deletes the customer's own finished works.
 * Why the old 🗑️ did nothing: a work that cost feathers is named in the feather history (credit_ledger.job_id has no
 * «on delete» rule), so the database refused the delete and the card came back. The history line is kept (amount, date,
 * reason) and only its link to the work is cleared — the same as the admin resets do — then the work and its files go.
 * Only his own works, never one still being made.
 */
export async function deleteJobs(userId: string, ids: string[]): Promise<{ deleted: string[]; busy: number }> {
  const want = [...new Set(ids.filter((x) => /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 100);
  if (!want.length) return { deleted: [], busy: 0 };
  const admin = createAdminClient();
  const { data: rows } = await admin.from("jobs").select("id,status,output").eq("user_id", userId).in("id", want);
  const mine = (rows ?? []).filter((r) => r.status !== "queued" && r.status !== "running");
  const busy = (rows ?? []).length - mine.length;
  if (!mine.length) return { deleted: [], busy };
  const ok = mine.map((r) => r.id as string);
  await admin.from("credit_ledger").update({ job_id: null }).in("job_id", ok);
  const { error } = await admin.from("jobs").delete().eq("user_id", userId).in("id", ok);
  if (error) { console.error("delete jobs", error.message); return { deleted: [], busy }; }
  // his files of these works (only paths under his own folder)
  const paths = mine.flatMap((r) => ((r.output as { files?: { path?: string }[] } | null)?.files ?? []).map((f) => String(f.path ?? ""))).filter((p) => p.startsWith(`${userId}/`) && !p.includes(".."));
  if (paths.length) await admin.storage.from("results").remove(paths).catch(() => null);
  return { deleted: ok, busy };
}
