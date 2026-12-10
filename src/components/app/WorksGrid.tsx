"use client";
import { L, LT } from "@/lib/i18n/ui";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { WorkCard, type Work } from "@/components/app/WorkCard";
import { Icon } from "@/components/Icon";

/**
 * His works, on the home page and in «أعمالي».
 * Each card can delete itself (302); «☑️ حدّد» (321) lets him tick several and delete them together (asks first).
 * search = the search box («أعمالي» only); grid = the grid classes of the page it sits on.
 */
export function WorksGrid({ works, search = true, grid }: { works: Work[]; search?: boolean; grid?: string }) {
  const [list, setList] = useState(works);
  const [q, setQ] = useState("");
  const [picking, setPicking] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const del = (id: string) => setList((l) => l.filter((w) => w.id !== id));
  const shown = list.filter((w) => !q || (w.title ?? "").includes(q) || w.toolName.includes(q));
  const pickable = shown.filter((w) => w.status !== "queued" && w.status !== "running");
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stop = () => { setPicking(false); setSel(new Set()); setSure(false); };
  async function removeMany() {
    setBusy(true); setMsg("");
    const r = await fetch("/api/jobs/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: [...sel] }) }).then((x) => x.json()).catch(() => null);
    setBusy(false); setSure(false);
    const gone: string[] = Array.isArray(r?.deleted) ? r.deleted : [];
    if (!gone.length) { setMsg(L("ما قدرنا نحذفهم الحين. جرّب مرة ثانية.")); return; }
    setList((l) => l.filter((w) => !gone.includes(w.id)));
    setMsg(LT(`انحذف ${gone.length} عمل.`, `${gone.length} deleted.`) + (r?.busy ? ` ${L("في أعمال لسا قيد التجهيز ما انحذفت.")}` : ""));
    stop(); router.refresh();
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {search && <>
          <label className="sr-only" htmlFor="q">{L("ابحث في أعمالك")}</label>
          <div className="relative w-full sm:max-w-sm">
            <Icon name="search" size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ابحث في أعمالك")} className="field bg-white ps-10" />
          </div>
        </>}
        {pickable.length > 0 && !picking && <button type="button" onClick={() => { setPicking(true); setMsg(""); }} className="btn btn-outline px-4 py-2 text-[14px]">☑️ {L("حدّد واحذف")}</button>}
        {picking && <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-tint p-2">
          <span className="px-1 text-[14px] font-bold">{LT(`محدد: ${sel.size}`, `Selected: ${sel.size}`)}</span>
          <button type="button" onClick={() => setSel(sel.size === pickable.length ? new Set() : new Set(pickable.map((w) => w.id)))} className="chip">{sel.size === pickable.length ? L("إلغاء تحديد الكل") : L("حدّد الكل")}</button>
          {!sure && <button type="button" disabled={!sel.size} onClick={() => setSure(true)} className="rounded-full bg-red-600 px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50">🗑️ {L("احذف المحدد")}</button>}
          {sure && <>
            <span className="text-[13px] font-bold text-red-700">{LT(`حذف ${sel.size} عمل نهائياً؟`, `Delete ${sel.size} for good?`)}</span>
            <button type="button" disabled={busy} onClick={removeMany} className="rounded-full bg-red-600 px-4 py-2 text-[13px] font-bold text-white disabled:opacity-60">{busy ? L("جاري الحذف...") : L("إي، احذف")}</button>
            <button type="button" disabled={busy} onClick={() => setSure(false)} className="chip">{L("لا")}</button>
          </>}
          <button type="button" disabled={busy} onClick={stop} className="chip">{L("إلغاء")}</button>
        </div>}
      </div>
      {msg && <p role="status" className="rounded-xl bg-tint px-3 py-2 text-[14px]">{msg}</p>}
      {shown.length ? (
        <div className={grid ?? "grid grid-cols-1 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))] sm:gap-4"}>{shown.map((w) => <WorkCard key={w.id} w={w} onDelete={del} pick={{ on: picking, picked: sel.has(w.id), toggle: () => toggle(w.id) }} />)}</div>
      ) : <p className="rounded-2xl border-[1.5px] border-dashed border-field bg-white p-10 text-center text-subtle">{L("ما فيه أعمال هنا.")}</p>}
    </>
  );
}
