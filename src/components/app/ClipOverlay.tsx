"use client";
import { useEffect, useRef } from "react";

/** «مقاطعك» live in the studio preview: the customer's own clips drawn over the preview exactly where the export lays them (same sizes, places,
 * slide-in, float and orbit as worker/fxclips.mjs layMine), so a change of place, size, motion or time is seen at once, before exporting. */
export type LiveClip = { id: string; url: string; s: number; e: number; mode?: string; pos?: string; size?: string; motion?: string; phase?: number; cx?: number; cy?: number; from?: number; off?: boolean; bg?: boolean; box?: { x: number; y: number; w: number; h: number } | null; enter?: string };

const SZ: Record<string, [number, number]> = { s: [30, 25], m: [44, 36], l: [62, 50] };

export function ClipOverlay({ clips, t, playing }: { clips: LiveClip[]; t: number; playing: boolean }) {
  const refs = useRef<Record<string, HTMLVideoElement | null>>({});
  useEffect(() => {
    for (const c of clips) {
      const v = refs.current[c.id]; if (!v) continue;
      const on = !c.off && t >= c.s && t < c.e;
      if (!on) { if (!v.paused) v.pause(); continue; }
      const want = (c.from ?? 0) + (t - c.s);
      if (Math.abs(v.currentTime - want) > 0.25) v.currentTime = want;
      if (playing && v.paused) void v.play().catch(() => {});
      if (!playing && !v.paused) v.pause();
    }
  }, [clips, t, playing]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {(() => { // «خلفية سادة» behind a window (as the export): the picture behind melts into a soft darker blur
        const on = clips.filter((c) => !c.off && c.bg === true && c.mode !== "full" && t >= c.s && t < c.e);
        if (!on.length) return null;
        const s = Math.min(...on.map((c) => c.s)), e = Math.max(...on.map((c) => c.e)), op = Math.max(0, Math.min(1, (t - s) / 0.35, (e - t) / 0.35));
        return <div className="absolute inset-0" style={{ opacity: op, backdropFilter: "blur(28px) brightness(0.88) saturate(0.85)", WebkitBackdropFilter: "blur(28px) brightness(0.88) saturate(0.85)" }} />;
      })()}
      {clips.map((c) => {
        const on = !c.off && t >= c.s && t < c.e, rel = t - c.s, left = c.e - t, D = 0.35;
        if (c.mode === "full") {
          const k = rel < 0.3 ? Math.pow(1 - rel / 0.3, 3) : left < 0.3 ? -Math.pow(1 - left / 0.3, 3) : 0; // the same push in and out as the export
          return <video key={c.id} ref={(el) => { refs.current[c.id] = el; }} src={c.url} muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" style={{ display: on ? "block" : "none", transform: `translateX(${k * 100}%)` }} />;
        }
        if (c.box) { // the designer's exact box (as the export): the clip fits inside it, fades in, with a short slide when he chose one
          const k = rel < 0.4 ? Math.pow(1 - rel / 0.4, 3) : 0, op2 = Math.max(0, Math.min(1, rel / 0.4, left / 0.4)), d = 8 * k;
          const dx = c.enter === "left" ? -d : c.enter === "right" ? d : 0, dy = c.enter === "up" ? d : c.enter === "down" ? -d : 0;
          return (
            <div key={c.id} className="absolute flex items-center justify-center" style={{ display: on ? "flex" : "none", left: `${c.box.x * 100 + dx}%`, top: `${c.box.y * 100 + dy}%`, width: `${c.box.w * 100}%`, height: `${c.box.h * 100}%`, opacity: op2 }}>
              <video ref={(el) => { refs.current[c.id] = el; }} src={c.url} muted playsInline preload="auto" className="max-h-full max-w-full rounded-[10px] object-contain" style={{ boxShadow: "0 0 0 3px #fff, 0 6px 18px rgba(0,0,0,.35)" }} />
            </div>
          );
        }
        const [bw, bh] = SZ[c.size ?? "m"] ?? SZ.m;
        const pos = c.pos || "right";
        const hx = ["left", "tl", "bl"].includes(pos) ? "l" : ["right", "tr", "br"].includes(pos) ? "r" : "c";
        const vy = ["top", "tl", "tr"].includes(pos) ? "t" : ["bottom", "bl", "br"].includes(pos) ? "b" : pos === "center" ? "c" : "t";
        let x = hx === "l" ? 5 : hx === "r" ? 95 - bw : (100 - bw) / 2, y = vy === "t" ? 10 : vy === "b" ? 70 - bh : (100 - bh) / 2;
        let op = 1;
        if (c.motion === "orbit") {
          const a = ((2 * Math.PI) / 9) * rel + (c.phase ?? 0) * 2 * Math.PI;
          const cx = (c.cx ?? 0.5) * 100, cy = (c.cy ?? 0.4) * 100, rx = Math.max(0, Math.min(34, cx - bw / 2 - 5.5, 100 - cx - bw / 2 - 5.5)), ry = Math.max(0, Math.min(20, cy - bh / 2 - 5.5, 100 - cy - bh / 2 - 5.5)); // never past the frame, as the export
          x = cx + rx * Math.cos(a) - bw / 2; y = cy + ry * Math.sin(a) - bh / 2;
          op = Math.min(1, rel / D, left / D);
        } else {
          if (c.motion === "float") y += 1.2 * Math.sin(2.1 * rel + (c.phase ?? 0) * 6.28);
          if (hx === "c") op = Math.min(1, rel / D, left / D);
          else { const out = hx === "l" ? -(x + bw) : 100 - x; const k = rel < D ? Math.pow(1 - rel / D, 3) : left < D ? Math.pow(1 - left / D, 3) : 0; x += out * k; }
        }
        return (
          <div key={c.id} className="absolute flex" style={{ display: on ? "flex" : "none", left: `${x}%`, top: `${y}%`, width: `${bw}%`, height: `${bh}%`, opacity: Math.max(0, op), justifyContent: hx === "l" ? "flex-start" : hx === "r" ? "flex-end" : "center", alignItems: vy === "b" ? "flex-end" : vy === "c" ? "center" : "flex-start" }}>
            <video ref={(el) => { refs.current[c.id] = el; }} src={c.url} muted playsInline preload="auto" className="max-h-full max-w-full rounded-[10px] object-contain" style={{ boxShadow: "0 0 0 3px #fff, 0 6px 18px rgba(0,0,0,.35)" }} />
          </div>
        );
      })}
    </div>
  );
}
