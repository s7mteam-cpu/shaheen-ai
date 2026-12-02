"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";

export type Trim = { start: number; end: number };

/** Drag helper: calls onMove(deltaSeconds) while the pointer is down. The timeline starts at the right, so dragging to the left moves LATER in time. */
function useDrag(pps: number, onMove: (dSec: number) => void, onEnd?: () => void) {
  const st = useRef<{ x: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); st.current = { x: e.clientX }; },
    onPointerMove: (e: React.PointerEvent) => { if (!st.current) return; const d = (st.current.x - e.clientX) / pps; st.current.x = e.clientX; onMove(d); },
    onPointerUp: () => { st.current = null; onEnd?.(); },
  };
}

const G = 82; // width of the row-name column (on the right)
const ROW = 34;

/**
 * The studio timeline (same design as the montage studio, starts at the right): ruler + video (with start/end handles) + scenes + voice + music + the customer's own sound (drag to move).
 */
export function FreeTimeline({ total, playhead, trim, onTrim, voice, music, own, onOwnMove, onSeek, disabled, beats }: {
  beats?: { text: string; start: number; end: number }[];
  total: number; playhead: number; trim: Trim; onTrim: (t: Trim) => void;
  voice: { at: number; dur: number } | null; music: boolean; own: { at: number; len: number; name: string } | null;
  onOwnMove: (at: number) => void; onSeek: (sec: number) => void; disabled?: boolean; compact?: boolean;
}) {
  const [zoom, setZoom] = useState(16); // pixels per second
  const [th, setTh] = useState(170);
  const pps = zoom;
  const W = Math.max(200, Math.round(total * pps));
  const tr = useRef(trim); tr.current = trim;
  const ownAt = useRef(own?.at ?? 0); ownAt.current = own?.at ?? 0;
  const MIN = 2;
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const dStart = useDrag(pps, (d) => onTrim({ start: clamp(tr.current.start + d, 0, tr.current.end - MIN), end: tr.current.end }));
  const dEnd = useDrag(pps, (d) => onTrim({ start: tr.current.start, end: clamp(tr.current.end + d, tr.current.start + MIN, total) }));
  const dOwn = useDrag(pps, (d) => own && onOwnMove(clamp(ownAt.current + d, 0, Math.max(0, total - 0.5))));
  const ticks: number[] = []; const step = total > 90 ? 10 : total > 30 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);
  const x = (s: number) => s * pps;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const scroller = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = scroller.current; if (s) s.scrollLeft = s.scrollWidth; }, []);

  const scrub = useRef(false);
  const secAt = (cx: number) => { const r = lane.current?.getBoundingClientRect(); return r ? clamp((r.right - cx) / pps, 0, total) : 0; };
  function sDown(e: React.PointerEvent) { scrub.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); onSeek(secAt(e.clientX)); }
  function sMove(e: React.PointerEvent) { if (scrub.current) onSeek(secAt(e.clientX)); }
  function sUp() { scrub.current = false; }
  const rz = useRef<{ y: number; h: number } | null>(null);
  function rzDown(e: React.PointerEvent) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rz.current = { y: e.clientY, h: th }; }
  function rzMove(e: React.PointerEvent) { const r = rz.current; if (!r) return; setTh(Math.max(110, Math.min(window.innerHeight * 0.6, r.h + (r.y - e.clientY)))); }
  function rzUp() { rz.current = null; }

  const bar = "absolute top-1 overflow-hidden whitespace-nowrap rounded-md px-2 text-[11px] font-semibold leading-[24px] text-white";
  const h = ROW - 8;
  return (
    <div dir="rtl" className="relative w-full border-t border-[var(--st-line)] bg-[var(--st-tl)]">
      <div onPointerDown={rzDown} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} role="separator" aria-label={L("تغيير حجم الخط الزمني")} className="absolute inset-x-0 -top-1 z-30 flex h-2 cursor-ns-resize items-center justify-center" style={{ touchAction: "none" }}>
        <span className="h-1 w-10 rounded-full bg-[var(--st-line)]" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[12px] text-[var(--st-muted)]">
          <span className="font-bold text-[var(--st-text)]">{L("الخط الزمني")}</span>
          <span className="tabular-nums" dir="ltr">{fmt(playhead)} / {fmt(total)}</span>
        </div>
        <label className="flex items-center justify-center gap-2 text-[12px] text-[var(--st-muted)]">{L("تكبير")}<input type="range" min={6} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-[#C9A45C]" aria-label={L("تكبير")} /></label>
        <p className="text-end text-[11px] text-[var(--st-muted)]">{L("المقطع")}: <span dir="ltr">{fmt(trim.start)} → {fmt(trim.end)} ({(trim.end - trim.start).toFixed(1)}s)</span></p>
      </div>
      <div ref={scroller} dir="ltr" className="overflow-auto px-2 pb-2" style={{ height: th - 44 }}>
        <div dir="rtl" className="relative select-none" style={{ width: W + G + 12, marginLeft: "auto" }}>
          <div className="relative h-6">
            <span className="absolute right-0 top-1 text-[10px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{L("الزمن")}</span>
            <div ref={lane} onPointerDown={sDown} onPointerMove={sMove} onPointerUp={sUp} onPointerCancel={sUp} className="absolute top-0 h-6 cursor-pointer" style={{ right: G, width: W, touchAction: "none" }}>
              {ticks.map((t) => <span key={t} className="absolute top-1 text-[10px] text-[var(--st-muted)]" style={{ right: x(t) }}>{fmt(t)}</span>)}
            </div>
          </div>
          <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }} title={L("الفيديو")}>
            <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎬 {L("الفيديو")}</span>
            <div className="absolute top-0 h-full" style={{ right: G, width: W }}>
              <div className={`${bar} bg-[#1D4ED8]/35`} style={{ right: 0, width: x(total), height: h }} />
              <div className="absolute top-1 rounded-md bg-[#1D4ED8]" style={{ right: x(trim.start), width: x(trim.end - trim.start), height: h }} />
              <div {...(disabled ? {} : dStart)} className={`absolute top-0 w-3 cursor-ew-resize rounded-sm bg-[#C9A45C] ${disabled ? "opacity-40" : ""}`} style={{ right: x(trim.start) - 6, height: ROW, touchAction: "none" }} aria-label={L("بداية المقطع")} />
              <div {...(disabled ? {} : dEnd)} className={`absolute top-0 w-3 cursor-ew-resize rounded-sm bg-[#C9A45C] ${disabled ? "opacity-40" : ""}`} style={{ right: x(trim.end) - 6, height: ROW, touchAction: "none" }} aria-label={L("نهاية المقطع")} />
            </div>
          </div>
          {beats && beats.length > 0 && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }} title={L("المشاهد")}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎞 {L("المشاهد")}</span>
              <div className="absolute top-0 h-full" style={{ right: G, width: W }}>
                {beats.map((b, i) => <div key={i} onClick={() => onSeek(b.start)} className={`${bar} cursor-pointer border border-white/30 bg-[#6D28D9]`} style={{ right: x(b.start), width: Math.max(14, x(b.end - b.start)), height: h }} title={b.text}>{i + 1}. {b.text}</div>)}
              </div>
            </div>
          )}
          {voice && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎙️ {L("التعليق")}</span>
              <div className="absolute top-0 h-full" style={{ right: G, width: W }}><div className={`${bar} bg-[#0f8b8d]`} style={{ right: x(voice.at), width: x(voice.dur), height: h }}>{L("🎙️ التعليق")}</div></div>
            </div>
          )}
          {music && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎵 {L("موسيقى")}</span>
              <div className="absolute top-0 h-full" style={{ right: G, width: W }}><div className={`${bar} bg-[#047857]`} style={{ right: 0, width: x(total), height: h }}>{L("🎵 الموسيقى")}</div></div>
            </div>
          )}
          {own && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎧 {L("صوتك")}</span>
              <div className="absolute top-0 h-full" style={{ right: G, width: W }}><div {...(disabled ? {} : dOwn)} className={`${bar} cursor-grab bg-[#6D28D9]`} style={{ right: x(own.at), width: Math.max(30, x(own.len)), height: h, touchAction: "none" }}>{"🎧 "}{own.name}</div></div>
            </div>
          )}
          <div className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500" style={{ right: G + x(playhead) }}>
            <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
