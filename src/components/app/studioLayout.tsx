"use client";
import { L } from "@/lib/i18n/ui";

/**
 * (327) One layout for every video studio, as the owner chose: the tools in FIVE groups on the rail, a line over the live
 * preview that says what can be done there, and a titled timeline across the whole width under it.
 */
export const GROUPS = {
  scenes: ["🎬", "المشاهد والنصوص"],
  brand: ["🎨", "الهوية والألوان"],
  audio: ["🎙️", "الصوت"],
  fx: ["✨", "المؤثرات والصور"],
  ai: ["🪄", "تعديل بالوصف"],
} as const;
export type Group = keyof typeof GROUPS;

/** the line over the live preview: what he can do there, and where the play head is */
export function StageHint({ text, tag }: { text?: string; tag?: string }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 text-[11.5px] max-lg:hidden">
      <span className="truncate font-bold text-[var(--st-gold)]">{L("المعاينة المباشرة")} • {text ?? L("اضغط أي عنصر بالفيديو لتعديله")}</span>
      {tag && <span className="shrink-0 rounded-full border border-[var(--st-line)] px-2.5 py-0.5 font-bold tabular-nums text-[var(--st-text)]">{tag}</span>}
    </div>
  );
}

/** the title bar over the timeline */
export function TimelineHead({ hint }: { hint?: string }) {
  return (
    <div className="flex items-center gap-3 border-t border-[var(--st-line)] bg-[var(--st-panel)] px-4 py-1.5 text-[11.5px]">
      <span className="font-black text-[var(--st-gold)]">🎞️ {L("الخط الزمني")}</span>
      <span className="truncate text-[var(--st-muted)] max-lg:hidden">{hint ?? L("اضغط على أي مقطع أو طبقة لتعديله فوراً")}</span>
    </div>
  );
}

/** inside a group with more than one tool: small tabs to move between them */
export function SubTabs<T extends string>({ items, value, onChange }: { items: readonly (readonly [T, string, string])[]; value: T; onChange: (v: T) => void }) {
  if (items.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`rounded-full border px-3 py-1.5 text-[12px] font-bold ${value === id ? "border-[var(--st-gold)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-[var(--st-line)] text-[var(--st-text)]"}`}>{ic} {L(lb)}</button>)}
    </div>
  );
}
