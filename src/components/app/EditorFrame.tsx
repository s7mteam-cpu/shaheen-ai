"use client";
import Link from "next/link";
import { L } from "@/lib/i18n/ui";

/** Full-screen editor shell (like CapCut): the site's header and menu are covered, a slim top bar has the title and a close button, everything else is the editor. fill = the children fill the height (they scroll inside); otherwise the body scrolls. */
export function EditorFrame({ title, children, fill = false }: { title: string; children: React.ReactNode; fill?: boolean }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#f3f4f7]">
      <div className="flex shrink-0 items-center justify-between border-b border-line bg-white px-4 py-2">
        <h1 className="text-[15px] font-bold text-navy-900">{title}</h1>
        <Link href="/app/works" className="rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-navy-900 hover:bg-tint">✕ {L("إغلاق")}</Link>
      </div>
      <div className={fill ? "flex min-h-0 flex-1 flex-col p-3" : "min-h-0 flex-1 overflow-auto p-3"}>{children}</div>
    </div>
  );
}
