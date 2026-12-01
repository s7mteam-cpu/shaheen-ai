"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const G = 82; // width of the row-name column (on the right)
const ROW = 36;

function LaneRow({ name, children, W }: { name: string; children: React.ReactNode; W: number }) {
  return (
    <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
      <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{name}</span>
      <div className="absolute top-0 h-full" style={{ right: G, width: W }}>{children}</div>
    </div>
  );
}

/** Timeline of the creative montage, same design as the montage studio: starts at the right. The video, its graphics pieces (click one to edit it), the caption words (click one to fix it) and the sound rows; press the ruler and drag to scrub. */
export function FxTimeline({ total, t, playing, onToggle, onSeek, pages, idx, words, hasMusic, hasSfx, hasMatte, onWord, edits }: {
  total: number; t: number; playing: boolean; onToggle: () => void; onSeek: (sec: number) => void;
  pages: { a: number; b: number }[]; idx: number; words: { t: string; s: number; e?: number }[]; hasMusic: boolean; hasSfx: boolean; hasMatte: boolean;
  onWord: (i: number) => void; edits: Record<number, number>;
}) {
  const [zoom, setZoom] = useState(20);
  const [th, setTh] = useState(170);
  const W = Math.max(280, Math.round(total * zoom));
  const x = (s: number) => s * zoom;
  const ticks: number[] = []; const step = total > 60 ? 10 : total > 25 ? 5 : 2;
  for (let s = 0; s <= total; s += step) ticks.push(s);
  const scroller = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = scroller.current; if (s) s.scrollLeft = s.scrollWidth; }, []);

  const scrub = useRef(false);
  const secAt = (cx: number) => { const r = lane.current?.getBoundingClientRect(); return r ? (r.right - cx) / zoom : 0; };
  function sDown(e: React.PointerEvent) { scrub.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); onSeek(secAt(e.clientX)); }
  function sMove(e: React.PointerEvent) { if (scrub.current) onSeek(secAt(e.clientX)); }
  function sUp() { scrub.current = false; }
  const rz = useRef<{ y: number; h: number } | null>(null);
  function rzDown(e: React.PointerEvent) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rz.current = { y: e.clientY, h: th }; }
  function rzMove(e: React.PointerEvent) { const r = rz.current; if (!r) return; setTh(Math.max(110, Math.min(window.innerHeight * 0.6, r.h + (r.y - e.clientY)))); }
  function rzUp() { rz.current = null; }

  const bar = "absolute top-1 overflow-hidden whitespace-nowrap rounded-md px-2 text-[11px] font-semibold leading-[26px] text-white";

  return (
    <div dir="rtl" className="relative w-full border-t border-[var(--st-line)] bg-[var(--st-tl)]">
      <div onPointerDown={rzDown} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} role="separator" aria-label={L("تغيير حجم الخط الزمني")} className="absolute inset-x-0 -top-1 z-30 flex h-2 cursor-ns-resize items-center justify-center" style={{ touchAction: "none" }}>
        <span className="h-1 w-10 rounded-full bg-[var(--st-line)]" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[12px] text-[var(--st-muted)]">
          <button type="button" onClick={onToggle} className="rounded-lg bg-[var(--st-gold)] px-3 py-1 text-[12px] font-bold text-[var(--st-bg)]">{playing ? "❚❚" : "▶"}</button>
          <span className="font-bold text-[var(--st-text)]">{L("الخط الزمني")}</span>
          <span className="tabular-nums" dir="ltr">{fmt(t)} / {fmt(total)}</span>
        </div>
        <label className="flex items-center justify-center gap-2 text-[12px] text-[var(--st-muted)]">{L("تكبير")}<input type="range" min={8} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-[#C9A45C]" aria-label={L("تكبير")} /></label>
        <p className="text-end text-[11px] text-[var(--st-muted)]">{L("اضغط مقطع الرسوم لتعدّله، وأي كلمة لتصحّحها.")}</p>
      </div>
      <div ref={scroller} dir="ltr" className="overflow-auto px-2 pb-2" style={{ height: th - 44 }}>
        <div dir="rtl" className="relative select-none" style={{ width: W + G + 12, marginLeft: "auto" }}>
          <div className="relative h-6">
            <span className="absolute right-0 top-1 text-[10px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{L("الزمن")}</span>
            <div ref={lane} onPointerDown={sDown} onPointerMove={sMove} onPointerUp={sUp} onPointerCancel={sUp} className="absolute top-0 h-6 cursor-pointer" style={{ right: G, width: W, touchAction: "none" }}>
              {ticks.map((s) => <span key={s} className="absolute top-1 text-[10px] text-[var(--st-muted)]" style={{ right: x(s) }}>{fmt(s)}</span>)}
            </div>
          </div>
          <LaneRow W={W} name={`🎬 ${L("الفيديو")}`}><div className={`${bar} bg-[#1D4ED8]`} style={{ right: 0, width: x(total), height: ROW - 8 }}>{L("فيديوك")}</div></LaneRow>
          <LaneRow W={W} name={`✨ ${L("الرسوم")}`}>
            {pages.map((p, i) => (
              <div key={i} onClick={() => onSeek(p.a + 0.05)} className={`${bar} cursor-pointer border-2 ${i === idx ? "border-[#C9A45C] bg-[#6D28D9]" : "border-white/30 bg-[#4C1D95]"}`} style={{ right: x(p.a), width: Math.max(16, x(p.b - p.a)), height: ROW - 8 }}>
                {L("مقطع")} {i + 1}{edits[i] ? ` · ✎${edits[i]}` : ""}
              </div>
            ))}
          </LaneRow>
          {hasMatte && <LaneRow W={W} name={`🧍 ${L("المتحدث")}`}><div className={`${bar} bg-[#334155]`} style={{ right: 0, width: x(total), height: ROW - 8 }}>{L("قصّ الخلفية")}</div></LaneRow>}
          {words.length > 0 && <LaneRow W={W} name={`💬 ${L("الترجمة")}`}>
            {words.map((w, i) => <div key={i} onClick={() => onWord(i)} className={`${bar} cursor-pointer bg-[#0f8b8d] !px-1`} style={{ right: x(w.s), width: Math.max(10, x((w.e ?? w.s + 0.3) - w.s) - 1), height: ROW - 8 }} title={w.t}>{w.t}</div>)}
          </LaneRow>}
          {hasSfx && <LaneRow W={W} name={`🔊 ${L("المؤثرات")}`}><div className={`${bar} bg-[#be123c]`} style={{ right: 0, width: x(total), height: ROW - 8 }}>{L("المؤثرات")}</div></LaneRow>}
          {hasMusic && <LaneRow W={W} name={`🎵 ${L("الموسيقى")}`}><div className={`${bar} bg-[#047857]`} style={{ right: 0, width: x(total), height: ROW - 8 }}>{L("الموسيقى")}</div></LaneRow>}
          <div className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500" style={{ right: G + x(t) }}>
            <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
