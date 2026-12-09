"use client";
import { L } from "@/lib/i18n/ui";
import type { DColors } from "@/design/spec";

/** one look of the customer's colours, as a small card: the background, a title in the text colour, a line in the accent and a card in the card colour */
export function LookCard({ name, colors, on, onClick }: { name: string; colors: DColors; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!on} className={`flex w-[118px] shrink-0 flex-col gap-1.5 rounded-xl border p-1.5 text-start ${on ? "border-gold-500 ring-2 ring-gold-500/40" : "border-line"}`}>
      <span className="relative flex aspect-[4/5] w-full flex-col justify-end gap-1 overflow-hidden rounded-lg p-2" style={{ background: colors.bg }} aria-hidden>
        <span className="absolute end-2 top-2 h-5 w-9 rounded-md" style={{ background: colors.soft, border: `1px solid ${colors.accent}55` }} />
        <span className="text-[13px] font-extrabold leading-tight" style={{ color: colors.ink }}>{L("عنوان")} <span style={{ color: colors.accent }}>{L("مميز")}</span></span>
        <span className="h-1.5 w-10 rounded-full" style={{ background: colors.accent }} />
      </span>
      <span className="truncate text-[12px] font-semibold text-navy-900">{L(name)}</span>
    </button>
  );
}
