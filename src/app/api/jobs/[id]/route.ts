import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { saveFromUrl, signedResultUrls } from "@/lib/providers/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { omniCheck, veoCheck } from "@/lib/providers/google";
import { failJob, finishJob } from "@/lib/server/jobs";
import { deleteJobs } from "@/lib/server/deleteJobs";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 300;

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params;
  const supabase = await createClient();
  let { data: job } = await supabase.from("jobs").select("id,user_id,tool_id,title,status,error,output,credits_charged,refunded,created_at,provider_request_id,progress").eq("id", id).single();
  if (!job) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  // Google Veo has no webhook: check the operation while the user waits.
  if (job.status === "running" && (job.provider_request_id?.startsWith("google:") || job.provider_request_id?.startsWith("gomni:"))) {
    try {
      const rid = job.provider_request_id;
      const done = rid.startsWith("gomni:") ? await omniCheck(rid.slice(6)) : await veoCheck(rid.slice(7));
      if (done) {
        const saved = await saveFromUrl(job.user_id, job.id, done.url);
        await finishJob(job.id, [{ path: saved.path, type: saved.type.startsWith("video") ? saved.type : "video/mp4" }]);
      }
    } catch (e) {
      await failJob(job.id, e instanceof Error ? e.message : String(e));
    }
    job = (await createAdminClient().from("jobs").select("id,user_id,tool_id,title,status,error,output,credits_charged,refunded,created_at,provider_request_id,progress").eq("id", id).single()).data!;
  }
  const files = ((job.output as { files?: { path: string; type: string; caption?: string }[] })?.files) ?? [];
  const urls = await signedResultUrls(files.map((f) => f.path));
  return NextResponse.json({ ...job, files: files.map((f, i) => ({ ...f, url: urls[i] })) });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "سجّل دخولك أول." }, { status: 401 });
  const r = await deleteJobs(user.id, [id]); // (321) the feather history no longer blocks the delete
  if (r.deleted.length) return NextResponse.json({ ok: true });
  return NextResponse.json({ ok: false, error: r.busy ? "هذا العمل لسا قيد التجهيز، احذفه بعد ما يخلص." : "ما قدرنا نحذفه الحين. جرّب مرة ثانية." }, { status: 400 });
}
