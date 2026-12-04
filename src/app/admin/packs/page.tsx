import Link from "next/link";
import { guardPage } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getL } from "@/lib/server/lang";
import { INDUSTRIES } from "@/design/industries";
import { MORE_FIELDS } from "@/design/moreFields";
import { mainFieldId } from "@/lib/fieldLabel";
import { DESIGN_PACKS, designReport } from "@/design/packs";
import { kindOf, type VideoKind } from "@/lib/videoKinds";
import { HOME_FIELDS, REF_FALLBACK, REF_UPDATED, buttonRefs, picsOf } from "@/design/refCounts";

export const dynamic = "force-dynamic";

const VIDEO: { k: VideoKind; label: string }[] = [
  { k: "montage", label: "مونتاج" },
  { k: "motion", label: "موشن جرافيك" },
  { k: "anim", label: "أنيميشن" },
];
const n = (x: number) => x.toLocaleString("en-US");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

function Bar({ value, max, tone = "bg-navy-800" }: { value: number; max: number; tone?: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-tint" role="presentation">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${max ? Math.max(value ? 2 : 0, pct(value, max)) : 0}%` }} />
    </div>
  );
}
function Tile({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <div className="text-[13px] font-semibold text-subtle">{label}</div>
      <div className="font-latin text-[34px] font-bold leading-none text-navy-900">{n(value)}</div>
      {sub && <div className="text-[12.5px] text-subtle">{sub}</div>}
    </div>
  );
}

/** Library dashboard: the 8 sections the customer sees. Every number is counted from real data (pictures from the project files at build time, videos and customers from the database, layouts from the design packs). */
export default async function Packs({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const L = await getL();
  await guardPage("packs");
  const { g: gq } = await searchParams;
  const groups = [...new Set(INDUSTRIES.map((i) => i.group))];
  const g = groups.includes(gq ?? "") ? String(gq) : "";
  const mainOf = (id: string) => INDUSTRIES.find((i) => i.id === id);

  // the sub-fields (buttons) the customer sees, each under its section
  const subs = MORE_FIELDS.map((m) => ({ label: m.label, parent: m.parent, group: mainOf(m.parent)?.group ?? "" })).filter((b) => b.group);
  const subsOf = (gr: string) => subs.filter((b) => b.group === gr);
  const mainsOf = (gr: string) => INDUSTRIES.filter((i) => i.group === gr);

  // videos uploaded in «مكتبة الأساليب» (database): tags = kind:<x> + main field ids
  const vref: Record<string, Record<string, number>> = { montage: {}, motion: {}, anim: {}, ad: {} };
  const vGeneral: Record<string, number> = { montage: 0, motion: 0, anim: 0, ad: 0 };
  const db = createAdminClient();
  const { data: tp } = await db.from("free_templates").select("tags").limit(3000);
  for (const x of (tp ?? []) as { tags: string[] | null }[]) {
    const k = kindOf(x.tags);
    const ids = (x.tags ?? []).filter((t) => INDUSTRIES.some((i) => i.id === t));
    if (!ids.length) { vGeneral[k]++; continue; }
    for (const id of ids) vref[k][id] = (vref[k][id] ?? 0) + 1;
  }
  const byMain: Record<string, number> = {}, byBtn: Record<string, number> = {};
  const { data: kits } = await db.from("brand_kits").select("industry").limit(5000);
  for (const k of (kits ?? []) as { industry: string | null }[]) {
    const m = mainFieldId(k.industry); if (m) byMain[m] = (byMain[m] ?? 0) + 1;
    const f = String(k.industry ?? ""); if (f.startsWith("custom:")) { const nm = f.slice(7).trim(); byBtn[nm] = (byBtn[nm] ?? 0) + 1; }
  }

  const vOf = (k: string, id: string) => vref[k]?.[id] ?? 0;
  const vMain = (id: string) => sum(VIDEO.map((v) => vOf(v.k, id)));
  const layoutsOf = (id: string) => { const p = DESIGN_PACKS[id]; return p ? designReport(p).layouts : 0; };

  // what the designer can look at for a button: its own pictures, else the main field's (only fields the worker reads), else the section's
  const secPics = (gr: string, label: string) => picsOf(buttonRefs(gr, label));
  const homePics = (p: string): number => {
    const own = HOME_FIELDS.includes(p) ? sum(subs.filter((b) => b.parent === p).map((b) => secPics(b.group, b.label))) : 0;
    return own || (REF_FALLBACK[p] ? homePics(REF_FALLBACK[p]) : 0);
  };
  const sectionHome = (gr: string) => HOME_FIELDS.some((p) => mainOf(p)?.group === gr && homePics(p) > 0);
  const sourceOf = (b: { label: string; parent: string; group: string }) =>
    secPics(b.group, b.label) > 0 ? "own" : homePics(b.parent) > 0 ? "field" : sectionHome(b.group) ? "section" : "none";

  // per-section totals (every number counted, none typed)
  const stat = (gr: string) => {
    const bs = subsOf(gr), ms = mainsOf(gr);
    const pics = sum(bs.map((b) => secPics(gr, b.label)));
    const folderVideos = sum(bs.map((b) => buttonRefs(gr, b.label).video));
    return {
      gr, subs: bs.length, pics, covered: bs.filter((b) => secPics(gr, b.label) > 0).length,
      borrow: bs.filter((b) => { const s = sourceOf(b); return s === "field" || s === "section"; }).length,
      layouts: sum(ms.map((m) => layoutsOf(m.id))),
      videos: sum(ms.map((m) => vMain(m.id))) + folderVideos,
      customers: sum(ms.map((m) => byMain[m.id] ?? 0)),
      mains: ms.length,
    };
  };
  const all = groups.map(stat);
  const tot = {
    subs: sum(all.map((s) => s.subs)), pics: sum(all.map((s) => s.pics)), covered: sum(all.map((s) => s.covered)),
    layouts: sum(all.map((s) => s.layouts)), videos: sum(all.map((s) => s.videos)), general: sum(VIDEO.map((v) => vGeneral[v.k])),
  };
  const maxPics = Math.max(1, ...all.map((s) => s.pics));
  const th = "p-2.5 text-center font-semibold whitespace-nowrap";
  const srcLabel = { own: "صور خاصة", field: "يستعير من مجاله", section: "يستعير من القسم", none: "بدون صور" } as const;
  const srcTone = { own: "bg-emerald-50 text-emerald-700", field: "bg-sky-50 text-sky-700", section: "bg-sky-50 text-sky-700", none: "bg-amber-50 text-amber-700" } as const;

  if (!g) {
    return (
      <div className="flex max-w-[1400px] flex-col gap-5">
        <div>
          <h1 className="text-[26px] font-bold text-navy-900">{L("مكتبة المجالات")}</h1>
          <p className="mt-1 text-sm text-subtle">{L("نفس ما يشوفه العميل: 8 أقسام، وتحت كل قسم مجالاته الفرعية. كل الأرقام معدودة فعلياً، مو مكتوبة باليد.")}</p>
        </div>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Tile label={L("الصور المرجعية")} value={tot.pics} sub={`${L("بوست وكاروسيل وستوري")}`} />
          <Tile label={L("التخطيطات الجاهزة")} value={tot.layouts} sub={`${L("بالكود، لكل المجالات")}`} />
          <Tile label={L("المجالات الفرعية")} value={tot.subs} sub={`${L("في")} ${n(groups.length)} ${L("أقسام")}`} />
          <Tile label={L("الفيديوهات المرجعية")} value={tot.videos + tot.general} sub={`${n(tot.general)} ${L("عامة بدون مجال")}`} />
          <Tile label={L("مجالات فرعية فيها صور")} value={tot.covered} sub={`${L("من")} ${n(tot.subs)} (${n(pct(tot.covered, tot.subs))}%)`} />
        </section>

        <section className="card flex flex-col gap-3 p-5">
          <h2 className="text-[17px] font-bold text-navy-900">{L("الصور المرجعية لكل قسم")}</h2>
          <div className="flex flex-col gap-2.5">
            {[...all].sort((a, b) => b.pics - a.pics).map((s) => (
              <div key={s.gr} className="grid grid-cols-[130px_1fr_70px] items-center gap-3 text-[13.5px]">
                <span className="font-semibold text-navy-900">{L(s.gr)}</span>
                <Bar value={s.pics} max={maxPics} />
                <span className="font-latin text-end font-bold text-navy-900">{n(s.pics)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {all.map((s) => (
            <Link key={s.gr} href={`/admin/packs?g=${encodeURIComponent(s.gr)}`} className="card flex flex-col gap-3 p-4 hover:border-navy-800">
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-[17px] font-bold text-navy-900">{L(s.gr)}</div>
                <div className="font-latin text-[12px] text-subtle">{n(s.customers)} {L("عميل")}</div>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                {([["مجالات فرعية", s.subs], ["صور مرجعية", s.pics], ["تخطيطات", s.layouts], ["فيديوهات", s.videos]] as const).map(([lb, v]) => (
                  <div key={lb}>
                    <div className="font-latin text-[24px] font-bold leading-none text-navy-900">{n(v)}</div>
                    <div className="mt-1 text-[12.5px] text-subtle">{L(lb)}</div>
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[12.5px] text-subtle">
                  <span>{L("مجالات فرعية فيها صور")}</span>
                  <b className="font-latin text-navy-900">{n(s.covered)} / {n(s.subs)}</b>
                </div>
                <Bar value={s.covered} max={s.subs} tone="bg-emerald-600" />
              </div>
            </Link>
          ))}
        </section>

        <p className="text-[13px] text-subtle">
          {L("فيديوهات عامة بدون مجال")}: {VIDEO.map((v) => `${L(v.label)} ${n(vGeneral[v.k])}`).join(" · ")} · {L("آخر عدّ للصور")}: <span className="font-latin">{REF_UPDATED}</span>
        </p>
      </div>
    );
  }

  const s = stat(g);
  const bs = [...subsOf(g)].sort((a, b) => secPics(g, b.label) < secPics(g, a.label) ? -1 : secPics(g, b.label) > secPics(g, a.label) ? 1 : a.parent.localeCompare(b.parent));
  const ms = mainsOf(g);
  const ownSubs = (id: string) => subsOf(g).filter((b) => b.parent === id).length;
  return (
    <div className="flex max-w-[1400px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/packs" className="chip">← {L("الأقسام")}</Link>
        <h1 className="text-[24px] font-bold text-navy-900">{L(g)}</h1>
      </div>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label={L("مجالات فرعية")} value={s.subs} />
        <Tile label={L("صور مرجعية")} value={s.pics} />
        <Tile label={L("مجالات فرعية فيها صور")} value={s.covered} sub={`${L("من")} ${n(s.subs)} (${n(pct(s.covered, s.subs))}%)`} />
        <Tile label={L("تخطيطات")} value={s.layouts} />
        <Tile label={L("فيديوهات")} value={s.videos} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold text-navy-900">{L("المجالات الفرعية: صورها الخاصة")}</h2>
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead className="bg-tint text-navy-900">
              <tr>
                <th className="p-2.5 text-start font-semibold">{L("المجال الفرعي")}</th>
                <th className="p-2.5 text-start font-semibold">{L("مجاله الرئيسي")}</th>
                <th className={th}>{L("بوست")}</th><th className={th}>{L("كاروسيل")}</th><th className={th}>{L("ستوري")}</th>
                <th className={th}>{L("المجموع")}</th><th className="p-2.5 text-start font-semibold">{L("المصدر")}</th><th className={th}>{L("عملاء")}</th>
              </tr>
            </thead>
            <tbody>
              {bs.map((b) => {
                const r = buttonRefs(g, b.label), src = sourceOf(b);
                return (
                  <tr key={b.label} className="border-t border-line">
                    <td className="p-2.5 font-semibold text-navy-900">{L(b.label)}</td>
                    <td className="p-2.5 text-subtle">{L(mainOf(b.parent)?.label ?? b.parent)}</td>
                    <td className="p-2.5 text-center font-latin">{n(r.post)}</td><td className="p-2.5 text-center font-latin">{n(r.carousel)}</td><td className="p-2.5 text-center font-latin">{n(r.story)}</td>
                    <td className="p-2.5 text-center font-latin font-bold text-navy-900">{n(picsOf(r))}</td>
                    <td className="p-2.5"><span className={`rounded px-1.5 py-0.5 text-[12px] ${srcTone[src]}`}>{L(srcLabel[src])}</span></td>
                    <td className="p-2.5 text-center font-latin">{n(byBtn[b.label] ?? 0)}</td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-line bg-tint font-bold text-navy-900">
                <td className="p-2.5" colSpan={2}>{L("المجموع")}</td>
                {(["post", "carousel", "story"] as const).map((k) => <td key={k} className="p-2.5 text-center font-latin">{n(sum(bs.map((b) => buttonRefs(g, b.label)[k])))}</td>)}
                <td className="p-2.5 text-center font-latin">{n(s.pics)}</td><td className="p-2.5" />
                <td className="p-2.5 text-center font-latin">{n(sum(bs.map((b) => byBtn[b.label] ?? 0)))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-[17px] font-bold text-navy-900">{L("المجالات الرئيسية في هذا القسم (فيديوهات وتخطيطات مشتركة)")}</h2>
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-[13.5px]">
            <thead className="bg-tint text-navy-900">
              <tr>
                <th className="p-2.5 text-start font-semibold">{L("المجال الرئيسي")}</th>
                <th className={th}>{L("مجالات فرعية")}</th>
                {VIDEO.map((v) => <th key={v.k} className={th}>{L(v.label)}</th>)}
                <th className={th}>{L("تخطيطات")}</th><th className={th}>{L("عملاء")}</th>
              </tr>
            </thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="p-2.5 font-semibold text-navy-900">{L(m.label)}</td>
                  <td className="p-2.5 text-center font-latin">{n(ownSubs(m.id))}</td>
                  {VIDEO.map((v) => <td key={v.k} className="p-2.5 text-center font-latin">{n(vOf(v.k, m.id))}</td>)}
                  <td className="p-2.5 text-center font-latin">{n(layoutsOf(m.id))}</td>
                  <td className="p-2.5 text-center font-latin">{n(byMain[m.id] ?? 0)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-line bg-tint font-bold text-navy-900">
                <td className="p-2.5">{L("المجموع")}</td>
                <td className="p-2.5 text-center font-latin">{n(s.subs)}</td>
                {VIDEO.map((v) => <td key={v.k} className="p-2.5 text-center font-latin">{n(sum(ms.map((m) => vOf(v.k, m.id))))}</td>)}
                <td className="p-2.5 text-center font-latin">{n(s.layouts)}</td>
                <td className="p-2.5 text-center font-latin">{n(s.customers)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <ul className="flex flex-col gap-1 text-[13px] text-subtle">
        <li>{L("الصور تنعدّ من ملفات المشروع نفسها قبل كل بناء، فالرقم دايماً هو الموجود فعلاً.")}</li>
        <li>{L("المجال الفرعي اللي ما له صور خاصة يستعير من مجاله الرئيسي أو من قسمه إذا كانت عندهم صور، وإلا يصمم من الكود بدون مراجع.")}</li>
        <li>{L("الفيديوهات تنرفع من «مكتبة الأساليب» وتنحسب على المجال الرئيسي.")} <Link href="/admin/templates" className="text-navy-800 underline">{L("افتح مكتبة الأساليب")}</Link></li>
      </ul>
    </div>
  );
}
