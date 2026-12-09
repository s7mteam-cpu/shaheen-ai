"use client";
import { useCallback, useEffect, useState } from "react";
import { L, LT } from "@/lib/i18n/ui";

/** «صدّر بمقاس وجودة» (278): the customer picks a size, a quality and how the picture fills the new frame, sees it live, and exports for free.
 *  Shared by every video studio: it only needs the job id of a finished video. */
type Ex = { id: string; aspect: string; res: number; fit: "fill" | "fit"; status: string; url?: string; bytes?: number; w?: number; h?: number; light?: boolean; up?: boolean };
const ASPECTS: [string, string][] = [["9:16", "ريلز وستوري"], ["1:1", "مربع"], ["4:5", "بوست"], ["16:9", "يوتيوب"]];
const RES: [number, string][] = [[720, "720p"], [1080, "1080p"], [2160, "4K"]];
const mb = (b?: number) => (b ? `${(b / 1048576).toFixed(1)} MB` : "");

export function ExportPanel({ jobId, seconds = 0 }: { jobId: string; seconds?: number }) {
  const [aspect, setAspect] = useState("16:9");
  const [res, setRes] = useState(1080);
  const [fit, setFit] = useState<"fill" | "fit">("fit");
  const [src, setSrc] = useState("");
  const [list, setList] = useState<Ex[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`/api/export?jobId=${jobId}`).catch(() => null);
    const d = r?.ok ? await r.json().catch(() => null) : null;
    if (d) { setSrc((s) => s || d.srcUrl || ""); setList(d.exports ?? []); }
    return d as { exports?: Ex[] } | null;
  }, [jobId]);
  useEffect(() => { void load(); }, [load]);
  const waiting = list.some((e) => e.status === "queued" || e.status === "running");
  useEffect(() => { if (!waiting) return; const id = setInterval(() => void load(), 4000); return () => clearInterval(id); }, [waiting, load]);

  async function go() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/export", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, aspect, res, fit }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "تعذّر التصدير.");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "تعذّر التصدير."); } finally { setBusy(false); }
  }
  const [aw, ah] = aspect.split(":").map(Number);
  const chip = (on: boolean) => `rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold ${on ? "border-[var(--st-gold,#B8913F)] bg-[var(--st-on-bg,rgba(201,164,92,.14))] text-[var(--st-gold,#B8913F)]" : "border-[var(--st-line,#D8DEE8)] text-[var(--st-muted,#6B7484)]"}`;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[12px] font-bold text-[var(--st-muted,#6B7484)]">{L("📐 المقاس")}</span>
      <div className="flex flex-wrap gap-1.5">{ASPECTS.map(([k, n]) => <button key={k} type="button" className={chip(aspect === k)} onClick={() => setAspect(k)}>{k} <span className="font-normal">· {L(n)}</span></button>)}</div>
      <span className="text-[12px] font-bold text-[var(--st-muted,#6B7484)]">{L("✨ الجودة")}</span>
      <div className="flex flex-wrap gap-1.5">{RES.map(([k, n]) => <button key={k} type="button" className={chip(res === k)} onClick={() => setRes(k)}>{n}</button>)}</div>
      <span className="text-[12px] font-bold text-[var(--st-muted,#6B7484)]">{L("🖼 طريقة الملء")}</span>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(fit === "fit")} onClick={() => setFit("fit")}>{L("الصورة كاملة + خلفية مغبّشة")}</button>
        <button type="button" className={chip(fit === "fill")} onClick={() => setFit("fill")}>{L("قص يملأ الإطار")}</button>
      </div>
      {/* the live preview: the same cut or blurred fill the export will make */}
      {src && <div className="mx-auto w-full max-w-[240px]">
        <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: `${aw} / ${ah}` }}>
          {fit === "fit" && <video src={src} muted autoPlay loop playsInline aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-80" style={{ filter: "blur(14px) brightness(.9)" }} />}
          <video src={src} muted autoPlay loop playsInline className={`absolute inset-0 h-full w-full ${fit === "fit" ? "object-contain" : "object-cover"}`} />
        </div>
        <p className="mt-1 text-center text-[11px] text-[var(--st-muted,#6B7484)]">{L("معاينة")} {aspect}</p>
      </div>}
      {res === 2160 && <p className="text-[11.5px] leading-5 text-[var(--st-muted,#6B7484)]">{L("4K بياخد وقت أطول بالتجهيز، والفيديو الطويل (أكثر من دقيقة تقريباً) ينضغط ليناسب حد التخزين، فيطلع أخف من 4K الكامل.")}{seconds > 60 ? ` ${L("فيديوك طويل، فتوقّع دقائق.")}` : ""}</p>}
      <button type="button" disabled={busy} onClick={go} className="rounded-xl bg-[var(--st-gold,#B8913F)] px-4 py-2 text-[13px] font-bold text-[#0B1D36] disabled:opacity-50">{busy ? L("لحظات…") : LT(`⬇ صدّر ${aspect} بجودة ${RES.find((r) => r[0] === res)?.[1]} (ببلاش)`, `⬇ Export ${aspect} at ${RES.find((r) => r[0] === res)?.[1]} (free)`)}</button>
      {err && <p className="text-[12px] text-red-600">{L(err)}</p>}
      {list.length > 0 && <div className="flex flex-col gap-1.5 border-t border-[var(--st-line,#D8DEE8)] pt-2">
        {[...list].reverse().map((e) => (
          <div key={e.id} className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold">{e.aspect} · {RES.find((r) => r[0] === e.res)?.[1]} · {L(e.fit === "fit" ? "كاملة" : "قص")}</span>
            {e.status === "done" && e.url ? <a href={e.url} download className="ms-auto font-bold text-[var(--st-gold,#B8913F)]">⬇ {L("نزّل")} {mb(e.bytes)}</a>
              : e.status === "failed" ? <span className="ms-auto text-red-600">{L("ما زبط، جرّب مرة ثانية")}</span>
              : <span className="ms-auto text-[var(--st-muted,#6B7484)]">{L(e.status === "running" ? "يتجهز…" : "بالطابور…")}</span>}
            {e.status === "done" && (e.light || e.up) && <span className="w-full text-[11px] text-[var(--st-muted,#6B7484)]">{e.light ? L("انضغط شوي ليناسب حد التخزين.") : ""} {e.up ? L("الفيديو الأصلي أصغر من هالجودة، فانكبّر.") : ""}</span>}
          </div>))}
      </div>}
    </div>
  );
}
