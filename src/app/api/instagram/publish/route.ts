import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { guardContent } from "@/lib/server/moderation";
import { tokenFor } from "@/lib/server/instagram";
import { MAX_TAGS, tagsIn } from "@/lib/hashtags";
import { scheduleIg } from "@/lib/server/igSchedule";
import { requestTz } from "@/lib/server/userTz";
import { zonedToUtc } from "@/lib/tz";
import { igShown, metaUser } from "@/lib/server/flags";
import { fbPage } from "@/lib/server/metaAds";

export const maxDuration = 60;
const uuid = (x: unknown) => (typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x) ? x : "");

/** «📤 انشر على إنستغرام»: his own finished design or video, with his caption. It is sent in the background (a video can take a few minutes); GET tells how it went. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const jobId = uuid(b.jobId);
  if (!jobId) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  // (341) where: Instagram (unless he unticked it) and/or his Facebook page
  const toIg = b.ig !== false;
  if (toIg && !(await igShown())) return NextResponse.json({ error: "النشر على إنستغرام موقّف حالياً." }, { status: 400 });
  const admin = createAdminClient();
  const { data: job } = await admin.from("jobs").select("id,status,output").eq("id", jobId).eq("user_id", user.id).maybeSingle();
  // (322) «جدولة»: a time to publish at. (326) «atLocal» = the time he typed, on the clock of where he really is (his
  // internet address), not his computer's clock setting
  const tz = await requestTz();
  const localMs = typeof b.atLocal === "string" ? zonedToUtc(b.atLocal, tz) : null;
  const at = localMs ? new Date(localMs).toISOString() : typeof b.at === "string" && b.at.length < 40 ? b.at : "";
  // a scheduled send may wait for a work still being made (the plan's posts); a send now needs it finished
  if (!job || (at ? !["done", "queued", "running"].includes(job.status) : job.status !== "done")) return NextResponse.json({ error: "التصميم مو جاهز للنشر." }, { status: 400 });
  if (toIg && !(await tokenFor(user.id))) return NextResponse.json({ error: "اربط حساب إنستغرام أولاً.", link: true }, { status: 400 });
  // where it goes: «منشور» (a video goes as a reel), «ستوري», or both (two sends)
  const kind = b.kind === "story" ? "story" : b.kind === "both" ? "both" : "feed";
  const caption = kind === "story" && toIg ? "" : String(b.caption ?? "").replace(/\u0000/g, "").trim().slice(0, 2200); // a story has no caption and no hashtags
  if (tagsIn(caption).length > MAX_TAGS) return NextResponse.json({ error: `إنستغرام يسمح بـ${MAX_TAGS} هاشتاقات بس. احذف ${tagsIn(caption).length - MAX_TAGS} منها.` }, { status: 400 });
  if (caption) { const bad = await guardContent(user.id, { text: caption }, "ig-caption"); if (bad) return bad; }
  // (338) «📘 فيسبوك كمان»: only when Facebook is open to him and his page is linked
  const fb = b.fb === true && (kind !== "story" || !toIg) && !!(await metaUser()) && !!(await fbPage(user.id).catch(() => null));
  if (!toIg && !fb) return NextResponse.json({ error: "اختار وين تنشر (واربط الحساب أول)." }, { status: 400 });
  if (at) {
    const r = await scheduleIg(user.id, jobId, { caption, kind, ai: b.ai === true, at, needsOk: b.ok === "ask", fb, ig: toIg });
    if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    return NextResponse.json({ id: r.ids![0], ids: r.ids, scheduled: true });
  }
  // the same thing twice in a row, or too many in a day: Instagram allows a limited number of posts per account per 24 hours
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await admin.from("ig_posts").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= 25) return NextResponse.json({ error: "وصلت حد النشر لهذا اليوم. جرّب بكرة." }, { status: 429 });
  const { data: busy } = await admin.from("ig_posts").select("id").eq("user_id", user.id).eq("job_id", jobId).in("status", ["queued", "running"]);
  if (busy?.length) return NextResponse.json({ id: busy[0].id, ids: busy.map((x) => x.id) });
  const rowsIn = [...(toIg ? (kind === "both" ? ["feed", "story"] : [kind]) : []), ...(fb ? ["fb"] : [])].map((k) => ({ user_id: user.id, job_id: jobId, caption: k === "story" ? "" : caption, ai: b.ai === true, kind: k }));
  const { data: rows, error } = await admin.from("ig_posts").insert(rowsIn).select("id");
  if (error || !rows?.length) return NextResponse.json({ error: "تعذّر إرسال الطلب. (ملف SQL الخاص بالتحديث 290)" }, { status: 500 });
  const row = rows[0];
  // the video worker sends it (worker/igpublish.mjs): a reel can take minutes, longer than a website request may live
  return NextResponse.json({ id: row.id, ids: rows.map((x) => x.id) });
}

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  if (new URL(req.url).searchParams.get("tz") === "1") return NextResponse.json({ tz: await requestTz() }); // (326) the clock the «جدولة» box uses
  const id = uuid(new URL(req.url).searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const { data } = await createAdminClient().from("ig_posts").select("id,status,error,permalink,updated_at").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return NextResponse.json({ error: "ما لقينا الطلب." }, { status: 404 });
  // a send cut off by a restart (no news for 15 minutes) is shown as failed
  const stale = (data.status === "running" && Date.now() - new Date(data.updated_at).getTime() > 5 * 60_000) || (data.status === "queued" && Date.now() - new Date(data.updated_at).getTime() > 30 * 60_000);
  return NextResponse.json({ status: stale ? "failed" : data.status, error: stale ? "انقطع النشر. جرّب مرة ثانية." : data.error, permalink: data.permalink });
}

/** (322) a scheduled send: «approve» (it goes now) or «cancel» (it never goes) */
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const id = uuid(b.id);
  if (!id || (b.action !== "approve" && b.action !== "cancel")) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const admin = createAdminClient();
  if (b.action === "approve" && !(await tokenFor(user.id))) return NextResponse.json({ error: "اربط حساب إنستغرام أولاً.", link: true }, { status: 400 });
  if (b.action === "approve") {
    const { data: row } = await admin.from("ig_posts").select("job_id").eq("id", id).eq("user_id", user.id).maybeSingle();
    const { data: job } = row ? await admin.from("jobs").select("status").eq("id", row.job_id).eq("user_id", user.id).maybeSingle() : { data: null };
    if (job?.status !== "done") return NextResponse.json({ error: "التصميم لسا ما خلص. انتظره شوي." }, { status: 400 });
  }
  const ch = b.action === "approve" ? { status: "queued", needs_ok: false, scheduled_at: new Date().toISOString() } : { status: "cancelled" };
  const { data, error } = await admin.from("ig_posts").update({ ...ch, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).in("status", ["scheduled", "waiting"]).select("id");
  if (error || !data?.length) return NextResponse.json({ error: "ما قدرنا نغيّره. يمكن انتشر أو انلغى." }, { status: 400 });
  // (338) its Facebook copy (same work, same moment) follows the same answer
  const { data: me } = await admin.from("ig_posts").select("job_id,kind,scheduled_at").eq("id", id).maybeSingle();
  if (me && me.kind !== "fb") await admin.from("ig_posts").update({ ...ch, updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("job_id", me.job_id).eq("kind", "fb").in("status", ["scheduled", "waiting"]);
  return NextResponse.json({ ok: true });
}
