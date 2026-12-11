"use client";
import { IgPublish } from "@/components/app/Instagram";
import { GROUPS, StageHint, TimelineCard } from "@/components/app/studioLayout";
import { VoicePick } from "@/components/app/VoicePick";
import { ExportPanel } from "@/components/app/ExportPanel";
import { StudioIcon } from "@/components/app/StudioIcon";
import { L, LT } from "@/lib/i18n/ui";
import { RetentionNote } from "@/components/app/RetentionNote";
/* eslint-disable @next/next/no-img-element */
import "@fontsource/tajawal/arabic-500.css";
import "@fontsource/tajawal/arabic-800.css";
import "@fontsource/almarai/arabic-400.css";
import "@fontsource/almarai/arabic-800.css";
import "@fontsource/changa/arabic-500.css";
import "@fontsource/changa/arabic-700.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import { Player, type PlayerRef } from "@remotion/player";
import Link from "next/link";
import { Card } from "@/components/app/Collapse";
import { useEffect, useMemo, useRef, useState } from "react";
import { MotionVideo } from "@/remotion/MotionVideo";
import { Progress } from "@/components/app/Progress";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize } from "@/components/app/LogoDrag";
import { ElBar, ElPicker, type Picked } from "@/components/app/ElPicker";
import { LogoCropper } from "@/components/app/LogoCropper";
import { uploadImage } from "@/components/app/DesignStart";
import { FontPicker } from "./FontPicker";
import { EditorFrame } from "@/components/app/EditorFrame";
import { SCENE_NAMES, SceneTimeline } from "@/components/app/SceneTimeline";
import { COLOR_LABELS, FPS, dimensions, narration, sceneWeight, setText, textFields, type Colors, type MotionSpec } from "@/remotion/spec";

type Track = { name: string; mood?: string; url: string };
type Voice = { id: string; name: string; note?: string };
type Rail = "brand" | "texts" | "audio" | "ai";
// (327) the groups every video studio shares
const RAIL: [Rail, string, string][] = [["texts", ...GROUPS.scenes], ["brand", ...GROUPS.brand], ["audio", ...GROUPS.audio], ["ai", ...GROUPS.ai]];
const PREVIEW_BOX: Record<string, [number, number]> = { "9:16": [225, 365], "1:1": [310, 310], "16:9": [440, 250], "4:5": [290, 365] };
const G = ({ on, children }: { on: boolean; children: React.ReactNode }) => <div className={on ? "flex flex-col gap-4" : "hidden"}>{children}</div>;


export function MotionStudio({ jobId, initial, editCost, tracks, voices, demo = false, kitLogo, newHref = "/app/tools/motion-video" }: {
  newHref?: string;
  jobId: string; initial: MotionSpec; editCost: number; tracks: Track[]; voices: Voice[]; demo?: boolean; kitLogo?: { path: string; url: string } | null;
}) {
  const [spec, setSpec] = useState<MotionSpec>(initial);
  const [tab, setTab] = useState<"lib" | "ai">("lib");
  const [rail, setRail] = useState<Rail>("texts");
  const [tlOpen, setTlOpen] = useState(false); // (327) on a phone the timeline starts folded into a slim bar
  const [instruction, setInstruction] = useState("");
  const [musicPrompt, setMusicPrompt] = useState("");
  const [voiceText, setVoiceText] = useState(() => initial.voice?.text ?? narration(initial));
  const [voiceId, setVoiceId] = useState(voices[0]?.id ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [render, setRender] = useState<{ status: string; progress: number; url?: string }>({ status: "queued", progress: 0 });
  useEffect(() => {
    if (!sent || render.status === "done" || render.status === "failed") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/jobs/${jobId}`).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json();
      setRender({ status: d.status, progress: d.progress ?? 0, url: d.files?.[0]?.url });
    }, 3000);
    return () => clearInterval(t);
  }, [sent, render.status, jobId]);
  const preview = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  async function uploadLogo(f: File) {
    setBusy("logo"); setError(null);
    try { const u = await uploadImage(f); setSpec((p) => ({ ...p, logo: { path: u.path, url: u.preview, on: true, box: p.logo?.box ?? DEFAULT_LOGO_BOX } })); }
    catch (err) { setError((err as Error).message); } finally { setBusy(null); }
  }
  useEffect(() => setMounted(true), []);

  // Keep the draft between visits.
  const key = `motion:${jobId}`;
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) { const d = JSON.parse(s) as MotionSpec; setSpec(d.logo && kitLogo && d.logo.path === kitLogo.path ? { ...d, logo: { ...d.logo, url: kitLogo.url } } : d); } } catch {} }, [key, kitLogo]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(spec)); } catch {} }, [key, spec]);

  const { width, height } = dimensions(spec.aspect);
  const fields = useMemo(() => textFields(spec), [spec]);
  const player = useRef<PlayerRef>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [pick, setPick] = useState(false);
  const [picked, setPicked] = useState<Picked>(null);
  const setEls = (els: MotionSpec["els"]) => setSpec((p) => ({ ...p, els }));

  async function call<T>(path: string, body: object, label: string): Promise<T | null> {
    if (demo) { setError(L("هذي معاينة تجريبية.")); return null; }
    setBusy(label); setError(null);
    try {
      const r = await fetch(`/api/motion/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, ...body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? L("صار خطأ، حاول مرة ثانية."));
      return d as T;
    } catch (e) { setError((e as Error).message); return null; } finally { setBusy(null); }
  }

  const setColor = (k: keyof Colors, v: string) => setSpec({ ...spec, colors: { ...spec.colors, [k]: v } });

  function togglePreview(url: string) {
    preview.current?.pause();
    if (playing === url) { setPlaying(null); return; }
    preview.current = new Audio(url); preview.current.play().catch(() => {}); setPlaying(url);
    preview.current.onended = () => setPlaying(null);
  }
  useEffect(() => () => preview.current?.pause(), []);

  if (sent) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        {render.status === "done" && render.url ? (
          <>
            <h2 className="text-[22px] font-bold text-emerald-900">{L("✓ الفيديو جاهز")}</h2>
            <video src={render.url} controls playsInline className="max-h-[60vh] w-full rounded-2xl bg-black" />
<details className="rounded-xl border border-[var(--st-line,#D8DEE8)] p-2"><summary className="cursor-pointer text-[12.5px] font-bold">📐 {L("صدّر بمقاس أو جودة ثانية (ببلاش)")}</summary><div className="mt-2"><ExportPanel jobId={jobId} seconds={0} /></div></details><div className="mt-2"><IgPublish jobId={jobId} /></div>
            <a href={render.url} download className="btn btn-gold w-full py-3.5">{L("⬇️ تحميل الفيديو")}</a>
            <RetentionNote />
          </>
        ) : render.status === "failed" ? (
          <p className="font-semibold text-red-800">{L("ما نجح التصدير، ورجّعنا لك الريش. حاول مرة ثانية.")}</p>
        ) : (
          <>
            <h2 className="text-[22px] font-bold text-emerald-900">{L("✓ تم إرسال الفيديو للمعالجة")}</h2>
            <Progress value={render.progress} label={render.status === "queued" && !render.progress ? L("في الطابور…") : L("جاري تجهيز الفيديو…")} />
            <p className="text-[14px] text-emerald-900/80">{L("تقدر تطلع من الصفحة، وبيوصلك الفيديو في «أعمالي» أول ما يخلص.")}</p>
          </>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/app/works" className="btn btn-primary px-6 py-3">{L("روح لأعمالي")}</Link>
          <Link href={newHref} className="btn border border-line bg-white px-6 py-3">{L("إنشاء فيديو جديد")}</Link>
        </div>
      </div>
    );
  }

  return (
    <>
    {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); uploadLogo(f); }} />}
    <EditorFrame fill dark bare title={L("استوديو الموشن — شاهين")} actions={
      <button type="button" disabled={!!busy} className="btn btn-gold px-5 py-2 text-[14px] shadow-lg"
        onClick={async () => { const d = await call<{ ok: true }>("export", { spec }, "export"); if (d) { try { localStorage.removeItem(key); } catch {} setSent(true); } }}>
        {busy === "export" ? L("جاري الإرسال…") : L("⬇️ تصدير الفيديو (MP4)")}
      </button>}>
    <div className="flex min-h-0 flex-1 flex-col">
    <div className="grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[74px_250px_minmax(0,1fr)_260px]">
      <nav aria-label={L("الأدوات")} className="order-2 flex items-center gap-1.5 overflow-x-auto border-[var(--st-line)] bg-[var(--st-rail)] px-1 py-2.5 [scrollbar-width:none] max-lg:border-t lg:order-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-l">
        {RAIL.map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={rail === id} onClick={() => setRail(id)} className={`flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold ${rail === id ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-transparent text-[var(--st-muted)] hover:bg-white/5"}`}><StudioIcon e={ic} />{L(lb)}</button>)}
      </nav>
      <div className="order-1 flex min-h-0 flex-col items-center gap-2.5 overflow-hidden [background:var(--st-stage)] p-3.5 lg:order-3 [&>*]:shrink-0">
        <StageHint />
        <div className="flex w-full max-w-md items-center gap-3 rounded-xl border border-[var(--st-line)] bg-[var(--st-card)] px-3 py-1.5 text-[12px] text-[var(--st-muted)]">{L("مدة الفيديو")}
          <input type="range" min={10} max={90} step={1} value={spec.seconds} onChange={(e) => setSpec({ ...spec, seconds: Number(e.target.value) })} className="flex-1 accent-[#C9A45C]" aria-label={L("مدة الفيديو")} />
          <span className="w-12 text-end tabular-nums text-[var(--st-text)]" dir="ltr">{spec.seconds}s</span></div>
        <div className="flex min-h-0 w-full items-center justify-center" style={{ flex: "1 1 0", containerType: "size" }}>
          <div dir="ltr" className="relative shrink-0 overflow-hidden rounded-3xl border-2 border-[#C9A45C] bg-black shadow-[0_18px_45px_rgba(0,0,0,.65)]" style={{ width: `min(${PREVIEW_BOX[spec.aspect]?.[0] ?? 310}px, calc(${PREVIEW_BOX[spec.aspect]?.[1] ?? 365}px * ${width / height}), 100cqw, calc(100cqh * ${width / height}))`, aspectRatio: `${width} / ${height}` }}>
            {mounted ? <Player
              ref={player}
              component={MotionVideo}
              inputProps={spec}
              durationInFrames={Math.round(spec.seconds * FPS)}
              fps={FPS}
              compositionWidth={width}
              compositionHeight={height}
              style={{ width: "100%" }}
              controls
              loop
              autoPlay
              acknowledgeRemotionLicense
            /> : <div style={{ aspectRatio: `${width} / ${height}` }} />}
            {pick && mounted && <ElPicker els={spec.els ?? []} picked={picked} onPick={setPicked} onChange={setEls} />}
            {spec.logo?.on && !pick && (
              <div className="pointer-events-none absolute inset-x-0 top-0" style={{ aspectRatio: `${width} / ${height}` }}>
                <LogoDrag box={spec.logo.box} onChange={(b) => setSpec((p) => (p.logo ? { ...p, logo: { ...p.logo, box: b } } : p))} />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="order-3 flex min-w-0 flex-col gap-2.5 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:border-l">
        <h3 className="mb-1 text-[14px] font-black text-[var(--st-gold)]">{L(RAIL.find((r) => r[0] === rail)?.[2] ?? "")}</h3>
        <G on={rail === "brand"}>
        <Card more open title={L("الشعار")} icon="🏷️">
          <div className="flex flex-wrap items-center gap-3">
            {spec.logo?.url && <img src={spec.logo.url} alt={L("الشعار")} className="h-12 max-w-[120px] rounded-lg bg-tint object-contain p-1" />}
            <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{spec.logo ? L("تغيير الشعار") : L("⬆️ ارفع شعارك")}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} /></label>
            {!spec.logo && kitLogo && <button type="button" onClick={() => setSpec({ ...spec, logo: { ...kitLogo, on: true, box: DEFAULT_LOGO_BOX } })} className="btn btn-outline px-4 py-2 text-sm">{L("✨ استخدم شعار هويتي")}</button>}
            {spec.logo && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={spec.logo.on} onChange={(e) => setSpec({ ...spec, logo: { ...spec.logo!, on: e.target.checked } })} className="h-4 w-4 accent-navy-700" />{L("اعرض الشعار")}</label>}
          </div>
          {spec.logo?.on && <LogoSize box={spec.logo.box} onChange={(b) => setSpec({ ...spec, logo: { ...spec.logo!, box: b } })} />}
          {busy === "logo" && <p className="text-[14px] text-subtle">{L("جاري الرفع…")}</p>}
        </Card>

        <Card more open title={L("تعديل الألوان")} icon="🎨">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(Object.keys(COLOR_LABELS) as (keyof Colors)[]).map((k) => (
              <label key={k} className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-[13px]">
                <span className="font-semibold">{COLOR_LABELS[k]}</span>
                <span className="relative flex h-10 items-center justify-center rounded-xl border border-line text-[11px] font-bold" dir="ltr" style={{ background: spec.colors[k], color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,.6)" }}>
                  {spec.colors[k].toUpperCase()}
                  <input type="color" value={spec.colors[k]} onChange={(e) => setColor(k, e.target.value)} aria-label={COLOR_LABELS[k]} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </span>
              </label>
            ))}
          </div>
        </Card>

        <Card more open title={L("تغيير الخط")} icon="🔤">
          <FontPicker value={spec.font} onChange={(id) => setSpec({ ...spec, font: id })} />
        </Card>

        </G>
        <G on={rail === "texts"}>
        <Card more open title={L("تعديل النصوص")} icon="✍️">
          <div className="flex flex-col gap-2.5">
            {fields.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-[12px] text-subtle">{f.label}</span>
                <input value={f.value} onChange={(e) => setSpec(setText(spec, f.key, e.target.value))} className="field" />
              </label>
            ))}
          </div>
        </Card>

        </G>
        <G on={rail === "audio"}>
        <Card more open title={L("موسيقى خلفية")} icon="🎵">
          <div className="flex gap-2">
            <button type="button" onClick={() => setTab("lib")} className={`rounded-xl px-4 py-2 text-[14px] font-semibold ${tab === "lib" ? "bg-navy-800 text-white" : "text-muted"}`}>{L("المكتبة")}</button>
          </div>
          {tab === "lib" ? (
            tracks.length ? (
              <ul className="flex flex-col gap-2">
                {tracks.map((t) => {
                  const chosen = spec.music?.url === t.url;
                  return (
                    <li key={t.url} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${chosen ? "border-gold-500 bg-gold-500/10" : "border-line bg-white"}`}>
                      <button type="button" onClick={() => togglePreview(t.url)} aria-label={LT(`استماع ${t.name}`, `Listen to ${L(t.name)}`)} className="flex h-9 w-9 items-center justify-center rounded-full bg-tint text-navy-800">{playing === t.url ? "❚❚" : "▶"}</button>
                      <span className="flex flex-1 flex-col"><span className="font-semibold">{t.name}</span>{t.mood && <span className="text-[12px] text-subtle" dir="ltr">{t.mood}</span>}</span>
                      <button type="button" onClick={() => setSpec({ ...spec, music: chosen ? null : { url: t.url, name: t.name } })} className={`rounded-lg px-3.5 py-1.5 text-[14px] font-semibold ${chosen ? "bg-gold-500 text-navy-900" : "bg-navy-800 text-white"}`}>{chosen ? L("مختارة ✓") : L("اختر")}</button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-[14px] text-subtle">{L("المكتبة فاضية حالياً. جرّب «إنشاء بالذكاء».")}</p>
          ) : (
            <div className="flex flex-col gap-3">
              <input value={musicPrompt} onChange={(e) => setMusicPrompt(e.target.value)} className="field" placeholder={L("مثال: موسيقى هادئة ملهمة بدون غناء")} />
              <button type="button" disabled={!musicPrompt.trim() || !!busy} className="btn btn-primary self-start px-5 py-2.5"
                onClick={async () => { const d = await call<{ url: string }>("music", { prompt: musicPrompt, seconds: spec.seconds }, "music"); if (d) setSpec({ ...spec, music: { url: d.url, name: musicPrompt } }); }}>
                {busy === "music" ? L("جاري التأليف…") : LT(`ألّف المقطوعة (${editCost} ريشة)`, `Compose the track (${editCost} credits)`)}
              </button>
            </div>
          )}
          {spec.music && <p className="text-[13px] text-subtle">{L("الموسيقى الحالية:")} {spec.music.name} · <button type="button" className="text-red-700 underline" onClick={() => setSpec({ ...spec, music: null })}>{L("إزالة")}</button></p>}
        </Card>

        <Card more open title={L("تعليق صوتي")} icon="🎙️">
          <label className="flex flex-col gap-1"><span className="text-[12px] text-subtle">{L("نص التعليق")}</span>
            <textarea value={voiceText} onChange={(e) => setVoiceText(e.target.value)} rows={4} className="field" /></label>
          {voices.length > 0 && (
            <VoicePick voices={voices} value={voiceId} onChange={(id) => setVoiceId(id || voices[0]?.id || "")} auto="تلقائي" /> /* (322) a kind of voice, never a name */
          )}
          <button type="button" disabled={!voiceText.trim() || !!busy} className="btn btn-primary px-5 py-3"
            onClick={async () => { const d = await call<{ url: string }>("voice", { text: voiceText, voice: voiceId }, "voice"); if (d) setSpec({ ...spec, voice: { url: d.url, text: voiceText } }); }}>
            {busy === "voice" ? L("جاري التسجيل…") : spec.voice ? L("🎙️ أعد تسجيل التعليق") : LT(`🎙️ إضافة تعليق صوتي (${editCost} ريشة)`, `🎙️ Add voiceover (${editCost} credits)`)}
          </button>
          {spec.voice && <p className="text-[13px] text-subtle">{L("✓ التعليق مضاف للفيديو ·")} <button type="button" className="text-red-700 underline" onClick={() => setSpec({ ...spec, voice: null })}>{L("إزالة")}</button></p>}
        </Card>

        </G>
        <G on={rail === "ai"}>
        <Card more open title={L("تعديل متقدّم (بالوصف)")} icon="✨">
              <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={3} className="field" placeholder={L("مثال: خلّ الألوان أهدى، وزيد مشهد عن السكر قبل الأخير")} />
              <button type="button" disabled={!instruction.trim() || !!busy} className="btn btn-primary self-start px-5 py-2.5"
                onClick={async () => { const d = await call<{ spec: MotionSpec }>("revise", { spec, instruction }, "revise"); if (d) { setSpec(d.spec); setInstruction(""); } }}>
                {busy === "revise" ? L("جاري التعديل…") : LT(`طبّق التعديل (${editCost} ريشة)`, `Apply edit (${editCost} credits)`)}
              </button>
        </Card>

        </G>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-800">{L(error)}</p>}
      </div>
      <aside className="order-4 flex min-w-0 flex-col gap-3 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 lg:min-h-0 lg:overflow-y-auto lg:border-r">
        <h3 className="text-[14px] font-black text-[var(--st-gold)]">{L("خصائص المشهد المحدد")}</h3>
        {sel !== null && spec.scenes[sel] ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-[12px] font-bold text-[var(--st-text)]">{sel + 1}. {L(SCENE_NAMES[spec.scenes[sel].type])}</p>
            {fields.filter((f) => f.key.startsWith(`${sel}.`)).map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-[12px] text-[var(--st-muted)]">{f.label}</span>
                <input value={f.value} onChange={(e) => setSpec(setText(spec, f.key, e.target.value))} className="field" />
              </label>
            ))}
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-[var(--st-muted)]">{L("مدة المشهد (وزن نسبي)")}</span>
              <input type="range" min={0.4} max={6} step={0.1} value={sceneWeight(spec.scenes[sel])} onChange={(e) => { const w = Number(e.target.value); setSpec((p) => ({ ...p, scenes: p.scenes.map((sc, k) => (k === sel ? { ...sc, w } : sc)) })); }} className="accent-[#C9A45C]" />
            </label>
            <p className="text-[11px] text-[var(--st-muted)]">{L("للنسخ والحذف والتقديم استخدم أزرار الخط الزمني تحت.")}</p>
          </div>
        ) : <p className="text-[12px] leading-6 text-[var(--st-muted)]">{L("اضغط على أي مشهد في الخط الزمني تحت لتعدّل نصوصه ومدته، أو انسخه أو احذفه.")}</p>}
        <div className="mt-2 border-t border-[var(--st-line)] pt-3">
          <ElBar on={pick} onToggle={() => { if (pick) setPicked(null); else player.current?.pause(); setPick(!pick); }} els={spec.els ?? []} picked={picked} onPick={setPicked} onChange={setEls} />
        </div>
      </aside>
    </div>
    <div className="flex shrink-0 flex-col gap-2">
      <TimelineCard open={tlOpen} onOpen={() => setTlOpen(true)} onClose={() => setTlOpen(false)}>
        <SceneTimeline spec={spec} setSpec={setSpec} player={player} sel={sel} setSel={setSel} />
      </TimelineCard>
    </div>
    </div>
    </EditorFrame>
    </>
  );
}
