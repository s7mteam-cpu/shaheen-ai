import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getL } from "@/lib/server/lang";
import { IgGlyph } from "@/components/app/Instagram";
import { IgScheduleActions } from "@/components/app/IgScheduleActions";
import { requestTz } from "@/lib/server/userTz";
import { tzName } from "@/lib/tz";
import { metaUser, flagOn } from "@/lib/server/flags";

export async function generateMetadata() { return { title: (await getL())("حالة النشر") }; }
export const dynamic = "force-dynamic";

/** «حالة النشر»: every «انشر على إنستغرام» he sent: waiting, being sent, published (with its link) or not published (with why) */
export default async function Published() {
  const L = await getL();
  const tz = await requestTz(); // (326) times on the clock of where he really is
  const supabase = await createClient();
  const { data: rows } = await supabase.from("ig_posts").select("*").order("created_at", { ascending: false }).limit(60);
  const ids = [...new Set((rows ?? []).map((r) => r.job_id))];
  const { data: jobs } = ids.length ? await supabase.from("jobs").select("id,title,tool_id").in("id", ids) : { data: [] };
  const job = new Map((jobs ?? []).map((j) => [j.id, j]));
  const stale = (r: { status: string; updated_at: string }) => (r.status === "running" && Date.now() - new Date(r.updated_at).getTime() > 5 * 60_000) || (r.status === "queued" && Date.now() - new Date(r.updated_at).getTime() > 30 * 60_000);
  // (322) scheduled = waits for its time; waiting = its time came, waits for his approval; cancelled = he cancelled it
  const badge = (st: string) => st === "scheduled" ? ["🗓️ مجدول", "bg-sky-50 text-sky-800"] : st === "waiting" ? ["⏳ ينتظر موافقتك", "bg-amber-50 text-amber-900"] : st === "cancelled" ? ["انلغى", "bg-tint text-subtle"] : st === "done" ? ["✓ انتشر", "bg-emerald-50 text-emerald-800"] : st === "failed" ? ["ما انتشر", "bg-red-50 text-red-800"] : st === "running" ? ["جاري النشر…", "bg-gold-100 text-navy-900"] : ["في الدور", "bg-tint text-navy-700"];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="flex items-center gap-2 text-[24px] font-bold text-navy-900 sm:text-[28px]"><IgGlyph size={26} />{L("حالة النشر")}</h1>
      {await (async () => { const m = await metaUser(); return m && <Link href="/app/ads" className="btn btn-outline w-fit px-4 py-2 text-[13px]">📣 {L("الإعلانات")}{m.full && !(await flagOn("meta_open")) ? ` (${L("تجريبي، للإدارة بس")})` : ""}</Link>; })()}
      <p className="text-[14px] text-muted">{L("كل اللي نشرته على إنستغرام من شاهين. الصفحة تتحدث لما تفتحها.")} {L("المواعيد")} {L("بتوقيت")} {tzName(tz)}.</p>
      {!rows?.length ? <div className="card p-6 text-center text-[14px] text-subtle">{L("ما نشرت شي لسا. افتح أي تصميم أو فيديو جاهز واضغط «انشر على إنستغرام».")}</div> : (
        <div className="flex flex-col gap-2.5">
          {rows.map((r) => {
            const st = stale(r) ? "failed" : r.status;
            const [label, cls] = badge(st);
            const j = job.get(r.job_id);
            return (
              <div key={r.id} className="card flex flex-wrap items-center gap-3 p-4">
                <span className={`rounded-full px-3 py-1 text-[12.5px] font-bold ${cls}`}>{L(label)}</span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14.5px] font-semibold text-navy-900">{j?.title ?? L("تصميم")}{r.kind === "story" ? ` · ${L("ستوري")}` : r.kind === "fb" ? ` · ${L("فيسبوك")}` : r.kind === "tt" ? ` · ${L("تيك توك")}` : ""}</span>
                  <span className="text-[12.5px] text-subtle">{r.scheduled_at && (st === "scheduled" || st === "waiting") ? `${L("موعد النشر")}: ${new Date(r.scheduled_at).toLocaleString("ar-KW", { dateStyle: "medium", timeStyle: "short", timeZone: tz })}${r.needs_ok ? ` · ${L("بموافقتك")}` : ` · ${L("تلقائي")}`}` : new Date(r.created_at).toLocaleString("ar-KW", { dateStyle: "medium", timeStyle: "short", timeZone: tz })}</span>
                  {st === "failed" && <span className="text-[12.5px] text-red-700">{stale(r) ? L("انقطع النشر. جرّب مرة ثانية.") : String(r.error ?? "").slice(0, 160)}</span>}
                </div>
                {(st === "scheduled" || st === "waiting") && <IgScheduleActions id={r.id} />}
                {r.permalink && <a href={r.permalink} target="_blank" rel="noreferrer" className="btn btn-outline px-4 py-2 text-[13px]">{L("افتح المنشور")}</a>}
                {j && <Link href={`/app/tools/${j.tool_id}?job=${j.id}`} className="btn btn-outline px-4 py-2 text-[13px]">{L("افتح التصميم")}</Link>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
