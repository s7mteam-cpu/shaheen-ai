"use client";
/**
 * (313) «حركات وانتقالات» in the HTML studios («المونتاج المبتكر» and «الموشن المبتكر»):
 * the customer adds Opus motions at the playhead (over the whole picture or in a window) and Opus transitions at any second.
 * The motions play live over the preview (OpusPreview); the transitions are made with the video when it is saved.
 */
import { useEffect, useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { L } from "@/lib/i18n/ui";
import { OPUS_GROUPS, OPUS_PICK } from "@/remotion/opusPick";
import { OPUS_TRANSITIONS, OPUS_MIX } from "@/remotion/opusList";
import { opusMeta } from "@/remotion/OpusMotion";
import { OpusLayerComp, type OpusColors } from "@/remotion/OpusLayer";
import type { OpusCut, OpusItem, OpusPos } from "@/remotion/opusLayerData";

const FPS = 30;
const POS: [OpusPos, string][] = [["full", "الشاشة كلها"], ["top", "فوق"], ["center", "بالنص"], ["bottom", "تحت"]];
const r2 = (x: number) => Math.round(x * 100) / 100;
const titleOf = (id: string) => OPUS_PICK.find((x) => x[0] === id)?.[1] ?? id;
const cutName = (n: string) => OPUS_TRANSITIONS.find((x) => x[0] === n)?.[1] ?? n;

/** the motions drawn live over the studio's preview, following its clock */
export function OpusPreview({ items, t, playing, seconds, W, H, colors }: { items: OpusItem[]; t: number; playing: boolean; seconds: number; W: number; H: number; colors: OpusColors }) {
  const ref = useRef<PlayerRef>(null);
  const frames = Math.max(1, Math.ceil(seconds * FPS));
  useEffect(() => {
    const p = ref.current; if (!p) return;
    if (playing) { if (!p.isPlaying()) { p.seekTo(Math.round(t * FPS)); p.play(); } }
    else p.pause();
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const p = ref.current; if (!p) return;
    const want = Math.round(t * FPS);
    if (!playing || Math.abs(p.getCurrentFrame() - want) > 8) p.seekTo(Math.min(frames - 1, Math.max(0, want)));
  }, [t, playing, frames]);
  if (!items.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]" aria-hidden>
      <Player ref={ref} component={OpusLayerComp as never} inputProps={{ items, colors }} durationInFrames={frames} fps={FPS} compositionWidth={W} compositionHeight={H}
        style={{ width: "100%", height: "100%", background: "transparent" }} controls={false} clickToPlay={false} doubleClickToFullscreen={false} spaceKeyToPlayOrPause={false} loop={false} acknowledgeRemotionLicense />
    </div>
  );
}

/** the panel: motions and transitions, each at the playhead, each editable and removable */
export function OpusPanel({ items, setItems, cuts, setCuts, t, seconds, sceneStarts = [], onSeek }: {
  items: OpusItem[]; setItems: (v: OpusItem[]) => void; cuts: OpusCut[]; setCuts: (v: OpusCut[]) => void;
  t: number; seconds: number; sceneStarts?: number[]; onSeek: (s: number) => void;
}) {
  const at = r2(Math.max(0, Math.min(seconds - 1, t)));
  const add = (id: string) => {
    const p = OPUS_PICK.find((x) => x[0] === id), meta = opusMeta(id); if (!p || !meta) return;
    const len = Math.min(8, Math.max(2, p[4] / FPS));
    const it: OpusItem = { oid: id, s: at, e: r2(Math.min(seconds, at + len)), pos: meta.o ? "full" : "center", size: 0.7, tx: p[3].map((_, k) => [L("عنوان قوي"), L("سطر يشرح الفكرة"), L("اطلب الحين")][k] ?? "") };
    setItems([...items, it].slice(0, 12).sort((a, b) => a.s - b.s));
  };
  const set = (i: number, patch: Partial<OpusItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const addCut = (name: string, when = at) => { if (when < 0.6 || when > seconds - 0.6 || cuts.some((c) => Math.abs(c.t - when) < 1)) return false; setCuts([...cuts, { t: r2(when), name }].slice(0, 20).sort((a, b) => a.t - b.t)); return true; };
  const mixAll = () => {
    const list = sceneStarts.filter((s) => s >= 0.6 && s <= seconds - 0.6);
    const out: OpusCut[] = [];
    list.forEach((s, i) => { if (!out.some((c) => Math.abs(c.t - s) < 1)) out.push({ t: r2(s), name: OPUS_MIX[i % OPUS_MIX.length] }); });
    setCuts(out.slice(0, 20));
  };
  return (
    <div className="space-y-4 text-[13px]">
      <div>
        <p className="mb-1 font-bold">✨ {L("حركات احترافية")} ({OPUS_PICK.length})</p>
        <p className="mb-2 text-[12px] opacity-70">{L("تنضاف عند مكان المؤشر. اكتب نصوصها بالعربي أو بالإنجليزي، وكلمات الحركة بتمشي على لغة نصّك.")}</p>
        <select value="" onChange={(e) => add(e.target.value)} className="field w-full bg-white text-ink" aria-label={L("حركات احترافية")}>
          <option value="">{L("اختر حركة…")}</option>
          {OPUS_GROUPS.map(([g, label]) => (
            <optgroup key={g} label={L(label)}>{OPUS_PICK.filter((x) => x[2] === g).map((x) => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</optgroup>
          ))}
        </select>
        <div className="mt-2 space-y-2">
          {items.map((it, i) => {
            const p = OPUS_PICK.find((x) => x[0] === it.oid);
            return (
              <div key={`${it.oid}-${i}`} className="rounded-xl border border-current/20 bg-black/5 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => onSeek(it.s)} className="truncate font-semibold hover:underline">{titleOf(it.oid)}</button>
                  <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="rounded-md border border-current/25 px-2 py-0.5 text-[12px]" aria-label={L("احذف")}>🗑</button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="block">{L("من ثانية")}<input type="number" step={0.1} min={0} max={seconds} value={it.s} onChange={(e) => { const s = r2(Math.max(0, Math.min(seconds - 0.5, Number(e.target.value) || 0))); set(i, { s, e: Math.max(it.e, s + 0.5) }); }} className="field mt-1 w-full bg-white text-ink" /></label>
                  <label className="block">{L("إلى ثانية")}<input type="number" step={0.1} min={0} max={seconds} value={it.e} onChange={(e) => set(i, { e: r2(Math.min(seconds, Math.max(it.s + 0.5, Number(e.target.value) || 0))) })} className="field mt-1 w-full bg-white text-ink" /></label>
                  <label className="block">{L("مكانها")}<select value={it.pos} onChange={(e) => set(i, { pos: e.target.value as OpusPos })} className="field mt-1 w-full bg-white text-ink">{POS.map(([v, n]) => <option key={v} value={v}>{L(n)}</option>)}</select></label>
                  {it.pos !== "full" && <label className="block">{L("حجمها")} {Math.round(it.size * 100)}%<input type="range" min={0.35} max={1} step={0.05} value={it.size} onChange={(e) => set(i, { size: Number(e.target.value) })} className="mt-2 w-full" /></label>}
                </div>
                {(p?.[3] ?? []).map((k, n) => (
                  <input key={k} value={it.tx[n] ?? ""} maxLength={80} placeholder={k} onChange={(e) => { const tx = [...it.tx]; tx[n] = e.target.value; set(i, { tx }); }} className="field mt-2 w-full bg-white text-ink" />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="border-t border-current/20 pt-3">
        <p className="mb-1 font-bold">🎬 {L("انتقالات احترافية")} ({OPUS_TRANSITIONS.length})</p>
        <p className="mb-2 text-[12px] opacity-70">{L("الانتقال بصير عند مكان المؤشر: اللي قبله بيطلع واللي بعده بيدخل. بيبان بالفيديو بعد ما تحفظ، ومدة الفيديو ما بتتغيّر.")}</p>
        <div className="flex gap-2">
          <select value="" onChange={(e) => { if (e.target.value && !addCut(e.target.value)) alert(L("في انتقال قريب من هالثانية، أو المؤشر قريب كثير من البداية أو النهاية.")); }} className="field flex-1 bg-white text-ink" aria-label={L("انتقالات احترافية")}>
            <option value="">{L("أضف انتقال هنا…")}</option>
            {OPUS_TRANSITIONS.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
          </select>
          {sceneStarts.length > 0 && <button type="button" onClick={mixAll} className="rounded-lg border border-current/25 px-3 py-1.5">🎲 {L("منوّع بين كل المشاهد")}</button>}
        </div>
        <div className="mt-2 space-y-1.5">
          {cuts.map((c, i) => (
            <div key={`${c.t}-${i}`} className="flex items-center gap-2 rounded-lg border border-current/20 bg-black/5 px-2 py-1.5">
              <button type="button" onClick={() => onSeek(c.t)} className="w-14 shrink-0 text-start tabular-nums hover:underline">{c.t.toFixed(1)}s</button>
              <select value={c.name} onChange={(e) => setCuts(cuts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="field flex-1 bg-white py-1 text-ink" aria-label={cutName(c.name)}>
                {OPUS_TRANSITIONS.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
              </select>
              <button type="button" onClick={() => setCuts(cuts.filter((_, j) => j !== i))} className="rounded-md border border-current/25 px-2 py-0.5 text-[12px]" aria-label={L("احذف")}>🗑</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
