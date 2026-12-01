"use client";
import Link from "next/link";
import { L } from "@/lib/i18n/ui";

/** Full-screen editor shell (like CapCut): the site's header and menu are covered, a slim top bar has the title, a close button and (optionally) the main action, everything else is the editor. fill = the children fill the height (they scroll inside); otherwise the body scrolls. dark = the always-dark studio look. */
export function EditorFrame({ title, children, fill = false, dark = false, actions }: { title: string; children: React.ReactNode; fill?: boolean; dark?: boolean; actions?: React.ReactNode }) {
  return (
    <div className={`fixed inset-0 z-[60] flex flex-col ${dark ? "studio bg-[var(--st-bg)]" : "bg-[#f3f4f7]"}`}>
      <div className={`flex shrink-0 items-center justify-between gap-3 border-b ${dark ? "h-14 border-[var(--st-line)] bg-[var(--st-head)] px-[18px]" : "border-line bg-white px-4 py-2"}`}>
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/app/works" className={`shrink-0 rounded-lg border px-3 py-1.5 text-[13px] font-semibold ${dark ? "border-[var(--st-line)] bg-[var(--st-card)] text-[var(--st-text)] hover:opacity-80" : "border-line text-navy-900 hover:bg-tint"}`}>✕ {L("إغلاق")}</Link>
          <h1 className={`truncate text-[15px] font-bold ${dark ? "text-[var(--st-gold)]" : "text-navy-900"}`}>{title}</h1>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className={fill ? `flex min-h-0 flex-1 flex-col ${dark ? "" : "p-3"}` : `min-h-0 flex-1 overflow-auto ${dark ? "" : "p-3"}`}>{children}</div>
    </div>
  );
}
