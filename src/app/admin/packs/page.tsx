import Link from "next/link";
import { guardPage } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getL } from "@/lib/server/lang";
import { INDUSTRIES } from "@/design/industries";
import { LAYOUT_IDS } from "@/design/spec";
import { RECIPES, RECIPE_IDS } from "@/design/recipes";
import { MORE_FIELDS } from "@/design/moreFields";
import { mainFieldId } from "@/lib/fieldLabel";
import { DESIGN_PACKS, DESIGN_TARGET, designReport } from "@/design/packs";
import { kindOf, type VideoKind } from "@/lib/videoKinds";
import { REF_COUNTS, REF_UPDATED, refPending, refTotal } from "@/design/refCounts";

export const dynamic = "force-dynamic";

const TOOLS = [
  { id: "post", label: "البوستات", kind: "design" },
  { id: "carousel", label: "الكاروسيل", kind: "design" },
  { id: "ad-design", label: "الإعلانات", kind: "design" },
  { id: "motion-video", label: "الموشن جرافيك", kind: "video", vk: "motion" },
  { id: "anim-video", label: "الأنيميشن", kind: "video", vk: "anim" },
  { id: "video-editing", label: "المونتاج", kind: "video", vk: "montage" },
] as const;

type Row = { id: string; label: string; group: string; cells: (string | number)[]; gaps: string[] };

/** Library dashboard: for every tool, every field and what it has — and what's still missing. */
export default async function Packs({ searchParams }: { searchParams: Promise<{ tool?: string; g?: string }> }) {
  const L = await getL();
  await guardPage("packs");
  const { tool: t, g: gq } = await searchParams;
  const isAll = !t || t === "all";
  const tool = isAll ? TOOLS[0] : (TOOLS.find((x) => x.id === t) ?? TOOLS[0]); // «الكل» counts the post library
  const groups = [...new Set(INDUSTRIES.map((i) => i.group))];
  const g = groups.includes(gq ?? "") ? String(gq) : ""; // the section the owner opened: the page shows only its fields (light page)

  let head: string[] = [];
  let rows: Row[] = [];
  if (tool.kind === "design") {
    head = ["الإصدار", "مجموعات ألوان", "تخطيطات", "زخارف", "إطارات", "ملصقات", "خطوط", "أيقونات", "ستايلات صور", "أفكار جاهزة"];
    rows = INDUSTRIES.map((i) => {
      const p = DESIGN_PACKS[i.id];
      // a field that has no design pack yet must not crash the page: it is listed with dashes and a note
      if (!p) return { id: i.id, label: i.label, group: i.group, cells: ["—", 0, 0, 0, 0, 0, 0, 0, 0, 0], gaps: ["ما له حزمة تصميم بعد"] };
      const r = designReport(p);
      return { id: i.id, label: i.label, group: i.group, cells: [`v${p.version}`, r.palettes, r.layouts, r.decos, r.frames, r.stickers, r.fonts, r.icons, r.photo, r.recipes], gaps: r.gaps };
    });
  } else {
    // video tools: no code packs any more, the library is the reference files uploaded in «مكتبة الأساليب»
    rows = INDUSTRIES.map((i) => ({ id: i.id, label: i.label, group: i.group, cells: [], gaps: [] }));
  }
  // video references: files uploaded in «مكتبة الأساليب» (tag kind:<x> + field ids); no field = general
  const vk: VideoKind | "" = tool.kind === "video" ? (tool as { vk: VideoKind }).vk : "";
  const vref: Record<string, { n: number; ok: number }> = {};
  let vGeneral = 0;
  if (vk) {
    const { data: tp } = await createAdminClient().from("free_templates").select("tags,status").limit(2000);
    const mine = ((tp ?? []) as { tags: string[] | null; status: string }[]).filter((x) => kindOf(x.tags) === vk);
    for (const x of mine) {
      const ids = (x.tags ?? []).filter((t) => INDUSTRIES.some((i) => i.id === t));
      if (!ids.length) { vGeneral++; continue; }
      for (const id of ids) { const o = (vref[id] ??= { n: 0, ok: 0 }); o.n++; if (x.status === "approved") o.ok++; }
    }
  }
  const vrefOf = (list: Row[]) => list.reduce((a, r) => a + (vref[r.id]?.n ?? 0), 0);
  const shown = g ? rows.filter((r) => r.group === g) : [];
  const design = tool.kind === "design";
  // how many customers work in each main field (from their identity): shows where the library should grow first
  const clientsBy: Record<string, number> = {};
  let noField = 0, kitCount = 0;
  if (design) {
    const { data: kitRows } = await createAdminClient().from("brand_kits").select("industry").limit(5000);
    for (const k of (kitRows ?? []) as { industry: string | null }[]) { kitCount++; const id = mainFieldId(k.industry); if (id) clientsBy[id] = (clientsBy[id] ?? 0) + 1; else noField++; }
  }
  const topFields = Object.entries(clientsBy).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ label: INDUSTRIES.find((i) => i.id === id)?.label ?? id, n }));
  const refsOf = (list: Row[]) => list.reduce((a, r) => a + refTotal(r.id), 0);
  const layoutsOf = (list: Row[]) => list.reduce((a, r) => a + (typeof r.cells[2] === "number" ? (r.cells[2] as number) : 0), 0);
  const href = (tl: string, gr?: string) => `/admin/packs?tool=${tl}${gr ? `&g=${encodeURIComponent(gr)}` : ""}`;
  const subsOf = (id: string) => MORE_FIELDS.filter((m) => m.parent === id).map((m) => m.label);
  const pendingAll = rows.reduce((a, r) => a + refPending(r.id), 0);
  const rkey = (id: string) => { const r = RECIPES[id]; return [r.ph, r.al, r.po, r.tt, r.it, r.pn, r.ct, r.dv, r.ts, r.calm].join("|"); };
  const distinctRecipes = new Set(RECIPE_IDS.map(rkey)).size;
  const dist = (k: "ph" | "tt" | "it" | "pn" | "ct" | "dv") => new Set(RECIPE_IDS.map((id) => RECIPES[id][k])).size;
  const refKindTotal = (k: "post" | "carousel" | "story") => Object.values(REF_COUNTS).reduce((a, o) => a + (o[k] ?? 0), 0);
  const chipCls = (on: boolean) => `chip ${on ? "!border-navy-800 !bg-navy-800 !text-white" : ""}`;

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-bold text-navy-900">{L("مكتبة المجالات")}</h1>
        <p className="mt-1 text-sm text-subtle">{L("اختر الأداة ثم القسم، وتشوف مجالاته ووش عند كل مجال والناقص.")}</p>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label={L("الأدوات")}>
        <Link href="/admin/packs" aria-current={isAll ? "page" : undefined} className={chipCls(isAll)}>{L("الكل")}</Link>
        {TOOLS.map((x) => <Link key={x.id} href={href(x.id)} aria-current={!isAll && x.id === tool.id ? "page" : undefined} className={chipCls(!isAll && x.id === tool.id)}>{L(x.label)}</Link>)}
      </nav>

      {isAll && (
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="card flex flex-col gap-2 p-5">
            <div className="text-[14px] font-bold text-navy-900">{L("التصاميم الجاهزة (البوست والكاروسيل الجاهز)")}</div>
            <div className="text-[34px] font-bold leading-none text-navy-900">{RECIPE_IDS.length}</div>
            <div className="text-[13px] text-subtle">{L("تصميم مبني بالكود")}، {distinctRecipes} {L("منها مختلف بالبنية")}</div>
            <ul className="mt-1 flex flex-col gap-1 text-[13px] text-navy-900">
              <li>{L("أنواع التخطيطات")}: <b className="font-latin">{LAYOUT_IDS.length}</b></li>
              <li>{L("أشكال مكان الصورة")}: <b className="font-latin">{dist("ph")}</b></li>
              <li>{L("أساليب العنوان")}: <b className="font-latin">{dist("tt")}</b></li>
              <li>{L("أساليب القائمة")}: <b className="font-latin">{dist("it")}</b></li>
              <li>{L("أنواع اللوحات")}: <b className="font-latin">{dist("pn")}</b> · {L("أزرار")}: <b className="font-latin">{dist("ct")}</b> · {L("زخارف")}: <b className="font-latin">{dist("dv")}</b></li>
            </ul>
          </div>
          <div className="card flex flex-col gap-2 p-5">
            <div className="text-[14px] font-bold text-navy-900">{L("الصور المرجعية (للبوست والكاروسيل المبتكر)")}</div>
            <div className="text-[34px] font-bold leading-none text-navy-900">{refsOf(rows)}</div>
            <div className="text-[13px] text-subtle">{L("صورة مرفوعة على الإنتاج")}</div>
            <ul className="mt-1 flex flex-col gap-1 text-[13px] text-navy-900">
              <li>{L("بوست")}: <b className="font-latin">{refKindTotal("post")}</b> · {L("كاروسيل")}: <b className="font-latin">{refKindTotal("carousel")}</b> · {L("ستوري")}: <b className="font-latin">{refKindTotal("story")}</b></li>
              <li>{L("مجالات عندها صور")}: <b className="font-latin">{Object.keys(REF_COUNTS).length}</b> {L("من")} <span className="font-latin">{rows.length}</span></li>
              {pendingAll > 0 && <li className="font-semibold text-amber-700">+{pendingAll} {L("جاهزة بانتظار الرفع")}</li>}
            </ul>
          </div>
          <div className="card flex flex-col gap-2 p-5">
            <div className="text-[14px] font-bold text-navy-900">{L("المجالات والناقص")}</div>
            <div className="text-[34px] font-bold leading-none text-navy-900">{rows.length} <span className="text-[16px] font-semibold text-subtle">{L("رئيسي")}</span> + {MORE_FIELDS.length} <span className="text-[16px] font-semibold text-subtle">{L("فرعي")}</span></div>
            <div className="text-[13px] text-subtle">{groups.length} {L("أقسام")}</div>
            <ul className="mt-1 flex flex-col gap-1 text-[13px] text-navy-900">
              <li>{L("بدون صور مرجعية بعد")}: <b className="font-latin">{rows.filter((r) => refTotal(r.id) === 0).length}</b> {L("مجال رئيسي")}</li>
              <li className="mt-1 border-t border-line pt-1.5"><b>{L("الأكثر طلباً من العملاء")}</b> ({kitCount} {L("عميل")}):</li>
              {topFields.length ? topFields.map((f) => <li key={f.label}>{L(f.label)}: <b className="font-latin">{f.n}</b></li>) : <li className="text-subtle">{L("ما في بيانات بعد")}</li>}
              {noField > 0 && <li className="text-subtle">{L("بدون مجال محدد")}: <span className="font-latin">{noField}</span></li>}
            </ul>
          </div>
        </div>
      )}

      {!g && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((gr) => {
            const list = rows.filter((r) => r.group === gr);
            return (
              <Link key={gr} href={href(isAll ? "post" : tool.id, gr)} className="card flex flex-col gap-1.5 p-4 hover:border-navy-800">
                <div className="text-[16px] font-bold text-navy-900">{L(gr)}</div>
                <div className="text-[13px] text-subtle">{list.length} {L("رئيسي")} + {list.reduce((a, r) => a + subsOf(r.id).length, 0)} {L("فرعي")}</div>
                {!design && <div className="text-[13px] text-subtle">{L("مراجع مرفوعة")}: <b className="font-latin text-navy-900">{vrefOf(list)}</b></div>}
                {design && <div className="text-[13px] text-subtle">{L("تخطيطات")}: <b className="font-latin text-navy-900">{layoutsOf(list)}</b> · {L("صور مرجعية")}: <b className="font-latin text-navy-900">{refsOf(list)}</b>{list.reduce((a, r) => a + refPending(r.id), 0) > 0 && <span className="text-amber-700"> (+{list.reduce((a, r) => a + refPending(r.id), 0)} {L("بانتظار الرفع")})</span>}</div>}
              </Link>
            );
          })}
        </section>
      )}

      {g && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={href(tool.id)} className="chip">← {L("الأقسام")}</Link>
            <h2 className="text-[20px] font-bold text-navy-900">{L(g)}</h2>
            <span className="text-[13px] text-subtle">{shown.length} {L("مجال")}</span>
          </div>
          {design && (
            <section className="flex flex-col gap-2">
              <h3 className="text-[17px] font-bold text-navy-900">{L("للبوست والكاروسيل المبتكر: الصور المرجعية")}</h3>
              <div className="overflow-x-auto rounded-2xl border border-line bg-white">
                <table className="w-full min-w-[420px] text-[14px]">
                  <thead className="bg-tint text-navy-900"><tr><th className="p-3 text-start">{L("المجال")}</th><th className="p-3 text-center font-semibold">{L("بوست")}</th><th className="p-3 text-center font-semibold">{L("كاروسيل")}</th><th className="p-3 text-center font-semibold">{L("ستوري")}</th><th className="p-3 text-center font-semibold">{L("المجموع")}</th><th className="p-3 text-start">{L("بانتظار الرفع")}</th><th className="p-3 text-center font-semibold">{L("عملاء بهالمجال")}</th></tr></thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id} className="border-t border-line">
                        <td className="p-3 font-semibold text-navy-900">{L(r.label)}{subsOf(r.id).length > 0 && <details className="mt-1 text-[12px] font-normal text-subtle"><summary className="cursor-pointer">{subsOf(r.id).length} {L("مجال فرعي ياخذ من هالمجال")}</summary><div className="mt-1 leading-6">{subsOf(r.id).map((x) => L(x)).join("، ")}</div></details>}</td>
                        {(["post", "carousel", "story"] as const).map((k) => <td key={k} className="p-3 text-center font-latin">{REF_COUNTS[r.id]?.[k] || "—"}</td>)}
                        <td className="p-3 text-center font-latin font-bold">{refTotal(r.id) || "—"}</td>
                        <td className="p-3 text-[13px] font-semibold text-amber-700">{refPending(r.id) > 0 ? `+${refPending(r.id)}` : ""}</td>
                        <td className="p-3 text-center font-latin">{clientsBy[r.id] || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="mt-2 text-[17px] font-bold text-navy-900">{L("للبوست والكاروسيل الجاهز: حزمة التصميم")}</h3>
            </section>
          )}
          {design && <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full min-w-[760px] text-[14px]">
              <thead className="bg-tint text-navy-900"><tr><th className="p-3 text-start">{L("المجال")}</th>{head.map((h) => <th key={h} className="p-3 text-center font-semibold">{L(h)}</th>)}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="p-3 font-semibold text-navy-900">{L(r.label)}</td>
                    {r.cells.map((c, i) => <td key={i} className={`p-3 text-center ${typeof c === "number" ? "font-latin" : "text-[13px]"}`}>{typeof c === "string" && c !== "—" && !c.startsWith("v") ? L(c) : c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
          {design && <p className="text-[13px] text-subtle">{L(`الهدف لكل مجال: ${DESIGN_TARGET.palettes} مجموعات ألوان، ${DESIGN_TARGET.layouts} تخطيطات، ${DESIGN_TARGET.decos} زخارف، ${DESIGN_TARGET.frames} إطارات، ${DESIGN_TARGET.stickers} ملصقات، ${DESIGN_TARGET.photo} ستايلات صور، ${DESIGN_TARGET.recipes} أفكار جاهزة. عدّاد الصور المرجعية يدوي، آخر تحديث ${REF_UPDATED}.`)}</p>}
          {!design && (
            <section className="flex flex-col gap-2">
              <p className="text-[13px] text-subtle">{L("ارفع المراجع (ملف HTML أو كود الموشن) من «مكتبة الأساليب»، وتدخل هنا تلقائياً حسب النوع والمجال. الأداة تستلهم منها، ولو ما لقت مرجعاً للمجال تبني من الصفر.")} {L("المرفوع بدون مجال")}: <b className="font-latin">{vGeneral}</b></p>
              <div className="overflow-x-auto rounded-2xl border border-line bg-white">
                <table className="w-full min-w-[420px] text-[14px]">
                  <thead className="bg-tint text-navy-900"><tr><th className="p-3 text-start">{L("المجال")}</th><th className="p-3 text-center font-semibold">{L("مراجع")}</th><th className="p-3 text-center font-semibold">{L("معتمدة")}</th><th className="p-3 text-start font-semibold">{L("إضافة")}</th></tr></thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id} className="border-t border-line">
                        <td className="p-3 font-semibold text-navy-900">{L(r.label)}{subsOf(r.id).length > 0 && <details className="mt-1 text-[12px] font-normal text-subtle"><summary className="cursor-pointer">{subsOf(r.id).length} {L("مجال فرعي ياخذ من هالمجال")}</summary><div className="mt-1 leading-6">{subsOf(r.id).join("، ")}</div></details>}</td>
                        <td className="p-3 text-center font-latin">{vref[r.id]?.n || "—"}</td>
                        <td className="p-3 text-center font-latin">{vref[r.id]?.ok || "—"}</td>
                        <td className="p-3"><Link href={`/admin/templates?kind=${vk}&f=${r.id}`} className="chip">{L("افتح وارفع")}</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

    </div>
  );
}
