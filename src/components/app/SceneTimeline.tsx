"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { FPS, sceneWeight, timeline, type MotionSpec, type Scene } from "@/remotion/spec";

export const SCENE_NAMES: Record<Scene["type"], string> = { intro: "مقدمة", statement: "جملة", myth: "خرافة/حقيقة", points: "نقاط", stat: "رقم", cta: "دعوة للتواصل" };
const COLORS: Record<Scene["type"], string> = { intro: "#4338CA", statement: "#0369A1", myth: "#BE123C", points: "#047857", stat: "#B45309", cta: "#A21CAF" };
export const NEW_SCENE: Record<Scene["type"], Scene> = {
  intro: { type: "intro", kicker: "عنوان صغير", title: "عنوان جديد", subtitle: "سطر تحت العنوان" },
  statement: { type: "statement", text: "جملة جديدة" },
  myth: { type: "myth", myth: "الخرافة هنا", fact: "الحقيقة هنا" },
  points: { type: "points", title: "عنوان النقاط", items: [{ icon: "check", label: "نقطة 1" }, { icon: "star", label: "نقطة 2" }, { icon: "heart", label: "نقطة 3" }] },
  stat: { type: "stat", value: 50, suffix: "%", label: "وصف الرقم" },
  cta: { type: "cta", title: "تواصل معنا", subtitle: "@حسابك", button: "احجز الحين" },
};
export const sceneLabel = (s: Scene) => {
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
const G = 82; // width of the row-name column (on the right)
const ROW = 36;

/** Timeline of the motion-graphics video, same design as the montage studio: starts at the right, every scene is a block you can click, drag by its left edge to change its length, move, copy or delete, and add new ones. */
export function SceneTimeline({ spec, setSpec, player, sel, setSel }: {
  spec: MotionSpec; setSpec: (f: (p: MotionSpec) => MotionSpec) => void; player: React.RefObject<PlayerRef | null>; sel: number | null; setSel: (i: number | null) => void;
}) {
  const [zoom, setZoom] = useState(22); // px per second
  const [head, setHead] = useState(0);
  const [drag, setDrag] = useState<{ i: number; dw: number } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [th, setTh] = useState(170);
  const tl = timeline(spec);
  const total = spec.seconds;
  const W = Math.max(280, Math.round(total * zoom));
  const sumW = spec.scenes.reduce((a, s) => a + sceneWeight(s), 0) || 1;
  const x = (sec: number) => sec * zoom;
  const scroller = useRef<HTMLDivElement>(null);
  const lineEl = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);

  // open at the right edge (time 0 is on the right)
  useEffect(() => { const s = scroller.current; if (s) s.scrollLeft = s.scrollWidth; }, []);

  useEffect(() => {
    let raf = 0; let last = -99;
    const tick = () => {
      const f = player.current?.getCurrentFrame?.();
      if (typeof f === "number") {
        frameRef.current = f;
        if (lineEl.current) lineEl.current.style.right = `${G + x(f / FPS)}px`;
        if (Math.abs(f - last) >= 5) { last = f; setHead(f); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, zoom]);
  const seek = (sec: number) => player.current?.seekTo(Math.round(Math.max(0, Math.min(total, sec)) * FPS));

  // scrub: press on the ruler and drag
  const scrub = useRef(false);
  const secAt = (cx: number) => { const r = lane.current?.getBoundingClientRect(); return r ? (r.right - cx) / zoom : 0; };
  function scrubDown(e: React.PointerEvent) { scrub.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); player.current?.pause(); seek(secAt(e.clientX)); }
  function scrubMove(e: React.PointerEvent) { if (scrub.current) seek(secAt(e.clientX)); }
  function scrubUp() { scrub.current = false; }

  // drag the left edge of a scene to change how long it stays
  const st = useRef<{ x: number; i: number; w0: number } | null>(null);
  function down(e: React.PointerEvent, i: number) {
    e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    st.current = { x: e.clientX, i, w0: sceneWeight(spec.scenes[i]) };
  }
  function move(e: React.PointerEvent) {
    const s = st.current; if (!s) return;
    const dSec = (s.x - e.clientX) / zoom; // dragging left makes it longer
    setDrag({ i: s.i, dw: (dSec / total) * sumW });
  }
  function up() {
    const s = st.current, d = drag; st.current = null; setDrag(null);
    if (!s || !d) return;
    const w = Math.round(Math.min(6, Math.max(0.4, s.w0 + d.dw)) * 100) / 100;
    setSpec((p) => ({ ...p, scenes: p.scenes.map((sc, k) => (k === s.i ? { ...sc, w } : sc)) }));
  }

  // drag the top edge to make the whole timeline taller or shorter
  const rz = useRef<{ y: number; h: number } | null>(null);
  function rzDown(e: React.PointerEvent) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rz.current = { y: e.clientY, h: th }; }
  function rzMove(e: React.PointerEvent) { const r = rz.current; if (!r) return; setTh(Math.max(110, Math.min(window.innerHeight * 0.6, r.h + (r.y - e.clientY)))); }
  function rzUp() { rz.current = null; }

  const edit = (f: (a: Scene[]) => Scene[]) => setSpec((p) => ({ ...p, scenes: f(p.scenes) }));
  const move2 = (i: number, d: -1 | 1) => edit((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const c = a.slice(); [c[i], c[j]] = [c[j], c[i]]; return c; });
  const dup = (i: number) => edit((a) => (a.length >= 8 ? a : [...a.slice(0, i + 1), structuredClone(a[i]), ...a.slice(i + 1)]));
  const del = (i: number) => edit((a) => (a.length <= 1 ? a : a.filter((_, k) => k !== i)));
  const add = (t: Scene["type"]) => { edit((a) => (a.length >= 8 ? a : [...a, structuredClone(NEW_SCENE[t])])); setAddOpen(false); };
  useEffect(() => { if (sel !== null && sel >= spec.scenes.length) setSel(null); }, [sel, spec.scenes.length, setSel]);

  const count = spec.scenes.length;
  const ticks: number[] = []; const step = total > 60 ? 10 : total > 25 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);
  const tbtn = "rounded-lg border border-[var(--st-line)] bg-[var(--st-card)] px-2.5 py-1 text-[12px] font-semibold text-[var(--st-text)] disabled:opacity-30";

  return (
    <div dir="rtl" className="relative w-full border-t border-[var(--st-line)] bg-[var(--st-tl)]">
      <div onPointerDown={rzDown} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} role="separator" aria-label={L("تغيير حجم الخط الزمني")} className="absolute inset-x-0 -top-1 z-30 flex h-2 cursor-ns-resize items-center justify-center" style={{ touchAction: "none" }}>
        <span className="h-1 w-10 rounded-full bg-[var(--st-line)]" />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[12px] text-[var(--st-muted)]">
          <button type="button" className="rounded-lg bg-[var(--st-gold)] px-3 py-1 text-[12px] font-bold text-[var(--st-bg)]" onClick={() => { const p = player.current; if (!p) return; if (p.isPlaying()) p.pause(); else p.play(); }}>▶ / ❚❚</button>
          <span className="font-bold text-[var(--st-text)]">{L("الخط الزمني")}</span>
          <span className="tabular-nums" dir="ltr">{fmt(head / FPS)} / {fmt(total)}</span>
        </div>
        <label className="flex items-center justify-center gap-2 text-[12px] text-[var(--st-muted)]">{L("تكبير")}<input type="range" min={10} max={60} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-[#C9A45C]" aria-label={L("تكبير")} /></label>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {sel !== null && spec.scenes[sel] && (
            <>
              <button type="button" onClick={() => move2(sel, 1)} disabled={sel === count - 1} className={tbtn} aria-label={L("أخّر")}>◀</button>
              <button type="button" onClick={() => move2(sel, -1)} disabled={sel === 0} className={tbtn} aria-label={L("قدّم")}>▶</button>
              <button type="button" onClick={() => dup(sel)} disabled={count >= 8} className={tbtn}>⧉ {L("نسخ")}</button>
              <button type="button" onClick={() => { del(sel); setSel(null); }} disabled={count <= 1} className={`${tbtn} !border-red-400/60 !text-red-400`}>🗑 {L("حذف")}</button>
            </>
          )}
          <div className="relative">
            <button type="button" disabled={count >= 8} onClick={() => setAddOpen(!addOpen)} className="rounded-lg bg-[var(--st-gold)] px-3 py-1 text-[12px] font-bold text-[var(--st-bg)] disabled:opacity-40">+ {L("مشهد")}</button>
            {addOpen && (
              <div className="absolute bottom-full end-0 z-50 mb-1 flex w-40 flex-col rounded-xl border border-[var(--st-line)] bg-[var(--st-panel)] p-1 shadow-xl">
                {(Object.keys(NEW_SCENE) as Scene["type"][]).map((t) => <button key={t} type="button" onClick={() => add(t)} className="rounded-lg px-3 py-2 text-start text-[13px] text-[var(--st-text)] hover:bg-white/10">{L(SCENE_NAMES[t])}</button>)}
              </div>
            )}
          </div>
        </div>
      </div>
      <div ref={scroller} dir="ltr" className="overflow-auto px-2 pb-2" style={{ height: th - 44 }}>
        <div dir="rtl" className="relative select-none" style={{ width: W + G + 12, marginLeft: "auto" }}>
          {/* ruler (press and drag to move the playhead) */}
          <div className="relative h-6">
            <span className="absolute right-0 top-1 text-[10px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{L("الزمن")}</span>
            <div ref={lane} onPointerDown={scrubDown} onPointerMove={scrubMove} onPointerUp={scrubUp} onPointerCancel={scrubUp} className="absolute top-0 h-6 cursor-pointer" style={{ right: G, width: W, touchAction: "none" }}>
              {ticks.map((t) => <span key={t} className="absolute top-1 text-[10px] text-[var(--st-muted)]" style={{ right: x(t) }}>{fmt(t)}</span>)}
            </div>
          </div>
          {/* scenes */}
          <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
            <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎞 {L("المشاهد")}</span>
            <div className="absolute top-0 h-full" style={{ right: G, width: W }}>
              {tl.map(({ scene, from, len }, i) => {
                const live = drag && drag.i === i ? drag.dw : 0;
                const w = Math.max(18, x(len / FPS) + (live / sumW) * total * zoom);
                return (
                  <div key={i} onClick={() => { setSel(i); seek(from / FPS + 0.05); }}
                    className={`absolute top-1 flex cursor-pointer items-center overflow-hidden rounded-md border-2 px-2 text-[11px] font-semibold text-white ${sel === i ? "border-[#C9A45C]" : "border-white/30"}`}
                    style={{ right: x(from / FPS), width: w, height: ROW - 8, background: COLORS[scene.type] }} title={L(SCENE_NAMES[scene.type])}>
                    <span className="truncate" dir="auto">{i + 1}. {sceneLabel(scene)}</span>
                    <span onPointerDown={(e) => down(e, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                      className="absolute left-0 top-0 h-full w-2.5 cursor-ew-resize bg-black/35" style={{ touchAction: "none" }} aria-label={L("مدة المشهد")} />
                  </div>
                );
              })}
            </div>
          </div>
          {spec.voice?.url && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎙️ {L("تعليق")}</span>
              <div className="absolute top-1 flex items-center overflow-hidden rounded-md bg-[#0f8b8d] px-2 text-[11px] font-semibold text-white" style={{ right: G, width: x(total), height: ROW - 8 }}>
                <span className="flex-1 truncate">{L("التعليق الصوتي")}</span>
                <button type="button" onClick={() => setSpec((p) => ({ ...p, voice: null }))} className="ms-2 rounded bg-black/30 px-1.5 text-[11px]" aria-label={L("حذف التعليق")}>✕</button>
              </div>
            </div>
          )}
          {spec.music?.url && (
            <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
              <span className="absolute right-0 top-2 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>🎵 {L("موسيقى")}</span>
              <div className="absolute top-1 flex items-center overflow-hidden rounded-md bg-[#047857] px-2 text-[11px] font-semibold text-white" style={{ right: G, width: x(total), height: ROW - 8 }}>
                <span className="flex-1 truncate">{spec.music.name}</span>
                <button type="button" onClick={() => setSpec((p) => ({ ...p, music: null }))} className="ms-2 rounded bg-black/30 px-1.5 text-[11px]" aria-label={L("حذف الموسيقى")}>✕</button>
              </div>
            </div>
          )}
          <div ref={lineEl} className="pointer-events-none absolute top-0 h-full w-0.5 bg-red-500" style={{ right: G + x(frameRef.current / FPS) }}>
            <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
