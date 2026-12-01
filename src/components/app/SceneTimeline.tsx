"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { FPS, sceneWeight, timeline, type MotionSpec, type Scene } from "@/remotion/spec";

const NAMES: Record<Scene["type"], string> = { intro: "مقدمة", statement: "جملة", myth: "خرافة/حقيقة", points: "نقاط", stat: "رقم", cta: "دعوة للتواصل" };
const COLORS: Record<Scene["type"], string> = { intro: "bg-indigo-200 text-indigo-950", statement: "bg-sky-200 text-sky-950", myth: "bg-rose-200 text-rose-950", points: "bg-emerald-200 text-emerald-950", stat: "bg-amber-200 text-amber-950", cta: "bg-fuchsia-200 text-fuchsia-950" };
const NEW: Record<Scene["type"], Scene> = {
  intro: { type: "intro", kicker: "عنوان صغير", title: "عنوان جديد", subtitle: "سطر تحت العنوان" },
  statement: { type: "statement", text: "جملة جديدة" },
  myth: { type: "myth", myth: "الخرافة هنا", fact: "الحقيقة هنا" },
  points: { type: "points", title: "عنوان النقاط", items: [{ icon: "check", label: "نقطة 1" }, { icon: "star", label: "نقطة 2" }, { icon: "heart", label: "نقطة 3" }] },
  stat: { type: "stat", value: 50, suffix: "%", label: "وصف الرقم" },
  cta: { type: "cta", title: "تواصل معنا", subtitle: "@حسابك", button: "احجز الحين" },
};
const label = (s: Scene) => {
  switch (s.type) {
    case "intro": return s.title;
    case "statement": return s.text;
    case "myth": return s.myth;
    case "points": return s.title;
    case "stat": return `${s.value}${s.suffix ?? ""}`;
    case "cta": return s.title;
  }
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** CapCut-style timeline for the motion-graphics video: every scene is a block you can click, drag its edges to change its length, move, copy or delete, and add new ones. */
export function SceneTimeline({ spec, setSpec, player, sel, setSel }: {
  spec: MotionSpec; setSpec: (f: (p: MotionSpec) => MotionSpec) => void; player: React.RefObject<PlayerRef | null>; sel: number | null; setSel: (i: number | null) => void;
}) {
  const [open, setOpen] = useState(true);
  const [zoom, setZoom] = useState(22); // px per second
  const [frame, setFrame] = useState(0);
  const [drag, setDrag] = useState<{ i: number; dw: number } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const tl = timeline(spec);
  const total = spec.seconds;
  const W = Math.max(280, Math.round(total * zoom));
  const sumW = spec.scenes.reduce((a, s) => a + sceneWeight(s), 0) || 1;
  const x = (sec: number) => sec * zoom;

  useEffect(() => {
    let raf = 0;
    const tick = () => { const f = player.current?.getCurrentFrame?.(); if (typeof f === "number") setFrame(f); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [player]);
  const seek = (sec: number) => player.current?.seekTo(Math.round(Math.max(0, Math.min(total, sec)) * FPS));

  // drag the right edge of a scene to change how long it stays
  const st = useRef<{ x: number; i: number; w0: number } | null>(null);
  function down(e: React.PointerEvent, i: number) {
    e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    st.current = { x: e.clientX, i, w0: sceneWeight(spec.scenes[i]) };
  }
  function move(e: React.PointerEvent) {
    const s = st.current; if (!s) return;
    // pixels -> seconds -> weight (a scene's length is weight / sum * total)
    const dSec = (e.clientX - s.x) / zoom;
    const dw = (dSec / total) * sumW;
    setDrag({ i: s.i, dw });
  }
  function up() {
    const s = st.current, d = drag; st.current = null; setDrag(null);
    if (!s || !d) return;
    const w = Math.round(Math.min(6, Math.max(0.4, s.w0 + d.dw)) * 100) / 100;
    setSpec((p) => ({ ...p, scenes: p.scenes.map((sc, k) => (k === s.i ? { ...sc, w } : sc)) }));
  }

  const edit = (f: (a: Scene[]) => Scene[]) => setSpec((p) => ({ ...p, scenes: f(p.scenes) }));
  const move2 = (i: number, d: -1 | 1) => edit((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = a.slice(); [c[i], c[j]] = [c[j], c[i]]; return c; });
  const dup = (i: number) => edit((a) => (a.length >= 8 ? a : [...a.slice(0, i + 1), structuredClone(a[i]), ...a.slice(i + 1)]));
  const del = (i: number) => edit((a) => (a.length <= 1 ? a : a.filter((_, k) => k !== i)));
  const add = (t: Scene["type"]) => { edit((a) => (a.length >= 8 ? a : [...a, structuredClone(NEW[t])])); setAddOpen(false); };
  useEffect(() => { if (sel !== null && sel >= spec.scenes.length) setSel(null); }, [sel, spec.scenes.length, setSel]);

  const dropCtx = spec.scenes.length;
  const ticks: number[] = []; const step = total > 60 ? 10 : total > 25 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);
  const row = "relative h-9 border-t border-line/60";

  return (
    <div dir="ltr" className="w-full rounded-2xl border border-line bg-white p-3 shadow-md">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-subtle">
        <button type="button" className="rounded-lg bg-navy-800 px-3 py-1.5 text-[13px] font-semibold text-white" onClick={() => { const p = player.current; if (!p) return; p.isPlaying() ? p.pause() : p.play(); }}>▶ / ❚❚</button>
        <button type="button" onClick={() => setOpen(!open)} className="font-semibold text-navy-900" aria-expanded={open}>{open ? "▾" : "▸"} {L("الخط الزمني")}</button>
        <span className="tabular-nums">{fmt(frame / FPS)} / {fmt(total)}</span>
        <span className="mx-1 h-4 w-px bg-line" />
        <div className="relative">
          <button type="button" disabled={dropCtx >= 8} onClick={() => setAddOpen(!addOpen)} className="rounded-lg bg-gold-500 px-3 py-1.5 text-[13px] font-semibold text-navy-900 disabled:opacity-40">+ {L("مشهد")}</button>
          {addOpen && (
            <div dir="rtl" className="absolute bottom-full left-0 z-50 mb-1 flex w-40 flex-col rounded-xl border border-line bg-white p-1 shadow-xl">
              {(Object.keys(NEW) as Scene["type"][]).map((t) => <button key={t} type="button" onClick={() => add(t)} className="rounded-lg px-3 py-2 text-start text-[14px] text-navy-900 hover:bg-tint">{L(NAMES[t])}</button>)}
            </div>
          )}
        </div>
        {sel !== null && spec.scenes[sel] && (
          <>
            <button type="button" onClick={() => move2(sel, -1)} disabled={sel === 0} className="rounded-lg border border-line px-2.5 py-1.5 text-[13px] disabled:opacity-30" aria-label={L("قدّم")}>◀</button>
            <button type="button" onClick={() => move2(sel, 1)} disabled={sel === spec.scenes.length - 1} className="rounded-lg border border-line px-2.5 py-1.5 text-[13px] disabled:opacity-30" aria-label={L("أخّر")}>▶</button>
            <button type="button" onClick={() => dup(sel)} disabled={dropCtx >= 8} className="rounded-lg border border-line px-2.5 py-1.5 text-[13px] disabled:opacity-30">⧉ {L("نسخ")}</button>
            <button type="button" onClick={() => { del(sel); setSel(null); }} disabled={dropCtx <= 1} className="rounded-lg border border-red-300 px-2.5 py-1.5 text-[13px] text-red-700 disabled:opacity-30">🗑 {L("حذف المشهد")}</button>
          </>
        )}
        <label className="ms-auto flex items-center gap-2">{L("تكبير")}<input type="range" min={10} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 accent-navy-700" aria-label={L("تكبير")} /></label>
      </div>
      {open && <div className="max-h-[26vh] overflow-auto pb-1">
        <div className="relative select-none" style={{ width: W }}>
          <div className="relative h-5 cursor-pointer" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / zoom); }}>
            {ticks.map((t) => <span key={t} className="absolute top-0 text-[10px] text-subtle" style={{ left: x(t) }}>{fmt(t)}</span>)}
          </div>
          <div className={row}>
            {tl.map(({ scene, from, len }, i) => {
              const live = drag && drag.i === i ? drag.dw : 0;
              const base = len / FPS;
              const w = Math.max(18, x(base) + (live / sumW) * total * zoom);
              const left = x(from / FPS);
              return (
                <div key={i} onClick={() => { setSel(i); seek(from / FPS + 0.05); }}
                  className={`absolute top-1 flex h-7 cursor-pointer items-center overflow-hidden rounded-md border px-2 text-[11px] ${COLORS[scene.type]} ${sel === i ? "border-navy-900 ring-2 ring-gold-500" : "border-white/70"}`}
                  style={{ left, width: w }} title={L(NAMES[scene.type])}>
                  <span className="truncate" dir="auto">{i + 1}. {label(scene)}</span>
                  <span onPointerDown={(e) => down(e, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                    className="absolute right-0 top-0 h-full w-2.5 cursor-ew-resize bg-navy-800/40" style={{ touchAction: "none" }} aria-label={L("مدة المشهد")} />
                </div>
              );
            })}
          </div>
          {spec.voice?.url && <div className={row}><div className="absolute top-1 h-7 overflow-hidden rounded-md bg-emerald-200 px-2 text-[11px] leading-7 text-emerald-900" style={{ left: 0, width: x(total) }}>🎙️ {L("التعليق الصوتي")}</div></div>}
          {spec.music?.url && <div className={row}><div className="absolute top-1 h-7 overflow-hidden rounded-md bg-sky-200 px-2 text-[11px] leading-7 text-sky-900" style={{ left: 0, width: x(total) }}>🎵 {spec.music.name}</div></div>}
          <div className="pointer-events-none absolute top-0 h-full w-px bg-red-500" style={{ left: x(frame / FPS) }} />
        </div>
      </div>}
      {open && <p className="mt-1 text-[12px] text-subtle" dir="rtl">{L("اضغط على المشهد لتحديده. اسحب طرفه الأيمن لتغيير مدته، وبالأزرار فوق قدّمه أو أخّره أو انسخه أو احذفه. «+ مشهد» يضيف مشهد جديد.")}</p>}
    </div>
  );
}
