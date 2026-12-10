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
 * (324) a work's video with Shaheen's own player bar: ▶ · time · the line · 🔊 · ⛶. The browser's own bar is not used:
 * on some computers its full-screen button opened the video and pressing it again did nothing. Here the same ⛶ button,
 * in the same place, opens and closes full screen (Esc and a double tap too). The card shows a picture from the video
 * (half a second in) instead of a black box. iPhone: its own player, closed with its own «تم».
 */
function CardVideo({ url, className = "" }: { url: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [full, setFull] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  useEffect(() => {
    const on = () => setFull(!!box.current && document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = () => {
    const el = box.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
    else if (el.requestFullscreen) void el.requestFullscreen().catch(() => null);
    else (vid.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };
  const togglePlay = () => { const v = vid.current; if (!v) return; if (v.paused) void v.play().catch(() => null); else v.pause(); };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const btn = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15";
  return (
    <div ref={box} className={`group relative bg-black ${full ? "flex items-center justify-center" : ""} ${className}`}>
      <video ref={vid} src={url.includes("#") ? url : `${url}#t=0.5`} playsInline preload="metadata" disablePictureInPicture
        onClick={togglePlay} onDoubleClick={toggleFull} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        className={full ? "h-full max-h-screen w-full cursor-pointer object-contain" : "h-full w-full cursor-pointer bg-black object-contain"} />
      <div dir="ltr" className={`absolute inset-x-0 bottom-0 z-[3] flex flex-col gap-1 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-6 ${full ? "px-8 pb-6" : ""}`}>
        <input type="range" min={0} max={dur || 0} step={0.05} value={Math.min(t, dur || 0)} aria-label={L("وقت الفيديو")}
          onChange={(e) => { const v = vid.current; if (v) { v.currentTime = Number(e.target.value); setT(v.currentTime); } }} className="h-1 w-full cursor-pointer accent-white" />
        <div className="flex items-center gap-1">
          <button type="button" onClick={togglePlay} aria-label={playing ? L("إيقاف") : L("تشغيل")} className={btn}>{playing ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg> : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>}</button>
          <span className="text-[13px] tabular-nums text-white">{fmt(t)}{dur ? ` / ${fmt(dur)}` : ""}</span>
          <span className="flex-1" />
          <button type="button" onClick={() => { const v = vid.current; if (v) v.muted = !v.muted; }} aria-label={muted ? L("شغّل الصوت") : L("اكتم الصوت")} className={btn}>{muted ? <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z" /></svg> : <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9zm11.5 3A4.5 4.5 0 0 0 13 8v8a4.5 4.5 0 0 0 2.5-4zM13 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" /></svg>}</button>
          <button type="button" onClick={toggleFull} aria-label={full ? L("صغّر") : L("كبّر الشاشة")} title={full ? L("صغّر") : L("كبّر الشاشة")} className={btn}>{full
            ? <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
            : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>}</button>
        </div>
      </div>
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
