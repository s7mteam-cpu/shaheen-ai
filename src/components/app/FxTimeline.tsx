"use client";
import { L } from "@/lib/i18n/ui";
import { useState } from "react";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** CapCut-style dock for the creative montage: the video, its graphics pieces (click one to edit it), the caption words (click one to fix it) and the sound rows. */
export function FxTimeline({ total, t, playing, onToggle, onSeek, pages, idx, words, hasMusic, hasSfx, hasMatte, onWord, edits }: {
  total: number; t: number; playing: boolean; onToggle: () => void; onSeek: (sec: number) => void;
  pages: { a: number; b: number }[]; idx: number; words: { t: string; s: number; e?: number }[]; hasMusic: boolean; hasSfx: boolean; hasMatte: boolean;
  onWord: (i: number) => void; edits: Record<number, number>;
}) {
  const [open, setOpen] = useState(true);
  const [zoom, setZoom] = useState(20);
  const W = Math.max(280, Math.round(total * zoom));
  const x = (s: number) => s * zoom;
  const ticks: number[] = []; const step = total > 60 ? 10 : total > 25 ? 5 : 2;
  for (let s = 0; s <= total; s += step) ticks.push(s);
  const row = "relative h-9 border-t border-line/60";
  const bar = "absolute top-1 h-7 overflow-hidden whitespace-nowrap rounded-md px-2 text-[11px] leading-7";
  return (
    <div dir="ltr" className="sticky bottom-0 z-40 mt-4 w-full rounded-2xl border border-line bg-white p-3 shadow-xl">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-subtle">
        <button type="button" onClick={onToggle} className="rounded-lg bg-navy-800 px-3 py-1.5 text-[13px] font-semibold text-white">{playing ? "❚❚" : "▶"}</button>
        <button type="button" onClick={() => setOpen(!open)} className="font-semibold text-navy-900" aria-expanded={open}>{open ? "▾" : "▸"} {L("الخط الزمني")}</button>
        <span className="tabular-nums">{fmt(t)} / {fmt(total)}</span>
        <label className="ms-auto flex items-center gap-2">{L("تكبير")}<input type="range" min={8} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 accent-navy-700" aria-label={L("تكبير")} /></label>
      </div>
      {open && <div className="max-h-[26vh] overflow-auto pb-1">
        <div className="relative select-none" style={{ width: W }}>
          <div className="relative h-5 cursor-pointer" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek((e.clientX - r.left) / zoom); }}>
            {ticks.map((s) => <span key={s} className="absolute top-0 text-[10px] text-subtle" style={{ left: x(s) }}>{fmt(s)}</span>)}
          </div>
          <div className={row}><div className={`${bar} bg-navy-700/15 text-navy-900`} style={{ left: 0, width: x(total) }}>🎬 {L("الفيديو")}</div></div>
          <div className={row} title={L("الرسوم")}>
            {pages.map((p, i) => (
              <div key={i} onClick={() => onSeek(p.a + 0.05)} className={`${bar} cursor-pointer border ${i === idx ? "border-navy-900 bg-gold-400 text-navy-900 ring-2 ring-gold-500" : "border-white/70 bg-amber-200 text-amber-950"}`} style={{ left: x(p.a), width: Math.max(16, x(p.b - p.a)) }}>
                ✨ {L("مقطع")} {i + 1}{edits[i] ? ` · ✎${edits[i]}` : ""}
              </div>
            ))}
          </div>
          {hasMatte && <div className={row}><div className={`${bar} bg-violet-200 text-violet-900`} style={{ left: 0, width: x(total) }}>🧍 {L("المتحدث (قصّ الخلفية)")}</div></div>}
          {words.length > 0 && <div className={row} title={L("الترجمة")}>
            {words.map((w, i) => <div key={i} onClick={() => onWord(i)} className={`${bar} cursor-pointer bg-emerald-200 px-1 text-emerald-950`} style={{ left: x(w.s), width: Math.max(10, x((w.e ?? w.s + 0.3) - w.s) - 1) }} title={w.t}>{w.t}</div>)}
          </div>}
          {hasSfx && <div className={row}><div className={`${bar} bg-rose-200 text-rose-900`} style={{ left: 0, width: x(total) }}>🔊 {L("المؤثرات")}</div></div>}
          {hasMusic && <div className={row}><div className={`${bar} bg-sky-200 text-sky-900`} style={{ left: 0, width: x(total) }}>🎵 {L("الموسيقى")}</div></div>}
          <div className="pointer-events-none absolute top-0 h-full w-px bg-red-500" style={{ left: x(t) }} />
        </div>
      </div>}
      {open && <p className="mt-1 text-[12px] text-subtle" dir="rtl">{L("اضغط المسطرة للتنقل، ومقطع الرسوم لتحديده وتعديله، وأي كلمة بالترجمة لتصحيحها.")}</p>}
    </div>
  );
}
