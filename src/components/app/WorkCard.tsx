"use client";
import { L, LT } from "@/lib/i18n/ui";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Progress } from "@/components/app/Progress";
import { Icon } from "@/components/Icon";
import { IgCardButton } from "@/components/app/Instagram";

export type WorkFile = { url: string; type: string; caption?: string };
export type Work = { /** (324) a draft with no finished video yet: his own uploaded video, shown as the card's picture */ cover?: string; id: string; title: string | null; tool_id: string; toolName: string; status: string; created_at: string; files: WorkFile[]; error?: string | null; progress?: number; plan?: { day: string; date: string; format: string }; expired?: boolean; daysLeft?: number };

/**
 * (324) a work's video with its own «⛶ كبّر / ✕ صغّر» button: the same button (or Esc, or a double tap) brings it back
 * to the card. The browser's own full-screen button is hidden here: on some computers it opened the video in full
 * screen and pressing it again did nothing, so the customer could only get back with the browser's back arrow.
 * The card shows a picture from the video (half a second in) instead of a black box, so he sees what each video is.
 */
function CardVideo({ url, className = "" }: { url: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!box.current && document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggle = () => {
    const el = box.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
    else if (el.requestFullscreen) void el.requestFullscreen().catch(() => null);
    else (el.querySelector("video") as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.(); // iPhone: its own player, closed with its own «تم»
  };
  return (
    <div ref={box} className={`relative bg-black ${full ? "flex items-center justify-center" : ""}`}>
      <video src={url.includes("#") ? url : `${url}#t=0.5`} controls playsInline preload="metadata" controlsList="nofullscreen" disablePictureInPicture onDoubleClick={toggle} className={full ? "h-full max-h-screen w-full object-contain" : `w-full bg-black ${className}`} />
      <button type="button" onClick={toggle} aria-label={full ? L("صغّر") : L("كبّر الشاشة")} title={full ? L("صغّر") : L("كبّر الشاشة")}
        className={`absolute z-[3] flex items-center justify-center rounded-full bg-black/60 font-bold text-white ${full ? "end-5 top-5 h-12 min-w-12 px-4 text-[15px]" : "bottom-14 end-3 h-9 w-9 text-[16px]"}`}>
        {full ? `✕ ${L("صغّر")}` : "⛶"}
      </button>
    </div>
  );
}

export function Media({ f, className = "" }: { f: WorkFile; className?: string }) {
  if (f.type.startsWith("video")) return <CardVideo url={f.url} className={className} />;
  if (f.type.startsWith("audio")) return <div className={`flex items-center bg-tint p-4 ${className}`}><audio src={f.url} controls className="w-full" /></div>;
  if (f.type && !f.type.startsWith("image")) {
    // a document (PDF, PowerPoint, Word…): a file tile instead of a broken picture
    const ext = f.type.includes("pdf") ? "PDF" : f.type.includes("presentation") ? "PPTX" : f.type.includes("word") ? "DOCX" : f.type.includes("sheet") || f.type.includes("excel") ? "XLSX" : f.type.includes("zip") ? "ZIP" : "FILE";
    return <div className={`flex flex-col items-center justify-center gap-2 bg-tint p-6 text-ink ${className}`} style={{ minHeight: 160 }}><span className="text-[40px]" aria-hidden>📄</span><b className="text-[15px]">{ext}</b></div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={f.url} alt="" loading="lazy" decoding="async" className={`w-full object-cover ${className}`} />;
}

const status: Record<string, [string, string]> = {
  draft: ["مسودة — كمّل التعديل", "bg-tint text-navy-700"],
  queued: ["في الانتظار", "bg-gold-100 text-navy-900"],
  running: ["قيد التنفيذ", "bg-tint text-navy-700"],
  done: ["جاهز", "bg-emerald-50 text-emerald-800"],
  failed: ["فشل — رجعت الريش", "bg-red-50 text-red-800"],
};

/** (302) the 🗑️ on the card's corner deletes the work (asks first), on the home page and in «أعمالي». onDelete = told after it is gone. */
/** pick = «حدّد واحذف» (321): while on, the corner shows a tick box instead of the 🗑️ */
export function WorkCard({ w: initial, onDelete, pick }: { w: Work; onDelete?: (id: string) => void; pick?: { on: boolean; picked: boolean; toggle: () => void } }) {
  const [w, setW] = useState(initial);
  const [ask, setAsk] = useState(false);
  const [gone, setGone] = useState(false);
  const [busyDel, setBusyDel] = useState(false);
  const [delErr, setDelErr] = useState("");
  const router = useRouter();
  async function remove() {
    setBusyDel(true);
    const r = await fetch(`/api/jobs/${w.id}`, { method: "DELETE" }).then((x) => x.json()).catch(() => null);
    setBusyDel(false); setAsk(false);
    if (!r?.ok) { setDelErr(r?.error || L("ما قدرنا نحذفه الحين. جرّب مرة ثانية.")); setTimeout(() => setDelErr(""), 5000); return; }
    setGone(true); onDelete?.(w.id); router.refresh();
  }
  const pending = w.status === "queued" || w.status === "running";
  // Live progress while it is being made.
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/jobs/${w.id}`).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json();
      setW((x) => ({ ...x, status: d.status, progress: d.progress ?? x.progress, error: d.error, files: (d.files ?? []).map((f: WorkFile) => ({ url: f.url, type: f.type, caption: f.caption })) }));
    }, 4000);
    return () => clearInterval(t);
  }, [pending, w.id]);
  const first = w.files[0];
  const [label, cls] = status[w.status] ?? status.queued;
  if (gone) return null;
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="relative aspect-[16/10] bg-tint sm:aspect-square">
        {w.expired ? <div className="flex h-full flex-col items-center justify-center gap-2 p-5 text-center text-sm text-subtle"><span className="text-[34px]" aria-hidden>🕒</span>{L("انتهت مدة حفظ هذا الملف وتم حذفه")}</div> : first ? <Media f={first} className="h-full" /> : pending ? <div className="flex h-full items-center p-5"><Progress value={w.progress ?? 0} label={w.status === "queued" && !w.progress ? L("في الطابور…") : L("جاري المعالجة…")} /></div> : w.cover ? <CardVideo url={w.cover} className="h-full" /> : <div className="flex h-full items-center justify-center text-sm text-subtle">{L(label)}…</div>}
        <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{L(label)}</span>
        {pick?.on && !pending && <button type="button" role="checkbox" aria-checked={pick.picked} aria-label={L("حدّد")} onClick={pick.toggle} className={`absolute inset-0 z-[2] flex items-start justify-start p-3 ${pick.picked ? "bg-navy-900/25" : ""}`}><span className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 text-[18px] font-bold shadow ${pick.picked ? "border-navy-800 bg-navy-800 text-white" : "border-white bg-white/90 text-transparent"}`}>✓</span></button>}
        {delErr && <span role="alert" className="absolute inset-x-3 bottom-3 z-[3] rounded-lg bg-red-600 px-3 py-2 text-center text-[13px] font-bold text-white">{delErr}</span>}
        {!pick?.on && !pending && !ask && <button type="button" aria-label={L("حذف")} title={L("حذف")} onClick={() => setAsk(true)} className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-red-700 shadow ring-1 ring-black/10 hover:bg-red-50"><Icon name="trash" size={16} /></button>}
        {ask && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy-900/80 p-4 text-center text-white">
            <b className="text-[15px]">{L("حذف هذا العمل نهائياً؟")}</b>
            <div className="flex gap-2">
              <button type="button" onClick={remove} disabled={busyDel} className="rounded-full bg-red-600 px-4 py-2 text-[13px] font-bold disabled:opacity-60">{busyDel ? L("جاري الحذف...") : L("إي، احذف")}</button>
              <button type="button" onClick={() => setAsk(false)} className="rounded-full bg-white px-4 py-2 text-[13px] font-bold text-navy-900">{L("لا")}</button>
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1.5 p-3.5">
        {w.plan && <span className="w-fit rounded-full bg-gold-100 px-2.5 py-0.5 text-[12px] font-bold text-navy-900">📅 {w.plan.day} {w.plan.date}</span>}
        <h3 className="line-clamp-1 text-[15px] font-bold text-navy-900">{L(w.title || w.toolName)}</h3>
        <span className="text-[13px] text-subtle">{w.toolName} · {new Date(w.created_at).toLocaleDateString(LT("ar-KW", "en-GB"))}{w.files.length > 1 ? LT(` · ${w.files.length} ملفات`, ` · ${w.files.length} files`) : ""}</span>
        {w.daysLeft !== undefined && <span className={`w-fit rounded-full px-2.5 py-0.5 text-[12px] font-bold ${w.daysLeft <= 7 ? "bg-red-50 text-red-800" : "bg-tint text-navy-700"}`}>🕒 {w.daysLeft <= 0 ? L("بيتحذف قريباً") : LT(`يتبقى ${w.daysLeft} يوم`, `${w.daysLeft} days left`)}</span>}
        <div className="mt-2 flex gap-1.5">
          {w.expired ? null : w.status === "failed"
            ? (w.tool_id === "video-editing"
              /* a failed montage keeps the whole project: open it, edit, and export again */
              ? <Link href={`/app/tools/${w.tool_id}?job=${w.id}`} className="btn btn-primary min-h-[42px] flex-1 py-2 text-[13px]">{L("فتح المشروع وإعادة التصدير")}</Link>
              : <Link href={`/app/tools/${w.tool_id}`} className="btn btn-primary min-h-[42px] flex-1 py-2 text-[13px]">{L("جرّب من جديد")}</Link>)
            : <Link href={`/app/tools/${w.tool_id}?job=${w.id}`} className="btn btn-primary min-h-[42px] flex-1 py-2 text-[13px]">{L("فتح وتعديل")}</Link>}
          {first && <a href={first.url} download className="btn min-h-[42px] flex-1 border border-gold-500/60 bg-gold-100 py-2 text-[13px] text-navy-900"><Icon name="download" size={14} />{L("تحميل")}</a>}
          {w.status === "done" && !w.expired && first && (first.type.startsWith("image") || first.type.startsWith("video")) && <IgCardButton jobId={w.id} />}
        </div>
      </div>
    </article>
  );
}
