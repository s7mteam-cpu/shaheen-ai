"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { L } from "@/lib/i18n/ui";

/**
 * Full-screen editor shell (like CapCut): the editor fills the screen under Shaheen's own top bar.
 * dark = the studio look: close, the studio name and the main action sit INSIDE the site header (next to the logo, balance, day/night and notifications), so there is one bar, not two.
 * Without that header (demo pages) the editor draws its own slim bar. fill = the children fill the height; otherwise the body scrolls.
 */
export function EditorFrame({ title, children, fill = false, dark = false, bare = false, actions }: { title: string; children: React.ReactNode; fill?: boolean; dark?: boolean; bare?: boolean; actions?: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [top, setTop] = useState(0);
  useEffect(() => {
    if (!dark) return;
    const s = document.getElementById("studio-slot");
    const h = document.querySelector("header");
    setSlot(s);
    const measure = () => setTop(s && h ? Math.round(h.getBoundingClientRect().bottom) : 0);
    measure();
    window.addEventListener("resize", measure);
    const ro = h && typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (h) ro?.observe(h);
    return () => { window.removeEventListener("resize", measure); ro?.disconnect(); };
  }, [dark]);

  const inHeader = dark && !!slot;
  const closeCls = "shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10";
  return (
    <div className={`fixed inset-x-0 bottom-0 ${inHeader ? "z-[25]" : "z-[60]"} flex flex-col ${dark ? `studio ${bare ? "studio-compact" : ""} bg-[var(--st-bg)]` : "bg-[#f3f4f7]"}`} style={{ top: inHeader ? top : 0 }}>
      {inHeader && slot && createPortal(
        <>
          <Link href="/app/works" className={closeCls}>✕ {L("إغلاق")}</Link>
          <h1 className="truncate text-[14px] font-bold text-[#E5C787] max-md:hidden sm:text-[15px]">{title}</h1>
          {actions && <div className="ms-auto min-w-0 max-md:overflow-x-auto max-md:[scrollbar-width:none] md:shrink-0">{actions}</div>}
        </>, slot)}
      {!inHeader && (
        <div className={`flex shrink-0 items-center justify-between gap-3 border-b ${dark ? "h-14 border-[var(--st-line)] bg-[var(--st-head)] px-[18px]" : "border-line bg-white px-4 py-2"}`}>
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/app/works" className={dark ? "shrink-0 rounded-lg border border-[var(--st-line)] bg-[var(--st-card)] px-3 py-1.5 text-[13px] font-semibold text-[var(--st-text)] hover:opacity-80" : "shrink-0 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold text-navy-900 hover:bg-tint"}>✕ {L("إغلاق")}</Link>
            <h1 className={`truncate text-[15px] font-bold ${dark ? "text-[var(--st-gold)]" : "text-navy-900"}`}>{title}</h1>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      <div className={fill ? `flex min-h-0 flex-1 flex-col ${bare ? "" : "p-3"}` : `min-h-0 flex-1 overflow-auto ${bare ? "" : "p-3"}`}>{children}</div>
    </div>
  );
}
