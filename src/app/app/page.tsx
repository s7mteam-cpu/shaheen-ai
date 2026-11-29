import Link from "next/link";
import { HomeShortcuts } from "@/components/app/HomeShortcuts";
import { WorkCard } from "@/components/app/WorkCard";
import { listWorks } from "@/lib/works";
import { getL } from "@/lib/server/lang";


export async function generateMetadata() { return { title: (await getL())("الرئيسية") }; }

export default async function Dashboard() {
  const L = await getL();
  const works = await listWorks({ limit: 4 });

  return (
    <div className="flex flex-col gap-8">
      <h2 className="sr-only">{L("الرئيسية")}</h2>
      {/* the four shortcuts (phones and computers); the tools have their own page */}
      <HomeShortcuts />

      {works.length > 0 && (
        <section aria-labelledby="wk" className="flex flex-col gap-4 max-lg:hidden">
          <div className="flex items-center justify-between"><h2 id="wk" className="text-[20px] font-bold text-navy-900">{L("آخر أعمالي")}</h2><Link href="/app/works" className="text-sm font-semibold text-navy-700">{L("كل الأعمال")}</Link></div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">{works.map((w) => <WorkCard key={w.id} w={w} />)}</div>
        </section>
      )}
    </div>
  );
}
