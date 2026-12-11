import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { metaUser, flagOn } from "@/lib/server/flags";
import { getL } from "@/lib/server/lang";
import { adsReady } from "@/lib/server/metaAds";
import { AdsBoard } from "@/components/app/AdsBoard";

export async function generateMetadata() { return { title: (await getL())("الإعلانات") }; }
export const dynamic = "force-dynamic";

/** (329) «📣 الإعلانات» (تجريبي): full admins only until Meta approves the app; then it opens for every customer */
export default async function AdsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const a = await metaUser();
  if (!a) redirect("/app");
  const open = await flagOn("meta_open");
  const L = await getL();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: posts } = await supabase.from("ig_posts").select("id,job_id,kind,caption,permalink,created_at").eq("status", "done").eq("kind", "feed").order("created_at", { ascending: false }).limit(30);
  const ids = [...new Set((posts ?? []).map((p) => p.job_id))];
  const { data: jobs } = ids.length ? await supabase.from("jobs").select("id,title").in("id", ids) : { data: [] };
  const title = new Map((jobs ?? []).map((j) => [j.id, j.title as string]));
  const note = sp.ads === "off" ? L("الإعلانات مش مفعّلة: ناقص IG_ADS_CONFIG_ID على Vercel.") : sp.ig === "ads" ? L("✓ انربط حسابك الإعلاني. اختار الحساب والصفحة تحت.") : sp.ig === "adsfail" ? L("ما زبط الربط. جرّب مرة ثانية.") : sp.ig === "cancel" ? L("انلغى الربط.") : "";
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-[24px] font-bold text-navy-900 sm:text-[28px]">📣 {L("الإعلانات")} {!open && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 align-middle text-[12px] font-bold text-amber-900">{L("تجريبي، للإدارة بس")}</span>}</h1>
      <p className="text-[14px] text-muted">{L("حوّل أي منشور على حسابك بإنستغرام لإعلان (اللي نشرتها من شاهين عليها 🦅). الفلوس بتندفع من حسابك الإعلاني لميتا مباشرة. كل إعلان بينعمل موقّف، وما بيصرف شي لحد ما تضغط «شغّل».")}</p>
      {note && <div role="status" className="card p-3 text-[14px]">{note}</div>}
      <AdsBoard ready={adsReady()} admin={a.full} open={open} posts={(posts ?? []).map((p) => ({ id: p.id as string, title: title.get(p.job_id) ?? L("منشور"), caption: String(p.caption ?? "").slice(0, 90), permalink: (p.permalink as string | null) ?? null, at: p.created_at as string }))} />
    </div>
  );
}
