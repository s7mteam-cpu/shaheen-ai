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

/**
 * (327) the timeline as a card. On a laptop: always open, under its title. On a phone it starts folded into a slim bar
 * (🎞️ الخط الزمني ▲ · a gold progress line he can tap to jump · the time), so the video gets the room; a tap opens the full
 * timeline with «إخفاء ▼» to fold it again.
 */
export function TimelineCard({ open, onOpen, onClose, t, total, onSeek, hint, children }: { open: boolean; onOpen: () => void; onClose: () => void; t?: number; total?: number; onSeek?: (s: number) => void; hint?: string; children: React.ReactNode }) {
  const pct = total ? Math.min(100, Math.max(0, ((t ?? 0) / total) * 100)) : 0;
  const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  return (
    <div className="shrink-0">
      {!open && (
        <div className="px-2.5 pb-1.5 pt-1 lg:hidden">
          <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpen(); }} aria-label={L("افتح الخط الزمني")}
            className="flex h-[40px] cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--st-gold)]/40 bg-[var(--st-panel)] px-3 shadow-md">
            <span className="shrink-0 text-[11.5px] font-black text-[var(--st-gold)]">🎞️ {L("الخط الزمني")} ▲</span>
            {total ? <>
              <div dir="ltr" className="relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/10"
                onClick={(e) => { e.stopPropagation(); if (!onSeek) return; const r = e.currentTarget.getBoundingClientRect(); onSeek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * total); }}>
                <div className="h-full rounded-full bg-[var(--st-gold)]" style={{ width: `${pct}%` }} />
              </div>
              <span className="shrink-0 text-[10.5px] font-bold tabular-nums text-[var(--st-muted)]">{mmss(t ?? 0)} / {mmss(total)}</span>
            </> : <span className="flex-1" />}
          </div>
        </div>
      )}
      <div className={open ? "" : "max-lg:hidden"}>
        <div className="flex items-center gap-3 border-t border-[var(--st-line)] bg-[var(--st-panel)] px-4 py-1.5 text-[11.5px]">
          <span className="font-black text-[var(--st-gold)]">🎞️ {L("الخط الزمني")}</span>
          <span className="truncate text-[var(--st-muted)] max-lg:hidden">{hint ?? L("اضغط على أي مقطع أو طبقة لتعديله فوراً")}</span>
          <button type="button" onClick={onClose} className="ms-auto rounded-full border border-[var(--st-line)] px-2.5 py-0.5 text-[11px] font-black text-[var(--st-gold)] lg:hidden">{L("إخفاء")} ▼</button>
        </div>
        <div className="max-lg:max-h-[38dvh] max-lg:overflow-y-auto">{children}</div>
      </div>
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
