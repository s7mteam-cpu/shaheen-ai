"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { QFPS, qIntro, qOutro, type QuranSpec } from "@/remotion/quran";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const G = 82;
const ROW = 36;

/** Timeline of the Quran video, same design as the montage studio (starts at the right): the title, one block per ayah (its recitation length) and the closing. Click a block to jump there; press the ruler and drag to scrub. */
export function QuranTimeline({ spec, player, total }: { spec: QuranSpec; player: React.RefObject<PlayerRef | null>; total: number }) {
  const [zoom, setZoom] = useState(18);
  const [head, setHead] = useState(0);
  const [th, setTh] = useState(150);
  const W = Math.max(280, Math.round(total * zoom));
  const x = (s: number) => s * zoom;
  const scroller = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const lineEl = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = scroller.current; if (s) s.scrollLeft = s.scrollWidth; }, []);
  useEffect(() => {
    let raf = 0; let last = -99;
    const tick = () => {
      const f = player.current?.getCurrentFrame?.();
      if (typeof f === "number") {
        if (lineEl.current) lineEl.current.style.right = `${G + x(f / QFPS)}px`;
        if (Math.abs(f - last) >= 5) { last = f; setHead(f); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, zoom]);
  const seek = (sec: number) => player.current?.seekTo(Math.round(Math.max(0, Math.min(total - 0.05, sec)) * QFPS));
  const scrub = useRef(false);
  const secAt = (cx: number) => { const r = lane.current?.getBoundingClientRect(); return r ? (r.right - cx) / zoom : 0; };
  const rz = useRef<{ y: number; h: number } | null>(null);

  const blocks: { start: number; dur: number; label: string }[] = [];
  let at = qIntro;
  for (const a of spec.ayahs) { blocks.push({ start: at, dur: a.dur, label: a.n > 0 ? `﴿${a.n}﴾` : "﷽" }); at += a.dur + spec.gap; }
  const ticks: number[] = []; const step = total > 90 ? 10 : total > 30 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);
  const bar = "absolute top-1 overflow-hidden whitespace-nowrap rounded-md px-2 text-[11px] font-semibold leading-[26px] text-white";
  const row = (name: string, node: React.ReactNode) => (
    <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
      <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{name}</span>
      <div className="absolute top-0 h-full" style={{ right: G, width: W }}>{node}</div>
    </div>
  );
  return (
    <div dir="rtl" className="relative w-full border-t border-[var(--st-line)] bg-[var(--st-tl)]">
      <div onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rz.current = { y: e.clientY, h: th }; }} onPointerMove={(e) => { const r = rz.current; if (r) setTh(Math.max(110, Math.min(window.innerHeight * 0.6, r.h + (r.y - e.clientY)))); }} onPointerUp={() => { rz.current = null; }} onPointerCancel={() => { rz.current = null; }}
        role="separator" aria-label={L("تغيير حجم الخط الزمني")} className="absolute inset-x-0 -top-1 z-30 flex h-2 cursor-ns-resize items-center justify-center" style={{ touchAction: "none" }}>
        <span className="h-1 w-10 rounded-full bg-[var(--st-line)]" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[12px] text-[var(--st-muted)]">
          <button type="button" className="rounded-lg bg-[var(--st-gold)] px-3 py-1 text-[12px] font-bold text-[var(--st-bg)]" onClick={() => { const p = player.current; if (!p) return; if (p.isPlaying()) p.pause(); else p.play(); }}>▶ / ❚❚</button>
          <span className="font-bold text-[var(--st-text)]">{L("الخط الزمني")}</span>
          <span className="tabular-nums" dir="ltr">{fmt(head / QFPS)} / {fmt(total)}</span>
        </div>
        <label className="flex items-center justify-center gap-2 text-[12px] text-[var(--st-muted)]">{L("تكبير")}<input type="range" min={8} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-[#C9A45C]" aria-label={L("تكبير")} /></label>
        <p className="text-end text-[11px] text-[var(--st-muted)]">{L("اضغط أي آية للانتقال لها.")}</p>
      </div>
      <div ref={scroller} dir="ltr" className="overflow-auto px-2 pb-2" style={{ height: th - 44 }}>
        <div dir="rtl" className="relative select-none" style={{ width: W + G + 12, marginLeft: "auto" }}>
          <div className="relative h-6">
            <span className="absolute right-0 top-1 text-[10px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{L("الزمن")}</span>
            <div ref={lane} onPointerDown={(e) => { scrub.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); player.current?.pause(); seek(secAt(e.clientX)); }} onPointerMove={(e) => { if (scrub.current) seek(secAt(e.clientX)); }} onPointerUp={() => { scrub.current = false; }} onPointerCancel={() => { scrub.current = false; }}
              className="absolute top-0 h-6 cursor-pointer" style={{ right: G, width: W, touchAction: "none" }}>
              {ticks.map((t) => <span key={t} className="absolute top-1 text-[10px] text-[var(--st-muted)]" style={{ right: x(t) }}>{fmt(t)}</span>)}
            </div>
          </div>
          {row(`📖 ${L("الآيات")}`, <>
            <div onClick={() => seek(0.05)} className={`${bar} cursor-pointer bg-[#334155]`} style={{ right: 0, width: x(qIntro), height: ROW - 8 }}>{L("العنوان")}</div>
            {blocks.map((b, i) => <div key={i} onClick={() => seek(b.start + 0.05)} className={`${bar} cursor-pointer border border-white/30 bg-[#047857]`} style={{ right: x(b.start), width: Math.max(18, x(b.dur)), height: ROW - 8 }}>{b.label}</div>)}
            <div className={`${bar} bg-[#334155]`} style={{ right: x(total - qOutro), width: x(qOutro), height: ROW - 8 }}>{L("الختام")}</div>
          </>)}
          {row(`🎙️ ${L("التلاوة")}`, <div className={`${bar} bg-[#0f8b8d]`} style={{ right: x(qIntro), width: Math.max(0, x(total - qIntro - qOutro)), height: ROW - 8 }}>{spec.reciterName}</div>)}
          {spec.bg && row(`🌄 ${L("الخلفية")}`, <div className={`${bar} bg-[#1D4ED8]`} style={{ right: 0, width: x(total), height: ROW - 8 }}>{spec.bg.kind === "video" ? L("فيديو الخلفية") : L("صورة الخلفية")}</div>)}
          <div ref={lineEl} className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500" style={{ right: G }}>
            <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
