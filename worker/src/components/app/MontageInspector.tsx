"use client";
import { L } from "@/lib/i18n/ui";
import { TITLE_STYLES, STICKER_FX, type MontageSpec, type Music } from "@/remotion/montage";
import type { TSel } from "@/components/app/MontageTimeline";

type Item = { at: number; dur: number } & Record<string, unknown>;
const Lbl = ({ children }: { children: React.ReactNode }) => <span className="text-[12px] font-semibold text-subtle">{children}</span>;

/** Properties of whatever is selected on the timeline (right side, like the pro editors): edit it, or delete it. */
export function MontageInspector({ spec, setSpec, sel, setSel }: { spec: MontageSpec; setSpec: (f: (p: MontageSpec) => MontageSpec) => void; sel: TSel; setSel: (s: TSel) => void }) {
  if (!sel) return <p className="text-[13px] leading-6 text-subtle">{L("اضغط على أي طبقة بالخط الزمني (عنوان، ستيكر، موسيقى، مقطع…) وتطلع هنا خياراتها.")}</p>;
  const { key, i } = sel;

  if (key === "music") {
    const m = spec.music; if (!m) return null;
    const set = (p: Partial<Music>) => setSpec((sp) => (sp.music ? { ...sp, music: { ...sp.music, ...p } } : sp));
    const vols: [number | null, string][] = [[null, "تلقائي (تنخفض مع الكلام)"], [0.15, "هادئة"], [0.35, "متوسطة"], [0.7, "عالية"]];
    return (
      <div className="flex flex-col gap-3">
        <Lbl>{L("الموسيقى")}</Lbl><p className="text-[14px] font-semibold">🎵 {m.name}</p>
        <Lbl>{L("مستوى الصوت")}</Lbl>
        <div className="flex flex-wrap gap-2">{vols.map(([v, l]) => <button key={l} type="button" className="chip" aria-pressed={(m.volume ?? null) === v} onClick={() => set({ volume: v })}>{L(l)}</button>)}</div>
        <Lbl>{L("تدرّج الدخول والخروج")}</Lbl>
        <div className="flex flex-wrap gap-2">{[0, 1, 2].map((f) => <button key={f} type="button" className="chip" aria-pressed={(m.fadeOut ?? 0) === f && (m.fadeIn ?? 0) === f} onClick={() => set({ fadeIn: f, fadeOut: f })}>{f === 0 ? L("بدون") : `${f}s`}</button>)}</div>
        <button type="button" onClick={() => { setSpec((sp) => ({ ...sp, music: null })); setSel(null); }} className="btn border border-red-300 py-2 text-[13px] text-red-700">🗑️ {L("حذف الموسيقى")}</button>
      </div>
    );
  }
  if (key === "seg") {
    const g = spec.segments[i]; if (!g) return null;
    return (
      <div className="flex flex-col gap-3">
        <Lbl>{L("مقطع من الفيديو")} {i + 1}</Lbl>
        <p className="text-[13px] text-subtle" dir="ltr">{g.s.toFixed(1)}s → {g.e.toFixed(1)}s · {(g.e - g.s).toFixed(1)}s</p>
        <p className="text-[12px] leading-6 text-subtle">{L("اسحب طرفي المقطع على الخط الزمني للقص، أو حرّك المؤشر الأحمر واضغط «✂️ قص هنا». «حذف الطبقة» فوق يمسح المقطع.")}</p>
      </div>
    );
  }
  const list = ((spec as unknown as Record<string, Item[] | undefined>)[key] ?? []) as Item[];
  const it = list[i]; if (!it) return null;
  const patch = (p: Record<string, unknown>) => setSpec((sp) => ({ ...sp, [key]: (((sp as unknown as Record<string, Item[] | undefined>)[key]) ?? []).map((x, j) => (j === i ? { ...x, ...p } : x)) }) as MontageSpec);
  const del = () => { setSpec((sp) => ({ ...sp, [key]: (((sp as unknown as Record<string, Item[] | undefined>)[key]) ?? []).filter((_, j) => j !== i) }) as MontageSpec); setSel(null); };
  const timing = <p className="text-[12px] text-subtle" dir="ltr">{it.at.toFixed(1)}s → {(it.at + it.dur).toFixed(1)}s</p>;
  const delBtn = <button type="button" onClick={del} className="btn border border-red-300 py-2 text-[13px] text-red-700">🗑️ {L("مسح العنصر من الفيديو")}</button>;

  if (key === "titles") return (
    <div className="flex flex-col gap-3">
      <Lbl>{L("نص العنوان على الفيديو")}</Lbl>
      <input value={String(it.text ?? "")} onChange={(e) => patch({ text: e.target.value.slice(0, 60) })} className="field" />
      <Lbl>{L("الشكل")}</Lbl>
      <div className="flex flex-wrap gap-2">{TITLE_STYLES.map(([s, l]) => <button key={s} type="button" className="chip" aria-pressed={(it.style ?? "pill") === s} onClick={() => patch({ style: s })}>{L(l)}</button>)}</div>
      <Lbl>{L("المكان")}</Lbl>
      <div className="flex gap-2">{([["top", "فوق"], ["center", "بالنص"]] as const).map(([p, l]) => <button key={p} type="button" className="chip" aria-pressed={it.pos === p} onClick={() => patch({ pos: p })}>{L(l)}</button>)}</div>
      {timing}{delBtn}
    </div>
  );
  if (key === "stickers") return (
    <div className="flex flex-col gap-3">
      <Lbl>{L("الستيكر")}</Lbl>
      <div className="flex flex-wrap gap-2">{STICKER_FX.map(([s, l]) => <button key={s} type="button" className="chip" aria-pressed={it.id === s} onClick={() => patch({ id: s })}>{L(l)}</button>)}</div>
      <Lbl>{L("الحجم")}</Lbl>
      <input type="range" min={0.5} max={2} step={0.1} value={Number(it.size ?? 1)} onChange={(e) => patch({ size: Number(e.target.value) })} className="accent-[#C9A45C]" />
      {timing}{delBtn}
    </div>
  );
  if (key === "zooms") return (
    <div className="flex flex-col gap-3">
      <Lbl>{L("قوة الزووم")} ×{Number(it.scale ?? 1).toFixed(2)}</Lbl>
      <input type="range" min={1} max={1.6} step={0.02} value={Number(it.scale ?? 1)} onChange={(e) => patch({ scale: Number(e.target.value) })} className="accent-[#C9A45C]" />
      {timing}{delBtn}
    </div>
  );
  if (key === "graphics" && typeof it.text === "string") return (
    <div className="flex flex-col gap-3">
      <Lbl>{L("نص المشهد المتحرك")}</Lbl>
      <input value={it.text} onChange={(e) => patch({ text: e.target.value })} className="field" />
      {timing}{delBtn}
    </div>
  );
  return <div className="flex flex-col gap-3"><Lbl>{key === "emojis" ? String(it.e ?? "") : L("عنصر")}</Lbl>{timing}{delBtn}</div>;
}
