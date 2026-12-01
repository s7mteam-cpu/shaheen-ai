"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { MFPS, introFrames, totalFrames, videoSeconds, type MontageSpec, type Music, type Seg } from "@/remotion/montage";
import { audioLength, uploadMusicFile } from "@/components/app/MusicEditor";

/** one kind of layer on the timeline: where it lives in the spec and how it is drawn */
type Key = "titles" | "graphics" | "zooms" | "emojis" | "stickers" | "broll";
type Item = { at: number; dur: number };
const TRACKS: { key: Key; label: string; color: string; name: (it: Record<string, unknown>) => string }[] = [
  { key: "titles", label: "العناوين", color: "#6D28D9", name: (i) => String(i.text ?? "") },
  { key: "graphics", label: "الرسوم", color: "#0f8b8d", name: (i) => String(i.text ?? i.kind ?? "") },
  { key: "stickers", label: "الستيكرات", color: "#c2410c", name: (i) => String(i.text ?? i.id ?? "") },
  { key: "emojis", label: "الإيموجي", color: "#b45309", name: (i) => String(i.e ?? "") },
  { key: "broll", label: "الصور", color: "#1d4ed8", name: () => "🖼️" },
  { key: "zooms", label: "الزووم", color: "#334155", name: (i) => `×${Number(i.scale ?? 1).toFixed(2)}` },
];
const LANE_H = 26;
const G = 82; // width of the track-name column
const MIN_DUR = 0.4;
const MIN_SEG = 0.3;
const LISTS: Key[] = ["titles", "graphics", "zooms", "emojis", "stickers", "broll"];
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The part [a,b) of the video (output seconds) is gone: layers after it move earlier, layers inside it are cut or dropped. */
function removeRange(sp: MontageSpec, a: number, b: number): MontageSpec {
  const d = b - a; const out: Record<string, unknown> = {};
  for (const k of LISTS) {
    const arr = (((sp as unknown as Record<string, Item[] | undefined>)[k]) ?? []) as Item[];
    out[k] = arr.flatMap((it) => {
      const end = it.at + it.dur;
      if (it.at >= b - 1e-6) return [{ ...it, at: r2(it.at - d) }];
      if (end <= a + 1e-6) return [it];
      if (it.at >= a) { const rest = end - b; return rest >= MIN_DUR ? [{ ...it, at: r2(a), dur: r2(rest) }] : []; }
      const keep = end > b ? it.dur - d : a - it.at;
      return keep >= MIN_DUR ? [{ ...it, dur: r2(keep) }] : [];
    });
  }
  return { ...sp, ...out } as MontageSpec;
}
/** A gap of d seconds opens at a (footage was extended there): later layers move later. */
function insertGap(sp: MontageSpec, a: number, d: number): MontageSpec {
  const out: Record<string, unknown> = {};
  for (const k of LISTS) {
    const arr = (((sp as unknown as Record<string, Item[] | undefined>)[k]) ?? []) as Item[];
    out[k] = arr.map((it) => (it.at >= a - 1e-6 ? { ...it, at: r2(it.at + d) } : it));
  }
  return { ...sp, ...out } as MontageSpec;
}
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
  <span className="absolute top-0 flex h-full items-center truncate pe-1 text-[11px] font-semibold text-subtle" style={{ right: -G, width: G - 4 }}>{children}</span>
);

export type TSel = { key: Key | "music" | "seg"; i: number } | null;

export function MontageTimeline({ spec, setSpec, player, tracks = [], sel, setSel }: { spec: MontageSpec; setSpec: (f: (p: MontageSpec) => MontageSpec) => void; player: React.RefObject<PlayerRef | null>; tracks?: { name: string; url: string }[]; sel: TSel; setSel: (s: TSel) => void }) {
  const [open, setOpen] = useState(true);
  const [th, setTh] = useState(165); // height of the whole timeline, the customer drags the top edge to change it
  const rs = useRef<{ y: number; h: number } | null>(null);
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const paid = useRef(videoSeconds(spec)); // the length the customer paid for: footage can be cut down, not stretched past this
  const [sdrag, setSdrag] = useState<{ i: number; edge: "l" | "r"; s: number; e: number } | null>(null);
  const [mdrag, setMdrag] = useState<{ mode: "move" | "len"; at: number; end: number } | null>(null);
  const sstart = useRef<{ x: number; s: number; e: number } | null>(null);
  const [zoom, setZoom] = useState(24); // pixels per second
  const [head, setHead] = useState(0);
  const [drag, setDrag] = useState<{ key: Key; i: number; mode: "move" | "len"; at: number; dur: number } | null>(null);
  const start = useRef<{ x: number; at: number; dur: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const intro = introFrames(spec) / MFPS;
  const vid = videoSeconds(spec);
  const total = Math.max(1, totalFrames(spec) / MFPS);
  const W = Math.max(320, Math.round(total * zoom)) + G;
  const x = (s: number) => s * zoom;

  // The red playhead is moved straight on the screen (no React re-draw per frame), so it stays smooth even while the video is heavy.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, [open]); // the scroll bar sits on the right; the timeline starts at its right end
  const headRef = useRef(0);
  const lineEl = useRef<HTMLDivElement>(null);
  const rulerEl = useRef<HTMLDivElement>(null);
  const scrub = useRef<{ raf: number; sec: number } | null>(null);
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => {
    let raf = 0; let shown = -99;
    const tick = () => {
      const f = player.current?.getCurrentFrame?.() ?? 0;
      if (!scrub.current) headRef.current = f / MFPS;
      if (lineEl.current) lineEl.current.style.right = `${headRef.current * zoomRef.current + G - 7}px`;
      const fr = headRef.current * MFPS;
      if (Math.abs(fr - shown) >= 5) { shown = fr; setHead(headRef.current); } // the time text updates a few times a second
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [player]);
  /** drag on the ruler or on the red line: the line follows the finger at once, the video catches up on every screen refresh */
  const scrubTo = (clientX: number) => {
    const r = rulerEl.current?.getBoundingClientRect(); if (!r || !scrub.current) return;
    const sec = clamp((r.right - clientX) / zoomRef.current, 0, total);
    headRef.current = sec; scrub.current.sec = sec;
    if (lineEl.current) lineEl.current.style.right = `${sec * zoomRef.current + G - 7}px`;
    if (!scrub.current.raf) scrub.current.raf = requestAnimationFrame(() => { if (scrub.current) { scrub.current.raf = 0; player.current?.seekTo(Math.round(scrub.current.sec * MFPS)); } });
  };
  const scrubHandlers = {
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); player.current?.pause(); scrub.current = { raf: 0, sec: 0 }; scrubTo(e.clientX); },
    onPointerMove: (e: React.PointerEvent) => { if (scrub.current) scrubTo(e.clientX); },
    onPointerUp: () => { if (scrub.current?.raf) cancelAnimationFrame(scrub.current.raf); if (scrub.current) player.current?.seekTo(Math.round(scrub.current.sec * MFPS)); scrub.current = null; },
    onPointerCancel: () => { scrub.current = null; },
  };

  const seek = (sec: number) => { player.current?.seekTo(Math.round(clamp(sec, 0, total) * MFPS)); };
  const lists = useMemo(() => Object.fromEntries(TRACKS.map((t) => [t.key, ((spec as unknown as Record<string, Item[] | undefined>)[t.key] ?? []) as Item[]])) as Record<Key, Item[]>, [spec]);

  const commit = (key: Key, i: number, at: number, dur: number) =>
    setSpec((sp) => {
      const arr = [...(((sp as unknown as Record<string, Item[] | undefined>)[key]) ?? [])];
      if (!arr[i]) return sp;
      arr[i] = { ...arr[i], at: Math.round(at * 100) / 100, dur: Math.round(dur * 100) / 100 };
      return { ...sp, [key]: arr } as MontageSpec;
    });
  const segOff = (i: number) => spec.segments.slice(0, i).reduce((a, g) => a + (g.e - g.s), 0);
  const locked = !!spec.vo?.on; // the voice-over is timed to the cuts, so the cuts stay put while it is on
  const srcMax = Math.max(0, ...spec.segments.map((g) => g.e), ...spec.words.map((w) => w.e));
  const splitHere = () => {
    const v = headRef.current - intro; if (locked) return;
    let off = 0;
    for (let i = 0; i < spec.segments.length; i++) {
      const g = spec.segments[i]; const L = g.e - g.s;
      if (v > off + MIN_SEG && v < off + L - MIN_SEG) {
        const cut = r2(g.s + (v - off));
        setSpec((sp) => ({ ...sp, segments: [...sp.segments.slice(0, i), { s: g.s, e: cut }, { s: cut, e: g.e }, ...sp.segments.slice(i + 1)] }));
        setSel({ key: "seg", i: i + 1 }); return;
      }
      off += L;
    }
  };
  const removeSeg = (i: number) => {
    if (locked || spec.segments.length < 2) return;
    const g = spec.segments[i]; const o = segOff(i);
    setSpec((sp) => ({ ...removeRange(sp, o, o + (g.e - g.s)), segments: sp.segments.filter((_, j) => j !== i) }));
    setSel(null);
  };
  const commitSeg = (i: number, edge: "l" | "r", ns: number, ne: number) => {
    const g = spec.segments[i]; const o = segOff(i);
    if (!g || (Math.abs(ns - g.s) < 0.02 && Math.abs(ne - g.e) < 0.02)) return;
    setSpec((sp) => {
      let n = sp;
      if (edge === "r") { const d = ne - g.e; n = d < 0 ? removeRange(sp, o + (ne - g.s), o + (g.e - g.s)) : insertGap(sp, o + (g.e - g.s), d); }
      else { const d = ns - g.s; n = d > 0 ? removeRange(sp, o, o + d) : insertGap(sp, o, -d); }
      return { ...n, segments: n.segments.map((x, j): Seg => (j === i ? { s: r2(ns), e: r2(ne) } : x)) };
    });
  };
  const segDown = (e: React.PointerEvent, i: number, edge: "l" | "r") => {
    e.stopPropagation(); setSel({ key: "seg", i });
    if (locked) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const g = spec.segments[i]; sstart.current = { x: e.clientX, s: g.s, e: g.e }; setSdrag({ i, edge, s: g.s, e: g.e });
  };
  const musicLen = (m: Music) => { const st = m.start ?? 0; const en = m.end ?? m.dur ?? null; const clip = en != null ? Math.max(0.5, en - st) : null; return clip != null ? Math.min(clip, Math.max(0.5, total - (m.at ?? 0))) : Math.max(0.5, total - (m.at ?? 0)); };
  const mDown = (e: React.PointerEvent, mode: "move" | "len") => {
    e.stopPropagation(); if (!spec.music) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const m = spec.music; sstart.current = { x: e.clientX, s: m.at ?? 0, e: musicLen(m) }; setSel({ key: "music", i: 0 }); setMdrag({ mode, at: m.at ?? 0, end: musicLen(m) });
  };
  const addMusic = (m: Music) => { setSpec((sp) => ({ ...sp, music: m })); setPick(false); setSel({ key: "music", i: 0 }); };
  const addOwn = async (f: File) => { setBusy(true); setErr(null); try { addMusic(await uploadMusicFile(f, total)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  // learn the length of a library track so it can be trimmed
  useEffect(() => { const m = spec.music; if (m?.url && m.dur == null) audioLength(m.url).then((d) => { if (d) setSpec((sp) => (sp.music && sp.music.url === m.url ? { ...sp, music: { ...sp.music, dur: +d.toFixed(2) } } : sp)); }); }, [spec.music?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = () => {
    if (!sel) return;
    if (sel.key === "music") { setSpec((sp) => ({ ...sp, music: null })); setSel(null); return; }
    if (sel.key === "seg") { removeSeg(sel.i); return; }
    const key = sel.key;
    setSpec((sp) => ({ ...sp, [key]: (((sp as unknown as Record<string, Item[] | undefined>)[key]) ?? []).filter((_, i) => i !== sel.i) }) as MontageSpec);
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
    if (sdrag && sstart.current) {
      const d = (sstart.current.x - e.clientX) / zoom; const g0 = sstart.current;
      const room = Math.max(0, paid.current + 0.9 - videoSeconds(spec)); // how much longer the video may get
      if (sdrag.edge === "r") { const ne = clamp(g0.e + d, g0.s + MIN_SEG, Math.min(srcMax, g0.e + room)); setSdrag({ ...sdrag, e: ne }); }
      else { const ns = clamp(g0.s + d, Math.max(0, g0.s - room), g0.e - MIN_SEG); setSdrag({ ...sdrag, s: ns }); }
      return;
    }
    if (mdrag && sstart.current && spec.music) {
      const d = (sstart.current.x - e.clientX) / zoom; const m = spec.music; const cap = m.dur != null ? Math.max(0.5, m.dur - (m.start ?? 0)) : 3600;
      if (mdrag.mode === "move") setMdrag({ ...mdrag, at: clamp(sstart.current.s + d, 0, Math.max(0, total - 0.5)) });
      else setMdrag({ ...mdrag, end: clamp(sstart.current.e + d, 0.5, Math.min(cap, Math.max(0.5, total - (m.at ?? 0)))) });
      return;
    }
    if (!drag || !start.current) return;
    const d = (start.current.x - e.clientX) / zoom;
    if (drag.mode === "move") setDrag({ ...drag, at: clamp(start.current.at + d, 0, Math.max(0, vid - start.current.dur)) });
    else setDrag({ ...drag, dur: clamp(start.current.dur + d, MIN_DUR, Math.max(MIN_DUR, vid - start.current.at)) });
  };
  const up = () => {
    if (sdrag) commitSeg(sdrag.i, sdrag.edge, sdrag.s, sdrag.e);
    if (mdrag && spec.music) { const m = spec.music; setSpec((sp) => (sp.music ? { ...sp, music: mdrag.mode === "move" ? { ...sp.music, at: r2(mdrag.at) } : { ...sp.music, end: r2((m.start ?? 0) + mdrag.end) } } : sp)); }
    if (drag) commit(drag.key, drag.i, drag.at, drag.dur);
    setDrag(null); setSdrag(null); setMdrag(null); start.current = null; sstart.current = null;
  };

  const rows = TRACKS.filter((t) => lists[t.key].length > 0);
  const ticks: number[] = []; const step = total > 90 ? 10 : total > 30 ? 5 : 2;
  for (let t = 0; t <= total; t += step) ticks.push(t);

  return (
    <div dir="rtl" className="flex w-full shrink-0 flex-col border-t border-[var(--st-line)] bg-[var(--st-tl)] px-3.5 text-navy-900" style={{ height: open ? th : undefined }} ref={box}>
      <div role="separator" aria-orientation="horizontal" aria-label={L("اسحب لتكبير أو تصغير الخط الزمني")} title={L("اسحب لفوق أو لتحت لتغيير حجم الخط الزمني")} className="-mx-3.5 flex h-3 shrink-0 cursor-ns-resize items-center justify-center" style={{ touchAction: "none" }}
        onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); rs.current = { y: e.clientY, h: th }; }}
        onPointerMove={(e) => { if (rs.current) setTh(clamp(rs.current.h + (rs.current.y - e.clientY), 110, Math.round(window.innerHeight * 0.6))); }}
        onPointerUp={() => { rs.current = null; }} onPointerCancel={() => { rs.current = null; }}>
        <span className="h-1 w-12 rounded-full bg-[var(--st-muted)] opacity-50" />
      </div>
      <div className="grid h-9 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[var(--st-line)] text-[12px] text-subtle">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setOpen(!open)} className="font-semibold text-navy-900" aria-expanded={open}>{open ? "▾" : "▸"} {L("الخط الزمني")}</button>
          <span dir="ltr">{fmt(head)} / {fmt(total)}</span>
        </div>
        <label className="flex items-center gap-2">{L("تكبير")}<input type="range" min={8} max={80} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-32 accent-[#C9A45C]" aria-label={L("تكبير")} /></label>
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={splitHere} disabled={locked} title={locked ? L("القص مقفول لأن فيه تعليق صوتي") : L("قص الفيديو عند المؤشر الأحمر")} className="rounded-md border border-line px-2 py-0.5 text-navy-900 disabled:opacity-40">✂️ {L("قص هنا")}</button>
          {sel && <button type="button" onClick={remove} className="rounded-md border border-red-300 px-2 py-0.5 text-red-700">{L("حذف الطبقة")}</button>}
        </div>
      </div>
      {pick && !spec.music && (
        <div className="mb-2 flex flex-col gap-1 rounded-xl border border-line bg-white p-2 text-[12px]" dir="rtl">
          {tracks.map((tr) => <button key={tr.url} type="button" onClick={() => addMusic({ url: tr.url, name: tr.name, at: 0, volume: null })} className="rounded-lg px-3 py-1.5 text-start hover:bg-tint">🎵 {tr.name}</button>)}
          <label className="cursor-pointer rounded-lg px-3 py-1.5 font-semibold hover:bg-tint">{busy ? L("جاري الرفع…") : L("⬆️ ارفع صوت من جوالك")}<input type="file" accept="audio/*,video/mp4" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) addOwn(f); e.target.value = ""; }} /></label>
          {err && <p role="alert" className="px-3 text-red-700">{err}</p>}
        </div>
      )}
      {open && <div ref={scroller} dir="ltr" className="min-h-0 flex-1 overflow-auto py-1">
        <div dir="rtl" className="relative select-none" style={{ width: W, marginLeft: "auto" }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {/* ruler */}
          <div ref={rulerEl} className="relative h-5 cursor-pointer border-b border-line/60" style={{ marginRight: G, touchAction: "none" }} {...scrubHandlers}>
            {ticks.map((t) => <span key={t} className="absolute top-0 border-r border-line pr-1 text-[10px] text-subtle" style={{ right: x(t) }}>{fmt(t)}</span>)}
          </div>
          {/* video, voice, music */}
          <div className="relative h-[26px] border-b border-[var(--st-line)]" style={{ marginRight: G }}>
            <Lab>{L("الفيديو")}</Lab>
            {spec.intro.on && <div className="absolute top-1 h-[18px] rounded-md bg-gold-400/60 px-2 text-[10px] leading-[18px]" style={{ right: 0, width: x(intro) }}>{L("المقدمة")}</div>}
            {(() => {
              let off = 0;
              return spec.segments.map((g, i) => {
                const live = sdrag && sdrag.i === i ? { s: sdrag.s, e: sdrag.e } : g;
                const L0 = live.e - live.s; const left = x(intro + off); off += g.e - g.s;
                const on = sel?.key === "seg" && sel.i === i;
                return (
                  <div key={i} onPointerDown={(e) => { e.stopPropagation(); setSel({ key: "seg", i }); seek(intro + (off - (g.e - g.s)) + 0.01); }}
                    className={`absolute top-1 h-[18px] overflow-hidden whitespace-nowrap rounded-md px-3 text-[10px] font-extrabold leading-[18px] text-white ${i % 2 ? "bg-[#1D4ED8]" : "bg-[#2563EB]"} ${on ? "ring-2 ring-gold-500" : ""}`} style={{ right: left, width: Math.max(10, x(L0)) }}>
                    🎬 {i + 1}
                    <span onPointerDown={(e) => segDown(e, i, "l")} className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-navy-900/40" style={{ touchAction: "none" }} aria-label={L("قص من البداية")} />
                    <span onPointerDown={(e) => segDown(e, i, "r")} className="absolute left-0 top-0 h-full w-2 cursor-ew-resize bg-navy-900/40" style={{ touchAction: "none" }} aria-label={L("قص من النهاية")} />
                  </div>
                );
              });
            })()}
          </div>
          {spec.vo?.on && <div className="relative h-[26px] border-b border-[var(--st-line)]" style={{ marginRight: G }}><Lab>{L("الصوت")}</Lab><div className="absolute top-1 h-[18px] rounded-md bg-emerald-200 px-2 text-[10px] leading-[18px] text-emerald-900" style={{ right: x(intro), width: x(vid) }}>🎙️ {L("التعليق")}</div></div>}
          <div className="relative h-[26px] border-b border-[var(--st-line)]" style={{ marginRight: G }}>
            <Lab>{L("موسيقى")}</Lab>
            {spec.music ? (() => {
              const m = spec.music; const at = mdrag?.mode === "move" ? mdrag.at : m.at ?? 0; const len = mdrag?.mode === "len" ? mdrag.end : musicLen(m);
              const on = sel?.key === "music";
              return (
                <div onPointerDown={(e) => mDown(e, "move")} className={`absolute top-1 h-[18px] cursor-grab overflow-hidden whitespace-nowrap rounded-md bg-[#047857] px-2 text-[10px] font-extrabold leading-[18px] text-white active:cursor-grabbing ${on ? "ring-2 ring-gold-500" : ""}`} style={{ right: x(at), width: Math.max(14, x(len)), touchAction: "none" }}>
                  🎵 {m.name}
                  <span onPointerDown={(e) => mDown(e, "len")} className="absolute left-0 top-0 h-full w-2 cursor-ew-resize bg-white/40" style={{ touchAction: "none" }} aria-label={L("مدة الموسيقى")} />
                </div>
              );
            })() : (
              <div className="absolute top-1 h-[18px]" style={{ right: 0 }}>
                <button type="button" onClick={() => setPick(!pick)} className="h-[18px] rounded-md border border-dashed border-field px-3 text-[10px] font-semibold leading-none text-navy-900">＋ {L("إضافة موسيقى")}</button>
              </div>
            )}
          </div>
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
                    <div key={i} onPointerDown={(e) => down(e, t.key, i, "move")} style={{ right: x(intro + it.at), width: Math.max(14, x(it.dur)), top: 4 + ln[i] * LANE_H, height: 18, background: t.color, touchAction: "none" }}
                      className={`absolute cursor-grab overflow-hidden whitespace-nowrap rounded-md px-1.5 text-[10px] font-extrabold leading-[18px] text-white active:cursor-grabbing ${on ? "ring-2 ring-gold-500" : ""}`}
                      title={`${fmt(it.at)} → ${fmt(it.at + it.dur)}`} aria-label={L(t.label)}>
                      {t.name(it as unknown as Record<string, unknown>)}
                      <span onPointerDown={(e) => down(e, t.key, i, "len")} className="absolute left-0 top-0 h-full w-2 cursor-ew-resize bg-white/40" style={{ touchAction: "none" }} aria-label={L("مدة الطبقة")} />
                    </div>
                  );
                })}
              </div>
            );
          })}
          {rows.length === 0 && <p className="py-3 text-center text-[12px] text-subtle">{L("لسا ما فيه عناوين أو رسوم. أضفها من اللوحات تحت وتظهر هنا.")}</p>}
          {/* playhead: grab the red line anywhere to scrub */}
          <div ref={lineEl} {...scrubHandlers} className="absolute bottom-0 top-0 z-10 flex w-[15px] cursor-ew-resize justify-center" style={{ right: headRef.current * zoom + G - 7, touchAction: "none" }}><span className="pointer-events-none h-full w-px bg-red-500" /><span className="pointer-events-none absolute -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500" /></div>
        </div>
      </div>}
    </div>
  );
}
