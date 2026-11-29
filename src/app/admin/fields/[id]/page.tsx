import Link from "next/link";
import { notFound } from "next/navigation";
import { guardPage } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getL } from "@/lib/server/lang";
import { industryById } from "@/design/industries";
import { identitiesOf } from "@/design/fieldIdentities";

export const dynamic = "force-dynamic";

/** One field: its identities (colours, look, posts) and how many customers use each. */
export default async function Field({ params }: { params: Promise<{ id: string }> }) {
  const L = await getL();
  await guardPage("fields");
  const { id } = await params;
  const f = industryById(id);
  if (!f) notFound();
  const ids = identitiesOf(f.id);
  const db = createAdminClient();
  const { count: total } = await db.from("brand_kits").select("user_id", { count: "exact", head: true }).eq("industry", f.id);
  const use: Record<string, number> = {};
  let noColumn = false;
  for (const x of ids) {
    const r = await db.from("brand_kits").select("user_id", { count: "exact", head: true }).eq("field_identity", x.id);
    if (r.error) noColumn = true;
    use[x.id] = r.count ?? 0;
  }
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/admin/fields" className="text-[14px] text-subtle underline">{L("كل المجالات")}</Link>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">{L(f.label)}</h1>
        <p className="mt-1 text-[14px] leading-7 text-subtle">{L(`العملاء في هذا المجال: ${total ?? 0} · الهويات: ${ids.length} · البوستات: ${ids.reduce((n, x) => n + x.posts.length, 0)}`)}</p>
        {noColumn && <p className="mt-2 rounded-xl bg-amber-100 px-3 py-2 text-[13px] text-amber-800">{L("عدد العملاء لكل هوية يظهر بعد تشغيل ملف SQL رقم 0071.")}</p>}
      </div>
      {!ids.length && <div className="card p-5 text-[14px] text-subtle">{L("لا توجد هويات لهذا المجال بعد.")}</div>}
      {ids.map((x) => (
        <details key={x.id} className="card p-4">
          <summary className="flex cursor-pointer flex-wrap items-center gap-3">
            <span className="flex overflow-hidden rounded-lg border border-line">{Object.values(x.colors).map((c) => <span key={c} style={{ background: c }} className="h-7 w-7" />)}</span>
            <span className="font-bold text-navy-900">{L(x.name)}</span>
            <span className="rounded-full bg-tint px-2.5 py-0.5 text-[12px] text-navy-900">{L(x.mood)}</span>
            <span className="ms-auto text-[14px] text-navy-900"><b className="font-latin">{use[x.id]}</b> {L("عميل")} · <b className="font-latin">{x.posts.length}</b> {L("بوست")}</span>
          </summary>
          <div className="mt-3 flex flex-col gap-3 text-[14px] leading-7 text-navy-900">
            <div className="text-subtle">{L("الزخرفة")}: <span dir="ltr">{x.deco}</span> · {L("الإطار")}: <span dir="ltr">{x.frame}</span> · {L("الخط")}: <span dir="ltr">{x.font}</span></div>
            <ol className="grid list-decimal gap-x-6 ps-6 sm:grid-cols-2">
              {x.posts.map((p) => <li key={p.name}>{L(p.name)} <span className="text-[12px] text-subtle" dir="ltr">({p.layout})</span></li>)}
            </ol>
          </div>
        </details>
      ))}
    </div>
  );
}
