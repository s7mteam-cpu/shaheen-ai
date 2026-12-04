import Link from "next/link";
import { guardPage } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getL } from "@/lib/server/lang";
import { INDUSTRIES } from "@/design/industries";
import { MORE_FIELDS } from "@/design/moreFields";
import { mainFieldId } from "@/lib/fieldLabel";
import { DESIGN_PACKS, designReport } from "@/design/packs";
import { kindOf, type VideoKind } from "@/lib/videoKinds";
import { REF_COUNTS, REF_BUTTONS, REF_UPDATED, refPending, refTotal } from "@/design/refCounts";

export const dynamic = "force-dynamic";

const VIDEO: { k: VideoKind; label: string }[] = [
  { k: "montage", label: "مونتاج" },
  { k: "motion", label: "موشن جرافيك" },
  { k: "anim", label: "أنيميشن" },
];
type VCount = { n: number; ok: number };

/** Library: 8 sections the customer sees → open one → every button in it, with what we hold for it (reference pictures, videos) and what each tool has for its field. */
export default async function Packs({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const L = await getL();
  await guardPage("packs");
  const { g: gq } = await searchParams;
  const groups = [...new Set(INDUSTRIES.map((i) => i.group))];
  const g = groups.includes(gq ?? "") ? String(gq) : "";
  const mainOf = (id: string) => INDUSTRIES.find((i) => i.id === id);

  // every button the customer sees, with the main field (folder) its pictures live on
  const buttons = [
    ...INDUSTRIES.map((i) => ({ label: i.label, parent: i.id, group: i.group, main: true })),
    ...MORE_FIELDS.map((m) => ({ label: m.label, parent: m.parent, group: mainOf(m.parent)?.group ?? "", main: false })),
  ].filter((b) => b.group);
  // the customer's picker lists the 195+ buttons; the 62 main fields only appear there when they have no button of their own
  const ownBtn = buttons.filter((b) => !b.main);
  const shownBtns = (gr: string) => ownBtn.filter((b) => b.group === gr);

  // video references uploaded in «مكتبة الأساليب»: tags = kind:<x> + main field ids
  const vref: Record<string, Record<string, VCount>> = { montage: {}, motion: {}, anim: {}, ad: {} };
  const vGeneral: Record<string, number> = { montage: 0, motion: 0, anim: 0, ad: 0 };
  const db = createAdminClient();
  const { data: tp } = await db.from("free_templates").select("tags,status").limit(3000);
  for (const x of (tp ?? []) as { tags: string[] | null; status: string }[]) {
    const k = kindOf(x.tags);
    const ids = (x.tags ?? []).filter((t) => INDUSTRIES.some((i) => i.id === t));
    if (!ids.length) { vGeneral[k]++; continue; }
    for (const id of ids) { const o = (vref[k][id] ??= { n: 0, ok: 0 }); o.n++; if (x.status === "approved") o.ok++; }
  }
  // customers per main field and per button
  const byMain: Record<string, number> = {}, byBtn: Record<string, number> = {};
  const { data: kits } = await db.from("brand_kits").select("industry").limit(5000);
  for (const k of (kits ?? []) as { industry: string | null }[]) {
    const m = mainFieldId(k.industry); if (m) byMain[m] = (byMain[m] ?? 0) + 1;
    const f = String(k.industry ?? ""); if (f.startsWith("custom:")) { const n = f.slice(7).trim(); byBtn[n] = (byBtn[n] ?? 0) + 1; }
  }

  const refOf = (b: { label: string; parent: string }, k: "post" | "carousel" | "story") => (REF_COUNTS[b.parent]?.[k] ?? 0) + (REF_BUTTONS[b.label]?.[k] ?? 0);
  const vOf = (k: string, id: string) => vref[k]?.[id]?.n ?? 0;
  const packOf = (id: string) => { const p = DESIGN_PACKS[id]; return p ? designReport(p) : null; };
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
  const dash = (n: number) => (n ? n : "—");
  const th = "p-2.5 text-center font-semibold whitespace-nowrap";

  return (
    <div className="flex max-w-[1400px] flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-bold text-navy-900">{L("مكتبة المجالات")}</h1>
        <p className="mt-1 text-sm text-subtle">{L("نفس ما يشوفه العميل: 8 أقسام، وتحت كل قسم أزراره. افتح القسم وشوف لكل زر وش عندنا.")}</p>
      </div>

      {!g && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((gr) => {
            const list = shownBtns(gr);
            const mains = [...new Set(list.map((b) => b.parent))];
            return (
              <Link key={gr} href={`/admin/packs?g=${encodeURIComponent(gr)}`} className="card flex flex-col gap-1.5 p-4 hover:border-navy-800">
                <div className="text-[17px] font-bold text-navy-900">{L(gr)}</div>
                <div className="text-[28px] font-bold leading-none text-navy-900">{list.length} <span className="text-[14px] font-semibold text-subtle">{L("زر")}</span></div>
                <div className="text-[13px] text-subtle">{L("صور مرجعية")}: <b className="font-latin text-navy-900">{sum(mains.map(refTotal))}</b> · {L("فيديوهات")}: <b className="font-latin text-navy-900">{sum(mains.map((m) => VIDEO.reduce((a, v) => a + vOf(v.k, m), 0)))}</b></div>
                <div className="text-[13px] text-subtle">{L("مجالات بدون صور")}: <b className="font-latin text-navy-900">{mains.filter((m) => refTotal(m) === 0).length}</b> {L("من")} <span className="font-latin">{mains.length}</span></div>
              </Link>
            );
          })}
        </section>
      )}
      {!g && (
        <p className="text-[13px] text-subtle">
          {L("المجموع")}: <b className="font-latin">{ownBtn.length}</b> {L("زر")} · {L("فيديوهات عامة بدون مجال")}: {VIDEO.map((v) => `${L(v.label)} ${vGeneral[v.k]}`).join(" · ")} · {L("آخر تحديث لأرقام الصور")}: <span className="font-latin">{REF_UPDATED}</span>
        </p>
      )}

      {g && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/admin/packs" className="chip">← {L("الأقسام")}</Link>
            <h2 className="text-[20px] font-bold text-navy-900">{L(g)}</h2>
            <span className="text-[13px] text-subtle">{shownBtns(g).length} {L("زر")}</span>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full min-w-[1100px] text-[13.5px]">
              <thead className="bg-tint text-navy-900">
                <tr>
                  <th rowSpan={2} className="p-2.5 text-start font-semibold">{L("الزر")}</th>
                  <th rowSpan={2} className="p-2.5 text-start font-semibold">{L("مجاله الرئيسي (مجلد الصور)")}</th>
                  <th colSpan={4} className="border-s border-line p-2 text-center font-bold">{L("الصور المرجعية")}</th>
                  <th colSpan={3} className="border-s border-line p-2 text-center font-bold">{L("الفيديوهات المرجعية")}</th>
                  <th colSpan={2} className="border-s border-line p-2 text-center font-bold">{L("التصميم الجاهز (بالكود)")}</th>
                  <th rowSpan={2} className="border-s border-line p-2.5 text-center font-semibold">{L("عملاء")}</th>
                </tr>
                <tr>
                  <th className={`${th} border-s border-line`}>{L("بوست")}</th><th className={th}>{L("كاروسيل")}</th><th className={th}>{L("ستوري")}</th><th className={th}>{L("بانتظار الرفع")}</th>
                  {VIDEO.map((v, i) => <th key={v.k} className={`${th} ${i === 0 ? "border-s border-line" : ""}`}>{L(v.label)}</th>)}
                  <th className={`${th} border-s border-line`}>{L("تخطيطات")}</th><th className={th}>{L("ناقص")}</th>
                </tr>
              </thead>
              <tbody>
                {shownBtns(g).sort((a, b) => a.parent.localeCompare(b.parent)).map((b) => {
                  const pr = packOf(b.parent);
                  const own = (REF_BUTTONS[b.label] && Object.keys(REF_BUTTONS[b.label]).length) > 0;
                  return (
                    <tr key={b.label} className="border-t border-line">
                      <td className="p-2.5 font-semibold text-navy-900">{L(b.label)}{own && <span className="ms-1 rounded bg-emerald-50 px-1.5 text-[11px] text-emerald-700">{L("صور خاصة")}</span>}</td>
                      <td className="p-2.5 text-subtle">{L(mainOf(b.parent)?.label ?? b.parent)}</td>
                      {(["post", "carousel", "story"] as const).map((k, i) => <td key={k} className={`p-2.5 text-center font-latin ${i === 0 ? "border-s border-line" : ""}`}>{dash(refOf(b, k))}</td>)}
                      <td className="p-2.5 text-center font-latin font-semibold text-amber-700">{refPending(b.parent) > 0 ? `+${refPending(b.parent)}` : ""}</td>
                      {VIDEO.map((v, i) => <td key={v.k} className={`p-2.5 text-center font-latin ${i === 0 ? "border-s border-line" : ""}`}>{dash(vOf(v.k, b.parent))}</td>)}
                      <td className="border-s border-line p-2.5 text-center font-latin">{pr ? pr.layouts : "—"}</td>
                      <td className="p-2.5 text-center text-[12px] text-amber-700">{pr ? (pr.gaps.length ? pr.gaps.length : "") : L("بلا حزمة")}</td>
                      <td className="border-s border-line p-2.5 text-center font-latin">{dash((byBtn[b.label] ?? 0))}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-line bg-tint font-bold text-navy-900">
                  <td className="p-2.5" colSpan={2}>{L("مجموع القسم (لكل مجال رئيسي مرة وحدة)")}</td>
                  {(["post", "carousel", "story"] as const).map((k, i) => <td key={k} className={`p-2.5 text-center font-latin ${i === 0 ? "border-s border-line" : ""}`}>{sum([...new Set(shownBtns(g).map((b) => b.parent))].map((m) => REF_COUNTS[m]?.[k] ?? 0))}</td>)}
                  <td className="p-2.5 text-center font-latin">{sum([...new Set(shownBtns(g).map((b) => b.parent))].map(refPending)) || ""}</td>
                  {VIDEO.map((v, i) => <td key={v.k} className={`p-2.5 text-center font-latin ${i === 0 ? "border-s border-line" : ""}`}>{sum([...new Set(shownBtns(g).map((b) => b.parent))].map((m) => vOf(v.k, m)))}</td>)}
                  <td className="border-s border-line p-2.5" colSpan={2} />
                  <td className="border-s border-line p-2.5 text-center font-latin">{sum([...new Set(shownBtns(g).map((b) => b.parent))].map((m) => byMain[m] ?? 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col gap-1 text-[13px] text-subtle">
            <li>{L("الصور والفيديوهات تنحفظ على المجال الرئيسي، فكل الأزرار اللي تحت نفس المجال تعرض نفس الرقم. الزر اللي له صور خاصة فيه يطلع عليه «صور خاصة».")}</li>
            <li>{L("الفيديوهات تنرفع من «مكتبة الأساليب» وتتصنف حسب النوع والمجال.")} <Link href="/admin/templates" className="text-navy-800 underline">{L("افتح مكتبة الأساليب")}</Link></li>
            <li>{L("أرقام الصور تنكتب يدوياً بعد التأكد من الرفع، وليست عدّاً مباشراً من الإنتاج.")}</li>
          </ul>
        </>
      )}
    </div>
  );
}
