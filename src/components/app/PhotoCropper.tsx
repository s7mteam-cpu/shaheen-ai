"use client";
import { L } from "@/lib/i18n/ui";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

type R = { x: number; y: number; w: number; h: number }; // fractions of the picture
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const RATIOS: [string, number | null][] = [["حر", null], ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16], ["16:9", 16 / 9], ["3:4", 3 / 4]];

/** «قصّ الصورة»: before his picture goes into the design, the customer keeps only the part he wants (free shape or a fixed ratio). Returns a JPEG file. */
export function PhotoCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (f: File) => void }) {
  const [url] = useState(() => URL.createObjectURL(file));
  const img = useRef<HTMLImageElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [r, setR] = useState<R>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const [ratio, setRatio] = useState<number | null>(null);
  const drag = useRef<{ mode: "move" | "size"; sx: number; sy: number; r: R } | null>(null);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  // a fixed ratio (of the real picture) → the biggest box of that shape, centred
  const fit = (q: number | null, n = nat) => {
    setRatio(q);
    if (!q || !n) return;
    const pic = n.w / n.h;
    let w = 0.9, h = (w * pic) / q;
    if (h > 0.9) { h = 0.9; w = (h * q) / pic; }
    setR({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };
  const down = (mode: "move" | "size") => (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { mode, sx: e.clientX, sy: e.clientY, r }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, box = wrap.current?.getBoundingClientRect();
    if (!d || !box || !nat) return;
    const dx = (e.clientX - d.sx) / box.width, dy = (e.clientY - d.sy) / box.height;
    if (d.mode === "move") setR({ ...d.r, x: clamp(d.r.x + dx, 0, 1 - d.r.w), y: clamp(d.r.y + dy, 0, 1 - d.r.h) });
    else {
      let w = clamp(d.r.w + dx, 0.08, 1 - d.r.x), h = clamp(d.r.h + dy, 0.08, 1 - d.r.y);
      if (ratio) { const pic = nat.w / nat.h; h = (w * pic) / ratio; if (d.r.y + h > 1) { h = 1 - d.r.y; w = (h * ratio) / pic; } }
      setR({ ...d.r, w, h });
    }
  };
  const done = async () => {
    const im = img.current; if (!im || !nat) return;
    const sw = r.w * nat.w, sh = r.h * nat.h, k = Math.min(1, 2400 / Math.max(sw, sh));
    const c = document.createElement("canvas"); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext("2d"); if (!g) return;
    g.drawImage(im, r.x * nat.w, r.y * nat.h, sw, sh, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.92));
    if (blob) onDone(new File([blob], "photo.jpg", { type: "image/jpeg" }));
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] grid place-items-center bg-black/70 p-4">
      <div className="card flex max-h-[92dvh] w-full max-w-2xl flex-col gap-3 overflow-auto p-5">
        <h3 className="text-[16px] font-bold text-navy-900">{L("قصّ الصورة: اختار الجزء اللي يبين بالتصميم")}</h3>
        <div className="flex flex-wrap gap-2">{RATIOS.map(([l, q]) => <button key={l} type="button" aria-pressed={ratio === q} onClick={() => fit(q)} className="chip">{L(l)}</button>)}</div>
        <div ref={wrap} dir="ltr" className="relative mx-auto w-fit touch-none select-none" onPointerMove={move} onPointerUp={() => (drag.current = null)}>
          <img ref={img} src={url} alt="" className="block max-h-[56dvh] max-w-full" onLoad={(e) => { const n = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }; setNat(n); }} />
          {nat && <div className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,.55)]" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }} onPointerDown={down("move")}>
            <span className="absolute -bottom-2.5 -right-2.5 size-5 cursor-nwse-resize rounded-full border-2 border-white bg-gold-500" onPointerDown={down("size")} />
          </div>}
        </div>
        <p className="text-[12.5px] text-subtle">{L("اسحب المربع لتحريكه، واسحب الدائرة لتكبيره أو تصغيره.")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-gold px-5 py-2.5" disabled={!nat} onClick={done}>{L("✓ استخدم هذا الجزء")}</button>
          <button type="button" className="btn btn-outline px-5 py-2.5" onClick={() => onDone(file)}>{L("استخدم الصورة كاملة")}</button>
          <button type="button" className="btn btn-outline px-5 py-2.5" onClick={onCancel}>{L("إلغاء")}</button>
        </div>
      </div>
    </div>
  );
}
