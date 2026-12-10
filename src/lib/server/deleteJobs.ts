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
  await removeFiles(userId, mine);
  return { deleted: ok, busy };
}

/**
 * (323) Every file of the deleted works, not only the finished ones: the work's own folder («<user>/<job>/…»: voice, music,
 * previews, pictures), the studio files next to it («<user>/gem-<job>.*», «<user>/fx-<job>.*»: base video, voice, music,
 * cut clips, layers, page), his own recorded voice («<user>/gem/own-<job>.mp3») and a joined upload («<user>/<job>-joined.mp4»).
 * Every path is inside his own folder and carries the work's id. A work whose id still appears in another of his works
 * (an edit made from it) keeps its files, so the other work never loses them.
 */
async function removeFiles(userId: string, gone: { id: unknown; output: unknown }[]) {
  const admin = createAdminClient();
  const ids = gone.map((r) => String(r.id));
  const { data: rest } = await admin.from("jobs").select("input,output").eq("user_id", userId).order("created_at", { ascending: false }).limit(1500);
  const restText = JSON.stringify(rest ?? []);
  const free = ids.filter((id) => !restText.includes(id));
  const mineOnly = (p: string) => p.startsWith(`${userId}/`) && !p.includes("..");
  const results = new Set<string>(), uploads = new Set<string>();
  // the finished files named in the work itself (as before)
  for (const r of gone) if (free.includes(String(r.id))) for (const f of ((r.output as { files?: { path?: string }[] } | null)?.files ?? [])) { const p = String(f.path ?? ""); if (mineOnly(p)) results.add(p); }
  const list = async (bucket: string, folder: string, search?: string) => {
    const { data } = await admin.storage.from(bucket).list(folder, { limit: 1000, ...(search ? { search } : {}) }).catch(() => ({ data: null }));
    return (data ?? []).filter((o) => o.name);
  };
  for (const id of free) {
    // its own folder (one level of sub-folders too)
    for (const o of await list("results", `${userId}/${id}`)) {
      if (o.id) results.add(`${userId}/${id}/${o.name}`);
      else for (const o2 of await list("results", `${userId}/${id}/${o.name}`)) if (o2.id) results.add(`${userId}/${id}/${o.name}/${o2.name}`);
    }
    // the studio files beside it
    for (const pre of [`gem-${id}`, `fx-${id}`]) for (const o of await list("results", userId, pre)) if (o.id && o.name.startsWith(pre)) results.add(`${userId}/${o.name}`);
    results.add(`${userId}/gem/own-${id}.mp3`);
    uploads.add(`${userId}/${id}-joined.mp4`);
  }
  const rm = async (bucket: string, paths: string[]) => {
    const ok = paths.filter(mineOnly);
    for (let i = 0; i < ok.length; i += 500) await admin.storage.from(bucket).remove(ok.slice(i, i + 500)).catch(() => null);
  };
  await rm("results", [...results]);
  await rm("uploads", [...uploads]);
}
