"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const G = 92; // width of the row-name column (on the right)
const ROW = 34;

export type TlItem = { id: string; s: number; e: number; label: string; off?: boolean; move?: boolean; size?: boolean };
export type TlRow = { key: string; name: string; color: string; items: TlItem[]; hint?: string };
export type TlPick = { row: string; id: string } | null;

function LaneRow({ name, children, W }: { name: string; children: React.ReactNode; W: number }) {
  return (
    <div className="relative border-t border-[var(--st-line)]" style={{ height: ROW }}>
      <span className="absolute right-0 top-2 truncate px-1 text-[11px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{name}</span>
      <div className="absolute top-0 h-full" style={{ right: G, width: W }}>{children}</div>
    </div>
  );
}

/** «الخط الزمني الاحترافي»: starts at the right. Every card, added text, caption word and sound is its own block:
 * click to select it (the video goes there), drag to move it, drag its edge to make it longer or shorter, Delete (or 🗑) to remove it.
 * Press the ruler and drag to scrub. */
export function FxTimeline({ total, t, playing, onToggle, onSeek, rows, picked, onPick, onMove, onDelete, onPlayItem }: {
  total: number; t: number; playing: boolean; onToggle: () => void; onSeek: (sec: number) => void;
  rows: TlRow[]; picked: TlPick; onPick: (p: TlPick) => void;
  onMove: (row: string, id: string, s: number, e: number) => void; onDelete: (row: string, id: string) => void; onPlayItem?: (row: string, id: string) => void;
}) {
  const [zoom, setZoom] = useState(28);
  const [th, setTh] = useState(230);
  const W = Math.max(280, Math.round(total * zoom));
  const x = (s: number) => s * zoom;
  const ticks: number[] = []; const step = total > 60 ? 10 : total > 25 ? 5 : 2;
  for (let s = 0; s <= total; s += step) ticks.push(s);
  const scroller = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = scroller.current; if (s) s.scrollLeft = s.scrollWidth; }, []);

  // the playhead stays in view while playing
  useEffect(() => {
    const s = scroller.current; if (!s || !playing) return;
    const left = s.scrollWidth - (G + 8 + t * zoom);
    if (left < s.scrollLeft + 40 || left > s.scrollLeft + s.clientWidth - 40) s.scrollLeft = left - s.clientWidth / 2;
  }, [t, playing, zoom]);

  const scrub = useRef(false);
  const secAt = (cx: number) => { const r = lane.current?.getBoundingClientRect(); return r ? Math.max(0, Math.min(total, (r.right - cx) / zoom)) : 0; };
  function sDown(e: React.PointerEvent) { scrub.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); onSeek(secAt(e.clientX)); }
  function sMove(e: React.PointerEvent) { if (scrub.current) onSeek(secAt(e.clientX)); }
  function sUp() { scrub.current = false; }
  const rz = useRef<{ y: number; h: number } | null>(null);
  function rzDown(e: React.PointerEvent) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rz.current = { y: e.clientY, h: th }; }
  function rzMove(e: React.PointerEvent) { const r = rz.current; if (!r) return; setTh(Math.max(120, Math.min(window.innerHeight * 0.7, r.h + (r.y - e.clientY)))); }
  function rzUp() { rz.current = null; }

  // dragging a block: "move" shifts it, "a"/"b" change its start or end (RTL: later is further left)
  const drag = useRef<{ row: string; id: string; mode: "move" | "a" | "b"; cx: number; s: number; e: number; moved: boolean } | null>(null);
  const ghostRef = useRef<{ row: string; id: string; s: number; e: number } | null>(null);
  const [ghost, setGhost] = useState<{ row: string; id: string; s: number; e: number } | null>(null);
  function bDown(e: React.PointerEvent, row: string, it: TlItem, mode: "move" | "a" | "b") {
    e.stopPropagation();
    onPick({ row, id: it.id });
    if (mode === "move" && !it.move) { onSeek(it.s + 0.02); return; }
    if (mode !== "move" && !it.size) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { row, id: it.id, mode, cx: e.clientX, s: it.s, e: it.e, moved: false };
  }
  function bMove(e: React.PointerEvent) {
    const d = drag.current; if (!d) return;
    e.stopPropagation();
    const dt = (d.cx - e.clientX) / zoom; // to the left = later
    if (Math.abs(dt * zoom) < 3 && !d.moved) return;
    d.moved = true;
    const len = d.e - d.s;
    let s = d.s, en = d.e;
    if (d.mode === "move") { s = Math.max(0, Math.min(total - len, d.s + dt)); en = s + len; }
    else if (d.mode === "a") s = Math.max(0, Math.min(d.e - 0.3, d.s + dt));
    else en = Math.min(total, Math.max(d.s + 0.3, d.e + dt));
    const g = { row: d.row, id: d.id, s: Math.round(s * 100) / 100, e: Math.round(en * 100) / 100 };
    ghostRef.current = g; setGhost(g);
  }
  function bUp(e: React.PointerEvent) {
    e.stopPropagation();
    const d = drag.current, g = ghostRef.current; drag.current = null; ghostRef.current = null;
    if (d && d.moved && g && g.id === d.id) onMove(d.row, d.id, g.s, g.e);
    else if (d) onSeek(d.s + 0.02);
    setGhost(null);
  }

  const bar = "absolute top-1 overflow-hidden whitespace-nowrap rounded-md px-1.5 text-[11px] font-semibold leading-[22px] text-white";
  const sel = picked ? rows.find((r) => r.key === picked.row)?.items.find((i) => i.id === picked.id) : null;

  return (
    <div dir="rtl" className="relative w-full border-t border-[var(--st-line)] bg-[var(--st-tl)]">
      <div onPointerDown={rzDown} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} role="separator" aria-label={L("تغيير حجم الخط الزمني")} className="absolute inset-x-0 -top-1 z-30 flex h-2 cursor-ns-resize items-center justify-center">
        <span className="h-1 w-10 rounded-full bg-[var(--st-line)]" />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-[12px] text-[var(--st-muted)]">
        <button type="button" onClick={onToggle} className="rounded-lg bg-[var(--st-gold)] px-3 py-1 text-[12px] font-bold text-[var(--st-bg)]">{playing ? "❚❚" : "▶"}</button>
        <span className="font-bold text-[var(--st-text)]">{L("الخط الزمني")}</span>
        <span className="tabular-nums" dir="ltr">{fmt(t)} / {fmt(total)}</span>
        {sel && picked && <span className="flex items-center gap-1.5 rounded-lg border border-[var(--st-on-b)] bg-[var(--st-on-bg)] px-2 py-0.5 text-[var(--st-text)]">
          <span className="max-w-[160px] truncate">{sel.label}</span>
          {onPlayItem && picked.row === "sfx" && <button type="button" onClick={() => onPlayItem(picked.row, picked.id)} className="px-1" title={L("اسمع")}>▶</button>}
          <button type="button" onClick={() => onDelete(picked.row, picked.id)} className="px-1 font-bold text-red-400" title={L("احذف (Delete)")}>{sel.off ? `↩️ ${L("رجّعه")}` : `🗑 ${L("احذف")}`}</button>
        </span>}
        <label className="ms-auto flex items-center gap-2">{L("تكبير")}<input type="range" min={10} max={90} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-[#C9A45C]" aria-label={L("تكبير الخط الزمني")} /></label>
        <span className="hidden text-[11px] xl:inline">{L("اضغط أي شي ليتحدد، اسحبه لتحرّكه، Delete لتحذفه، مسافة للتشغيل.")}</span>
      </div>
      <div ref={scroller} dir="ltr" className="overflow-auto px-2 pb-2" style={{ height: th - 44 }}>
        <div dir="rtl" className="relative select-none" style={{ width: W + G + 12, marginLeft: "auto" }}>
          <div className="relative h-6">
            <span className="absolute right-0 top-1 text-[10px] font-bold text-[var(--st-muted)]" style={{ width: G }}>{L("الزمن")}</span>
            <div ref={lane} onPointerDown={sDown} onPointerMove={sMove} onPointerUp={sUp} onPointerCancel={sUp} className="absolute top-0 h-6 cursor-pointer" style={{ right: G, width: W, touchAction: "none" }}>
              {ticks.map((s) => <span key={s} className="absolute top-1 text-[10px] text-[var(--st-muted)]" style={{ right: x(s) }}>{fmt(s)}</span>)}
            </div>
          </div>
          {rows.map((r) => (
            <LaneRow key={r.key} W={W} name={r.name}>
              {r.items.length === 0 && r.hint && <span className="absolute right-1 top-2 text-[10px] text-[var(--st-muted)]">{r.hint}</span>}
              {r.items.map((it) => {
                const g = ghost && ghost.row === r.key && ghost.id === it.id ? ghost : null;
                const s = g ? g.s : it.s, e = g ? g.e : it.e;
                const on = picked?.row === r.key && picked.id === it.id;
                return (
                  <div key={it.id} onPointerDown={(ev) => bDown(ev, r.key, it, "move")} onPointerMove={bMove} onPointerUp={bUp} onPointerCancel={bUp} title={it.label}
                    className={`${bar} ${it.move ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} border-2 ${on ? "border-[#FFD66B] shadow-[0_0_0_2px_rgba(255,214,107,.35)]" : "border-white/20"} ${it.off ? "opacity-35 line-through" : ""}`}
                    style={{ right: x(s), width: Math.max(8, x(e - s) - 1), height: ROW - 8, background: r.color, touchAction: "none", zIndex: on ? 3 : 1 }}>
                    {it.size && <span onPointerDown={(ev) => bDown(ev, r.key, it, "a")} className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-white/40" />}
                    {it.label}
                    {it.size && <span onPointerDown={(ev) => bDown(ev, r.key, it, "b")} className="absolute left-0 top-0 h-full w-2 cursor-ew-resize bg-white/40" />}
                  </div>
                );
              })}
            </LaneRow>
          ))}
          <div className="pointer-events-none absolute top-0 z-10 h-full w-0.5 bg-red-500" style={{ right: G + x(t) }}>
            <span className="absolute -left-[5px] top-0 h-3 w-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
