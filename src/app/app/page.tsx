import Link from "next/link";
import { ToolsStrip } from "@/components/app/ToolsStrip";
import { getToolsL } from "@/lib/data";
import { mainTools } from "@/lib/toolPairs";
import { extraPricing } from "@/lib/server/pricing";
import { getFreeEngine } from "@/lib/server/freeEngine";
import { WorkCard } from "@/components/app/WorkCard";
import { listWorks } from "@/lib/works";
import { getL } from "@/lib/server/lang";
import { createClient } from "@/lib/supabase/server";
import { planWeekOf, type Plan } from "@/lib/plan";


export async function generateMetadata() { return { title: (await getL())("الرئيسية") }; }

const filters = [["", "الكل"], ["image", "صور"], ["video", "فيديو"], ["audio", "صوت"], ["ready", "📅 جاهز للنشر"]] as const;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c = "" } = await searchParams;
  const L = await getL();
  const supabase = await createClient();
  const tools = mainTools(await getToolsL()).filter((t) => ["image", "video", "audio", "docs"].includes(t.category));
  const { data: { user } } = await supabase.auth.getUser();
  const [latest, kit] = await Promise.all([
    listWorks({ category: c && c !== "ready" ? c : undefined, ready: c === "ready", limit: 24 }),
    user ? supabase.from("brand_kits").select("content_plan,auto_weekly,identity,business_name").eq("user_id", user.id).maybeSingle().then((r) => r.data, () => null) : Promise.resolve(null),
  ]);
  // a customer with a monthly plan sees this week's ready posts first, and the works they made themselves under them; everyone else (or a week with nothing ready yet) sees the latest works
  let ready: typeof latest = [];
  if (kit?.auto_weekly) {
    const plan = kit.content_plan as Plan | null;
    const cur = plan?.start ? planWeekOf(plan.start) + 1 : 1;
    const ids = new Set((plan?.items ?? []).filter((x) => x.job && x.week === cur).map((x) => x.job as string));
    if (ids.size) ready = (await listWorks({ ready: true, limit: 120 })).filter((w) => ids.has(w.id)).slice(0, 4);
  }
  const showReady = ready.length > 0;
  const works = (showReady && !c ? latest.filter((w) => !w.plan) : latest).slice(0, 8);

  return (
    <div className="flex flex-col gap-3 lg:gap-5">
      <h2 className="sr-only">{L("الرئيسية")}</h2>
      {/* the tools, as a row to swipe sideways; brand kit, content plan and instructions live in «المزيد» / the side menu */}
      <ToolsStrip tools={tools} L={L} aiX={(await extraPricing()).ai_clip_x} fxMin={(await getFreeEngine().catch(() => null))?.fxMinCost ?? 0} />

      {/* a signed-in customer who has not set up his brand yet: one slim card (gone as soon as he does) */}
      {user && !kit?.identity && !String(kit?.business_name ?? "").trim() && (
        <Link href="/app/brand" className="card flex items-center justify-between gap-3 rounded-2xl border-gold-500/50 bg-gold-100 px-4 py-2.5 hover:border-gold-500">
          <span className="min-w-0"><b className="block text-[16px] text-navy-900">{L("ابدأ بهويتك")}</b><span className="block text-[13px] leading-6 text-muted">{L("أضف شعارك وألوانك لتطلع تصاميمك بهويتك.")}</span></span>
          <span className="shrink-0 rounded-full bg-navy-800 px-4 py-2 text-[13px] font-bold text-white">{L("ابدأ")}</span>
        </Link>
      )}

      {showReady && (
        <section aria-labelledby="rd" className="flex flex-col gap-4">
          <div className="flex items-center justify-between"><h2 id="rd" className="text-[20px] font-bold text-navy-900">{L("منشوراتي الجاهزة")}</h2><Link href="/app/ready" className="text-sm font-semibold text-navy-700">{L("كل المنشورات الجاهزة")}</Link></div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">{ready.map((w) => <WorkCard key={w.id} w={w} />)}</div>
        </section>
      )}

      {(
        <section aria-labelledby="wk" className="flex flex-col gap-4">
          <div className="flex items-center justify-between"><h2 id="wk" className="text-[20px] font-bold text-navy-900">{L("آخر أعمالي")}</h2>{user && <Link href="/app/works" className="text-sm font-semibold text-navy-700">{L("كل الأعمال")}</Link>}</div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={L("تصفية حسب النوع")}>
            {filters.map(([v, l]) => <Link key={v} href={v ? `/app?c=${v}` : "/app"} scroll={false} aria-pressed={c === v} className="chip shrink-0 whitespace-nowrap">{L(l)}</Link>)}
          </div>
          {works.length > 0
            ? <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4">{works.map((w) => <WorkCard key={w.id} w={w} />)}</div>
            : <p className="rounded-2xl border-[1.5px] border-dashed border-field bg-white p-10 text-center text-subtle">{L("ليست لديك أعمال")}</p>}
        </section>
      )}
    </div>
  );
}
