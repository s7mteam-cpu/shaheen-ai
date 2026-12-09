import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/server/auth";

/**
 * «صدّر بمقاس وجودة» (278): any finished video of the customer's, again at another size and quality, free.
 * POST asks for one (it waits in the job's own output; the worker makes it in a few seconds to a few minutes),
 * GET lists his exports of that video with their download links, and the source video for the live preview.
 */
const ASPECTS = ["9:16", "1:1", "4:5", "16:9"];
const RES = [720, 1080, 2160];
const MAX_KEEP = 12; // exports kept per video (older ones drop off the list)
const PER_DAY = 30; // exports per customer in 24 hours (they are free, but each takes server time)
type Ex = { id: string; aspect: string; res: number; fit: "fill" | "fit"; status: string; at: string; path?: string; bytes?: number; w?: number; h?: number; light?: boolean; up?: boolean };
type Out = { files?: { path: string; type?: string }[]; exports?: Ex[]; exportq?: string; expired?: boolean };
const uuid = (x: unknown) => (typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x) ? x : "");

async function load(userId: string, jobId: string) {
  const admin = createAdminClient();
  const { data: job } = await admin.from("jobs").select("id,status,output,updated_at").eq("id", jobId).eq("user_id", userId).maybeSingle();
  if (!job || job.status !== "done") return null;
  const out = (job.output ?? {}) as Out;
  const src = (out.files ?? []).find((f) => typeof f.path === "string" && f.path.startsWith(`${userId}/`) && !f.path.includes("..") && /\.mp4$/i.test(f.path));
  if (!src || out.expired) return null;
  return { admin, job, out, src };
}

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const jobId = uuid(new URL(req.url).searchParams.get("jobId"));
  const l = jobId ? await load(user.id, jobId) : null;
  if (!l) return NextResponse.json({ error: "ما لقينا الفيديو." }, { status: 404 });
  const own = (p?: string) => !!p && p.startsWith(`${user.id}/`) && !p.includes("..");
  const done = (l.out.exports ?? []).filter((e) => e.status === "done" && own(e.path));
  const [view, down] = await Promise.all([
    l.admin.storage.from("results").createSignedUrl(l.src.path, 60 * 60 * 3),
    done.length ? l.admin.storage.from("results").createSignedUrls(done.map((e) => e.path!), 60 * 60 * 3, { download: true }) : Promise.resolve({ data: [] }),
  ]);
  const link = new Map(done.map((e, i) => [e.id, down.data?.[i]?.signedUrl ?? ""]));
  return NextResponse.json({
    srcUrl: view.data?.signedUrl ?? "",
    exports: (l.out.exports ?? []).map(({ path: _p, ...e }) => ({ ...e, url: link.get(e.id) ?? "" })), // eslint-disable-line @typescript-eslint/no-unused-vars
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const jobId = uuid(b.jobId);
  const aspect = ASPECTS.includes(String(b.aspect)) ? String(b.aspect) : "";
  const res = RES.includes(Number(b.res)) ? Number(b.res) : 0;
  const fit = b.fit === "fit" ? "fit" : "fill";
  if (!jobId || !aspect || !res) return NextResponse.json({ error: "اختار المقاس والجودة." }, { status: 400 });
  const l = await load(user.id, jobId);
  if (!l) return NextResponse.json({ error: "ما لقينا الفيديو، أو لسا ما خلص." }, { status: 404 });
  const list = l.out.exports ?? [];
  if (list.filter((e) => e.status === "queued" || e.status === "running").length >= 3) return NextResponse.json({ error: "عندك 3 تصديرات قيد التجهيز لهذا الفيديو. انتظر لين يخلصون." }, { status: 429 });
  // the day's exports across all his videos (each export carries its own time)
  const since = Date.now() - 24 * 3600_000;
  const { data: mine } = await l.admin.from("jobs").select("output").eq("user_id", user.id).not("output->exports", "is", null).gte("updated_at", new Date(since).toISOString()).limit(200);
  const today = (mine ?? []).flatMap((j) => ((j.output as Out | null)?.exports ?? [])).filter((e) => Date.parse(e.at) > since).length;
  if (today >= PER_DAY) return NextResponse.json({ error: "وصلت حد التصدير لهذا اليوم. جرّب بكرة." }, { status: 429 });
  const same = list.find((e) => e.aspect === aspect && e.res === res && e.fit === fit && e.status !== "failed");
  if (same) return NextResponse.json({ ok: true, id: same.id, again: true });
  const e: Ex = { id: crypto.randomUUID().slice(0, 8), aspect, res, fit, status: "queued", at: new Date().toISOString() };
  const exports = [...list, e].slice(-MAX_KEEP);
  const { error } = await l.admin.from("jobs").update({ output: { ...l.out, exports, exportq: l.out.exportq === "running" ? "running" : "true" } }).eq("id", jobId);
  if (error) return NextResponse.json({ error: "تعذّر إرسال الطلب." }, { status: 500 });
  return NextResponse.json({ ok: true, id: e.id });
}
