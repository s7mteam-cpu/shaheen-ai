"use client";
import { moreMatches, allFields } from "@/design/industrySearch";
import { useState } from "react";
import { L } from "@/lib/i18n/ui";
import { DIcon } from "@/design/icons";
import { INDUSTRIES, industryById } from "@/design/industries";
import { packById } from "@/remotion/packs";

/** the searchable field list (type a few letters of your profession, or scroll by group) */
export function IndustryList({ onPickCustom }: { value?: string; onPick?: (id: string) => void; onPickCustom: (text: string, parent: string) => void }) {
  const [q, setQ] = useState("");
  const t = q.trim();
  const items = t ? moreMatches(t) : allFields();
  const groups = [...new Set(items.map((f) => industryById(f.parent)?.group ?? "أخرى"))];
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("اكتب مجالك…")} className="field py-2" aria-label={L("اكتب مجالك")} />
      <div className="flex max-h-[260px] flex-col gap-3 overflow-y-auto">
        {groups.map((g) => (
          <div key={g} className="flex flex-col gap-1.5">
            {!t && <span className="text-[13px] font-semibold text-subtle">{L(g)}</span>}
            <div className="flex flex-wrap gap-2">
              {items.filter((f) => (industryById(f.parent)?.group ?? "أخرى") === g).map((f) => <button key={f.label} type="button" onClick={() => onPickCustom(f.label, f.parent)} className="chip">{L(f.label)}</button>)}
            </div>
          </div>
        ))}
        {t && <button type="button" onClick={() => onPickCustom(t.slice(0, 60), "other")} className="btn btn-outline self-start px-4 py-2 text-[14px]">{L("استخدم")}: «{t.slice(0, 60)}»</button>}
      </div>
    </div>
  );
}

/** «مجالك»: the same field list as the post designer. Each field brings its own pack of scenes and looks. */
export function IndustryPicker({ value, onChange, hint, title = true, optional = false, initialLabel = "" }: { value: string; onChange: (id: string) => void; hint?: string; title?: boolean; optional?: boolean; initialLabel?: string }) {
  const ind = industryById(value);
  const [own, setOwn] = useState(initialLabel); // the name the customer chose or typed, shown instead of the nearest main field
  const [open, setOpen] = useState(!ind && !optional); // optional: starts as one button, the long list opens on demand
  const pack = packById(ind?.id);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        {title ? <span className="font-semibold">{L("مجالك")}</span> : <span />}
        {ind && !open && <button type="button" onClick={() => setOpen(true)} className="text-[14px] text-navy-700 underline">{L("تغيير")}</button>}
      </div>
      {!ind && !open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-outline self-start px-4 py-2.5 text-[15px]">🏷️ {L("اختر مجالك (اختياري)")}</button>
      ) : ind && !open ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-tint px-4 py-3">
          <DIcon name={ind.icon} size={22} color="#0B2A4A" /><span className="font-semibold text-navy-900">{own || L(ind.label)}</span>
          {pack && <span className="ms-auto text-[13px] text-subtle">{L("حزمة")} v{pack.version} · {pack.signature.length} {L("مشاهد خاصة")} · {pack.recipes.length} {L("فيديوهات جاهزة")}</span>}
        </div>
      ) : (
        <IndustryList onPickCustom={(text, parent) => { setOwn(text); onChange(parent); setOpen(false); }} />
      )}
      {hint && <span className="text-[13px] text-subtle">{L(hint)}</span>}
    </div>
  );
}
