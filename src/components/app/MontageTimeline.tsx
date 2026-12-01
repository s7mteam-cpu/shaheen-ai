"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { MFPS, introFrames, totalFrames, videoSeconds, type MontageSpec } from "@/remotion/montage";

/** one kind of layer on the timeline: where it lives in the spec and how it is drawn */
type Key = "titles" | "graphics" | "zooms" | "emojis" | "stickers" | "broll";
type Item = { at: number; dur: number };
const TRACKS: { key: Key; label: string; color: string; name: (it: Record<string, unknown>) => string }[] = [
  { key: "titles", label: "العناوين", color: "#6d4bd1", name: (i) => String(i.text ?? "") },
  { key: "graphics", label: "الرسوم", color: "#0f8b8d", name: (i) => String(i.text ?? i.kind ?? "") },
  { key: "stickers", label: "الستيكرات", color: "#c2410c", name: (i) => String(i.text ?? i.id ?? "") },
  { key: "emojis", label: "الإيموجي", color: "#b45309", name: (i) => String(i.e ?? "") },
  { key: "broll", label: "الصور", color: "#1d4ed8", name: () => "🖼️" },
  { key: "zooms", label: "الزووم", color: "#475569", name: (i) => `×${Number(i.scale ?? 1).toFixed(2)}` },
];
const LANE_H = 24;
const G = 70; // width of the track-name column
const MIN_DUR = 0.4;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** greedy lanes so layers that overlap in time do not sit on top of each other */
function lanes(items: Item[]): number[] {
  const ends: number[] = [];
  return items.map((it) => {
    let l = ends.findIndex((e) => e <= it.at + 1e-6);
    if (l < 0) { l = ends.length; ends.push(0); }
    ends[l] = it.at + it.dur;
    return l;
  });
}

/**
 * CapCut-style timeline for the smart montage: ruler, the video, the voice and music, and one track per kind of layer.
 * Drag a layer to move it, drag its right edge to change its length, click the ruler to jump. Everything edits the same spec the player and the renderer use.
 */
const Lab = ({ children }: { children: React.ReactNode }) => (
  <span className="absolute top-0 flex h-full items-center truncate pe-1 text-[11px] font-semibold text-subtle" style={{ left: -G, width: G - 4 }}>{children}</span>
);

export function MontageTimeline({ spec, setSpec, player }: { spec: MontageSpec; setSpec: (f: (p: MontageSpec) => MontageSpec) => void; player: React.RefObject<PlayerRef | null> }) {
  const [open, setOpen] = useState(true);
  const [zoom, setZoom] = useState(24); // pixels per second
  const [head, setHead] = useState(0);
  const [sel, setSel] = useState<{ key: Key; i: number } | null>(null);
  const [drag, setDrag] = useState<{ key: Key; i: number; mode: "move" | "len"; at: number; dur: number } | null>(null);
  const start = useRef<{ x: number; at: number; dur: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const intro = introFrames(spec) / MFPS;
  const vid = videoSeconds(spec);
  const total = Math.max(1, totalFrames(spec) / MFPS);
  const W = Math.max(320, Math.round(total * zoom)) + G;
  const x = (s: number) => s * zoom;

  // playhead follows the player
  useEffect(() => {
    let raf = 0;
    const tick = () => { const f = player.current?.getCurrentFrame?.() ?? 0; setHead(f / MFPS); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [player]);

  const seek = (sec: number) => { player.current?.seekTo(Math.round(clamp(sec, 0, total) * MFPS)); };
  const lists = useMemo(() => Object.fromEntries(TRACKS.map((t) => [t.key, ((spec as unknown as Record<string, Item[] | undefined>)[t.key] ?? []) as Item[]])) as Record<Key, Item[]>, [spec]);

  const commit = (key: Key, i: number, at: number, dur: number) =>
    setSpec((sp) => {
      const arr = [...(((sp as unknown as Record<string, Item[] | undefined>)[key]) ?? [])];
      if (!arr[i]) return sp;
      arr[i] = { ...arr[i], at: Math.round(at * 100) / 100, dur: Math.round(dur * 100) / 100 };
      return { ...sp, [key]: arr } as MontageSpec;
    });
  const remove = () => {
    if (!sel) return;
    setSpec((sp) => ({ ...sp, [sel.key]: (((sp as unknown as Record<string, Item[] | undefined>)[sel.key]) ?? []).filter((_, i) => i !== sel.i) }) as MontageSpec);
    setSel(null);
  };

  const down = (e: React.PointerEvent, key: Key, i: number, mode: "move" | "len") => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const it = lists[key][i];
    start.current = { x: e.clientX, at: it.at, dur: it.dur };
    setSel({ key, i }); setDrag({ key, i, mode, at: it.at, dur: it.dur });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || !start.current) return;
    const d = (e.clientX - start.current.x) / zoom;
    if (drag.mode === "move") setDrag({ ...drag, at: clamp(start.current.at + d, 0, Math.max(0, vid - start.current.dur)) });
    else setDrag({ ...drag, dur: clamp(start.current.dur + d, MIN_DUR, Math.max(MIN_DUR, vid - start.current.at)) });
  };
  const up = () => { if (drag) commit(drag.key, drag.i, drag.at, drag.dur); setDrag(null); start.current = null; };

  const rows = TRACKS.filter((t) => lists[t.key].length > 0);
  const ticks: number[] = []; const step = total > 90 ? 10 : total > 30 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);

  return (
    <div dir="ltr" className="w-full rounded-2xl border border-line bg-white p-2 text-navy-900 shadow-lg" ref={box}>
      <div className={`${open ? "mb-1" : ""} flex flex-wrap items-center justify-between gap-2 text-[12px] text-subtle`}>
        <button type="button" onClick={() => setOpen(!open)} className="font-semibold text-navy-900" aria-expanded={open}>{open ? "▾" : "▸"} {L("الخط الزمني")}</button>
        <span>{fmt(head)} / {fmt(total)}</span>
        <div className="flex items-center gap-3">
          {sel && <button type="button" onClick={remove} className="rounded-md border border-red-300 px-2 py-0.5 text-red-700">{L("حذف الطبقة")}</button>}
          <label className="flex items-center gap-2">{L("تكبير")}<input type="range" min={8} max={80} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 accent-navy-700" aria-label={L("تكبير")} /></label>
        </div>
      </div>
      {open && <div className="max-h-[26vh] overflow-auto pb-1">
        <div className="relative select-none" style={{ width: W }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {/* ruler */}
          <div className="relative h-5 cursor-pointer border-b border-line/60" style={{ marginLeft: G }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / zoom); }}>
            {ticks.map((t) => <span key={t} className="absolute top-0 border-l border-line pl-1 text-[10px] text-subtle" style={{ left: x(t) }}>{fmt(t)}</span>)}
          </div>
          {/* video, voice, music */}
          <div className="relative h-7 border-b border-line/60" style={{ marginLeft: G }}>
            <Lab>{L("الفيديو")}</Lab>
            {spec.intro.on && <div className="absolute top-0.5 h-6 rounded-md bg-gold-400/60 px-2 text-[11px] leading-6" style={{ left: 0, width: x(intro) }}>{L("المقدمة")}</div>}
            <div className="absolute top-1 h-6 overflow-hidden rounded-md bg-navy-700/20 px-2 text-[11px] leading-6 text-navy-900" style={{ left: x(intro), width: x(vid) }}>
              🎬 {L("الفيديو")} · {spec.segments.length} {L("مقاطع")}
              {spec.segments.reduce<{ acc: number; marks: number[] }>((o, g) => { o.acc += Math.max(0, g.e - g.s); o.marks.push(o.acc); return o; }, { acc: 0, marks: [] }).marks.slice(0, -1).map((m) => <i key={m} className="absolute top-0 h-6 w-px bg-navy-900/50" style={{ left: x(m) }} />)}
            </div>
          </div>
          {spec.vo?.on && <div className="relative h-7 border-b border-line/60" style={{ marginLeft: G }}><Lab>{L("الصوت")}</Lab><div className="absolute top-0.5 h-6 rounded-md bg-emerald-200 px-2 text-[11px] leading-6 text-emerald-900" style={{ left: x(intro), width: x(vid) }}>🎙️ {L("التعليق")}</div></div>}
          {spec.music && <div className="relative h-7 border-b border-line/60" style={{ marginLeft: G }}><Lab>{L("موسيقى")}</Lab><div className="absolute top-0.5 h-6 rounded-md bg-sky-200 px-2 text-[11px] leading-6 text-sky-900" style={{ left: 0, width: x(total) }}>🎵 {spec.music.name}</div></div>}
          {/* layers */}
          {rows.map((t) => {
            const items = lists[t.key].map((it, i) => (drag && drag.key === t.key && drag.i === i ? { ...it, at: drag.at, dur: drag.dur } : it));
            const ln = lanes(items);
            const h = (Math.max(0, ...ln) + 1) * LANE_H + 6;
            return (
              <div key={t.key} className="relative border-b border-line/60" style={{ height: h, marginLeft: G }}>
                <Lab>{L(t.label)}</Lab>
                {items.map((it, i) => {
                  const on = sel?.key === t.key && sel.i === i;
                  return (
                    <div key={i} onPointerDown={(e) => down(e, t.key, i, "move")} style={{ left: x(intro + it.at), width: Math.max(14, x(it.dur)), top: 3 + ln[i] * LANE_H, height: LANE_H - 4, background: t.color, touchAction: "none" }}
                      className={`absolute cursor-grab overflow-hidden whitespace-nowrap rounded-md px-1.5 text-[11px] leading-[22px] text-white active:cursor-grabbing ${on ? "ring-2 ring-gold-500" : ""}`}
                      title={`${fmt(it.at)} → ${fmt(it.at + it.dur)}`} aria-label={L(t.label)}>
                      {t.name(it as unknown as Record<string, unknown>)}
                      <span onPointerDown={(e) => down(e, t.key, i, "len")} className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-white/40" style={{ touchAction: "none" }} aria-label={L("مدة الطبقة")} />
                    </div>
                  );
                })}
              </div>
            );
          })}
          {rows.length === 0 && <p className="py-3 text-center text-[12px] text-subtle">{L("لسا ما فيه عناوين أو رسوم. أضفها من اللوحات تحت وتظهر هنا.")}</p>}
          {/* playhead */}
          <div className="pointer-events-none absolute top-0 bottom-0 w-px bg-red-500" style={{ left: x(head) + G }}><span className="absolute -top-0.5 -left-1 h-2 w-2 rounded-full bg-red-500" /></div>
        </div>
      </div>}
    </div>
  );
}
