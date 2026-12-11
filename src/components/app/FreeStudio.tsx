"use client";
import { StudioIcon } from "@/components/app/StudioIcon";
import { GROUPS, StageHint, TimelineCard } from "@/components/app/studioLayout";
import { L } from "@/lib/i18n/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Progress } from "@/components/app/Progress";
import { BRANDS, type BrandId } from "@/remotion/brandIcons";
import { GULF_DIALECTS } from "@/lib/countries";
import type { VoiceItem } from "@/lib/voiceMatch";
import { VoicePick } from "@/components/app/VoicePick";
import { Card } from "@/components/app/Collapse";
import { FreeTimeline, type Trim } from "@/components/app/FreeTimeline";
import { EditorFrame } from "@/components/app/EditorFrame";
import { MusicEditor } from "@/components/app/MusicEditor";
import type { Music } from "@/remotion/montage";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize, type LogoBox } from "@/components/app/LogoDrag";
import { LogoCropper } from "@/components/app/LogoCropper";
import { uploadImage } from "@/components/app/DesignStart";
import { ERR_SNIPPET } from "@/lib/freeErrSnippet";
import { FONT_LIBRARY } from "@/lib/fonts";

export type Field = { key: string; label: string; value: string };
export type Contact = { icon: BrandId; handle: string };
export type Colors = { bg: string; accent: string; text: string };
export type StudioData = {
  status: "studio"; busy: { kind: "export" | "revoice"; progress: number } | null; title: string; aspect: string; cseconds: number; idea: string; brand: string;
  voiceover: boolean; narration: string[]; beats: { text: string; start: number; end: number }[]; dialect: string;
  fields: Field[]; colors: Colors; font: string; contact: Contact[]; musicOn: boolean; musicVol: number;
  logoOn: boolean; logoBox: LogoBox; logoPath: string; logo: string; trim?: Trim | null; ownAudio?: Music | null; assets?: Record<string, unknown>;
  previewUrl: string; voiceUrl: string; musicUrl: string; exportUrl: string; editError: string; locked?: boolean;
};
const OFFSET = 0.4;
const social = Object.keys(BRANDS) as BrandId[];
const card = "card flex flex-col gap-3 p-4";

type Rail = "texts" | "design" | "audio" | "more";
// (327) the groups every video studio shares
const RAIL: [Rail, string, string][] = [["texts", ...GROUPS.scenes], ["design", ...GROUPS.brand], ["audio", ...GROUPS.audio], ["more", ...GROUPS.ai]];
const G = ({ on, children }: { on: boolean; children: React.ReactNode }) => <div className={on ? "flex flex-col gap-4" : "hidden"}>{children}</div>;

/** «تصميم مبتكر»: the finished design plays LIVE inside a sandboxed frame; every edit shows at once. The mp4 is drawn only on export. */
/** Put in front of the sandboxed page: tells this page the first error that happens inside it (so a blank picture shows its cause). */
export function FreeStudio({ jobId, data, busy, kitLogo, editCost, balance, onRefresh, onSimilar, voices = [] }: {
  voices?: VoiceItem[]; jobId: string; data: StudioData; busy: StudioData["busy"]; kitLogo?: { path: string; url: string } | null; editCost: number; balance: number;
  onRefresh: (kind: "export" | "revoice") => void; onSimilar: (idea: string, opts: { dialect: string; vtype: string; music: boolean }) => Promise<string | null>;
}) {
  const router = useRouter();
  const [fields, setFields] = useState(data.fields);
  const [colors, setColors] = useState(data.colors);
  const [font, setFont] = useState(data.font);
  const [contact, setContact] = useState(data.contact);
  const [musicOn, setMusicOn] = useState(data.musicOn);
  const [musicVol, setMusicVol] = useState(data.musicVol);
  const [logo, setLogo] = useState<{ path: string; url: string; on: boolean; box: LogoBox; frameUrl?: string }>({ path: data.logoPath, url: data.logo, on: data.logoOn, box: data.logoBox ?? DEFAULT_LOGO_BOX });
  // a logo that comes as a web link (brand kit, saved work) is turned into the picture itself: the sandboxed preview then never has to fetch it
  useEffect(() => {
    if (!logo.url || logo.frameUrl || !/^https?:/.test(logo.url)) return;
    let dead = false;
    fetch(logo.url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(b); }))
      .then((d) => { if (!dead) setLogo((p) => (p.url === logo.url ? { ...p, frameUrl: d } : p)); }).catch(() => {});
    return () => { dead = true; };
  }, [logo.url, logo.frameUrl]);
  const [trim, setTrim] = useState<Trim>(data.trim ?? { start: 0, end: data.cseconds });
  const [own, setOwn] = useState<Music | null>(data.ownAudio ?? null);
  const [narr, setNarr] = useState(data.narration);
  const [dialect, setDialect] = useState(data.dialect);
  const [vtype, setVtype] = useState("");
  const [voiceId, setVoiceId] = useState("");
  const [simIdea, setSimIdea] = useState(data.idea);
  const [html, setHtml] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [ready, setReady] = useState(false);
  const [runErr, setRunErr] = useState("");
  const [rail, setRail] = useState<Rail>("texts");
  const [tlOpen, setTlOpen] = useState(false); // (327) on a phone the timeline starts folded into a slim bar
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const [msg, setMsg] = useState<string | null>(data.editError || null);
  const [err, setErr] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [upBusy, setUpBusy] = useState(false);
  const [saving, setSaving] = useState<"" | "saving" | "saved">("");
  const iframe = useRef<HTMLIFrameElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const music = useRef<HTMLAudioElement>(null);
  const ownRef = useRef<HTMLAudioElement>(null);
  const trimRef = useRef(trim);
  trimRef.current = trim;
  const playingRef = useRef(false);
  const dirty = useRef(false);
  const total = Math.max(30, Math.round(data.cseconds * 30));

  // new narration after a re-recording
  const narrKey = data.narration.join("|");
  useEffect(() => { setNarr(data.narration); }, [narrKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // the sandboxed page (one HTML file made by the worker)
  useEffect(() => {
    let dead = false;
    setHtml(null); setLoadErr(false);
    fetch(data.previewUrl).then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => { if (!dead) setHtml(t.replace(/<head>/i, (m) => m + ERR_SNIPPET)); }).catch(() => { if (!dead) setLoadErr(true); });
    return () => { dead = true; };
  }, [data.previewUrl]);

  const props = useMemo(() => ({
    assets: data.assets ?? {}, t: Object.fromEntries(fields.map((f) => [f.key, f.value])), colors, font, contact: contact.filter((c) => c.handle.trim()), logo: logo.frameUrl ?? logo.url, logoOn: logo.on && !!logo.url, logoBox: logo.box, beats: data.beats, seconds: data.cseconds,
  }), [fields, colors, font, contact, logo, data.beats, data.cseconds, data.assets]);
  const send = useCallback((m: unknown) => { iframe.current?.contentWindow?.postMessage(m, "*"); }, []);
  useEffect(() => { if (ready) send({ type: "props", props }); }, [props, ready, send]);

  const syncAudio = useCallback((t: number, force = false) => {
    const v = voice.current, m = music.current;
    if (v && data.voiceUrl) {
      const want = t - OFFSET;
      if (want < 0) { if (!v.paused) v.pause(); if (force) v.currentTime = 0; }
      else { if (force || Math.abs(v.currentTime - want) > 0.35) v.currentTime = Math.min(want, v.duration || want); if (v.paused && playingRef.current) v.play().catch(() => {}); }
    }
    const o = ownRef.current;
    if (o && own?.url) {
      const at = own.at ?? 0, st = own.start ?? 0, len = (own.end ?? own.dur ?? 0) - st;
      const want = t - at + st;
      if (t < at || (len > 0 && t > at + len)) { if (!o.paused) o.pause(); }
      else { if (force || Math.abs(o.currentTime - want) > 0.35) o.currentTime = Math.max(0, want); if (o.paused && playingRef.current) o.play().catch(() => {}); }
    }
    if (m && data.musicUrl && musicOn) {
      if (force || Math.abs(m.currentTime - t) > 0.5) m.currentTime = Math.min(t, m.duration || t);
      if (m.paused && playingRef.current) m.play().catch(() => {});
    }
  }, [data.voiceUrl, data.musicUrl, musicOn, own]);
  useEffect(() => { if (music.current) music.current.volume = Math.min(1, musicVol * 2.2); if (music.current && !musicOn) music.current.pause(); }, [musicVol, musicOn]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== iframe.current?.contentWindow) return;
      const m = e.data as { type?: string; frame?: number; playing?: boolean };
      if (m.type === "ready") setReady(true);
      else if (m.type === "err") setRunErr(String((m as { message?: string }).message ?? "").slice(0, 300));
      else if (m.type === "frame" && typeof m.frame === "number") {
        if (playingRef.current && m.frame >= trimRef.current.end * 30 - 1) { playingRef.current = false; iframe.current?.contentWindow?.postMessage({ type: "pause" }, "*"); iframe.current?.contentWindow?.postMessage({ type: "seek", frame: Math.round(trimRef.current.start * 30) }, "*"); setFrame(Math.round(trimRef.current.start * 30)); return; }
        setFrame(m.frame); if (playingRef.current) syncAudio(m.frame / 30);
      }
      else if (m.type === "state") {
        playingRef.current = !!m.playing; setPlaying(!!m.playing);
        if (!m.playing) { voice.current?.pause(); music.current?.pause(); ownRef.current?.pause(); }
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [syncAudio]);
  const [reloads, setReloads] = useState(0);
  const readyRef = useRef(false);
  readyRef.current = ready;
  useEffect(() => {
    setReady(false); playingRef.current = false; setPlaying(false);
    // if the page inside never says "ready" (a load that went wrong), load it again by itself instead of waiting for a manual refresh
    if (!html) return;
    const t = setTimeout(() => { if (!readyRef.current) setReloads((r) => r + 1); }, 5000);
    return () => clearTimeout(t);
  }, [html, reloads]);

  function toggle() {
    if (playingRef.current) { send({ type: "pause" }); return; }
    let f = frame; if (f < trim.start * 30 || f >= trim.end * 30 - 2) { f = Math.round(trim.start * 30); setFrame(f); send({ type: "seek", frame: f }); }
    playingRef.current = true; setPlaying(true);
    send({ type: "play" }); syncAudio(f / 30, true);
  }
  function seek(f: number) { setFrame(f); send({ type: "seek", frame: f }); syncAudio(f / 30, true); }

  // everything is saved by itself a moment after the last change
  const body = useCallback(() => ({ job: jobId, fields, colors, font, contact: contact.filter((c) => c.handle.trim()), musicOn, musicVol, logoPath: logo.path, logoOn: logo.on, logoBox: logo.box, trim, ownAudio: own ? { ...own, url: "" } : null }), [jobId, fields, colors, font, contact, musicOn, musicVol, logo, trim, own]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (busy) return; // the panel is locked while the video is being made
    dirty.current = true; setSaving("saving");
    const t = setTimeout(async () => {
      const r = await fetch("/api/free-motion/edit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body(), action: "save" }) }).catch(() => null);
      dirty.current = !r?.ok; setSaving(r?.ok ? "saved" : "");
    }, 1200);
    return () => clearTimeout(t);
  }, [body, busy]);

  async function act(action: "revoice" | "export") {
    setErr(null); setMsg(null);
    const r = await fetch("/api/free-motion/edit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body(), action, narration: narr, dialect, ...(voiceId ? { voice: voiceId } : {}) }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? L("تعذّر البدء.")); return; }
    send({ type: "pause" });
    onRefresh(action);
  }
  async function uploadLogo(f: File) {
    setUpBusy(true); setErr(null);
    try {
      // a blob: link made in this page cannot be opened inside the sandboxed preview, so the preview gets the picture itself (data:)
      const frameUrl = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(f); });
      const u = await uploadImage(f); setLogo((p) => ({ path: u.path, url: u.preview, on: true, box: p.box, frameUrl }));
    }
    catch { setErr(L("صار خطأ، حاول مرة ثانية.")); }
    setUpBusy(false);
  }

  const [aw, ah] = data.aspect.split(":").map(Number);
  const mm = (f: number) => { const s = Math.floor(f / 30); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  return (
    <>
    {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); uploadLogo(f); }} />}
    <EditorFrame fill dark bare title={L("استوديو التصميم المتحرك — شاهين")} actions={
      <button type="button" disabled={!!busy} onClick={() => act("export")} className="btn btn-gold px-5 py-2 text-[14px] shadow-lg">{data.exportUrl ? L("🔄 صدّر من جديد") : L("⬇️ تصدير الفيديو (MP4)")}</button>}>
    <div className="flex min-h-0 flex-1 flex-col">
    <div className="grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[74px_250px_minmax(0,1fr)_260px]">
      <nav aria-label={L("الأدوات")} className="order-2 flex items-center gap-1.5 overflow-x-auto border-[var(--st-line)] bg-[var(--st-rail)] px-1 py-2.5 [scrollbar-width:none] max-lg:border-t lg:order-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-l">
        {RAIL.map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={rail === id} onClick={() => setRail(id)} className={`flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold ${rail === id ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-transparent text-[var(--st-muted)] hover:bg-white/5"}`}><StudioIcon e={ic} />{L(lb)}</button>)}
      </nav>
      <div className="order-1 flex min-h-0 min-w-0 flex-col items-center gap-2.5 overflow-hidden [background:var(--st-stage)] p-3.5 lg:order-3 [&>*]:shrink-0">
        <StageHint />
        <div className="flex min-h-0 w-full items-center justify-center" style={{ flex: "1 1 0", containerType: "size" }}>
          <div className="relative shrink-0 overflow-hidden rounded-3xl border-2 border-[#C9A45C] bg-black shadow-[0_18px_45px_rgba(0,0,0,.65)]" style={{ width: `min(${ah > aw ? 330 : 520}px, 100cqw, calc(100cqh * ${aw / ah}))`, aspectRatio: `${aw} / ${ah}` }}>
            {html && !loadErr ? <iframe key={reloads} ref={iframe} allow="autoplay" title={L("معاينة مباشرة")} sandbox="allow-scripts" srcDoc={html} className="absolute inset-0 h-full w-full border-0" /> : <div className="grid h-full place-items-center p-6 text-center text-[14px] text-white/80">{loadErr ? L("تعذّر تحميل المعاينة. حدّث الصفحة.") : L("جاري تجهيز المعاينة…")}</div>}
            {logo.on && logo.url && <LogoDrag box={logo.box} onChange={(b) => setLogo((p) => ({ ...p, box: b }))} />}
          </div>
        </div>
        {runErr && <p dir="ltr" role="alert" className="w-full max-w-[360px] rounded-lg bg-red-50 p-2 text-start text-[12px] text-red-800">⚠️ {L("خطأ داخل التصميم")}: {runErr}</p>}
        <div className="flex w-full max-w-md items-center gap-3">
          <button type="button" onClick={toggle} disabled={!ready} className="h-10 w-10 shrink-0 rounded-full bg-[var(--st-gold)] p-0 text-lg font-bold text-[var(--st-bg)] disabled:opacity-50" aria-label={playing ? L("إيقاف") : L("تشغيل")}>{playing ? "❚❚" : "▶"}</button>
          <input type="range" dir="ltr" min={0} max={total - 1} value={Math.min(frame, total - 1)} onChange={(e) => seek(Number(e.target.value))} className="flex-1 accent-[#C9A45C]" aria-label={L("الوقت")} />
          <span dir="ltr" className="w-[84px] text-end text-[12px] text-[var(--st-muted)]">{mm(frame)} / {mm(total)}</span>
        </div>
        <p className="text-[11px] text-[var(--st-muted)]">{L("أي تعديل تسويه يبان بالفيديو على طول.")} {saving === "saving" ? L("جاري الحفظ…") : saving === "saved" ? L("✓ محفوظ") : ""}</p>
        {data.voiceUrl && <audio ref={voice} src={data.voiceUrl} preload="auto" />}
        {data.musicUrl && <audio ref={music} src={data.musicUrl} preload="auto" loop />}
        {own?.url && <audio ref={ownRef} src={own.url} preload="auto" />}
      </div>

      <div className="order-3 flex min-w-0 flex-col gap-2.5 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:border-l">
        <h3 className="mb-1 text-[14px] font-black text-[var(--st-gold)]">{L(RAIL.find((r) => r[0] === rail)?.[2] ?? "")}</h3>
        {busy && <div className="card p-3"><Progress value={busy.progress || 5} label={busy.kind === "export" ? L("جاري تجهيز الفيديو…") : L("جاري التسجيل…")} /></div>}
        {msg && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{L(msg)}</p>}
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800">{err}</p>}
        {busy && busy.kind === "export" && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{L("الفيديو يتجهز بآخر تعديلاتك لحظة الضغط. اللوحة مقفلة لين يخلص، وبعدها تقدر تعدّل وتصدّر من جديد.")}</p>}
        <fieldset disabled={!!busy} className={`m-0 flex min-w-0 flex-col gap-4 border-0 p-0 ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <G on={rail === "texts"}>
        <Card more open title={L("النصوص")} icon="✍️">
          {fields.map((f, i) => <label key={f.key} className="flex flex-col gap-1 text-[13px] text-subtle">{f.label}<input value={f.value} maxLength={200} onChange={(e) => setFields(fields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} className="field text-[15px] text-ink" /></label>)}
        </Card>

        <Card more open title={L("حسابات التواصل")} icon="📱">
          {contact.map((c, i) => (
            <div key={i} className="flex gap-2">
              <select value={c.icon} onChange={(e) => setContact(contact.map((x, j) => (j === i ? { ...x, icon: e.target.value as BrandId } : x)))} className="field w-36">{social.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              <input dir="ltr" value={c.handle} maxLength={40} onChange={(e) => setContact(contact.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))} className="field flex-1 text-start" placeholder="@username" />
              <button type="button" onClick={() => setContact(contact.filter((_, j) => j !== i))} className="btn btn-outline px-3" aria-label={L("حذف")}>✕</button>
            </div>
          ))}
          {contact.length < 6 && <button type="button" onClick={() => setContact([...contact, { icon: "instagram", handle: "" }])} className="btn btn-outline self-start px-4 py-2 text-[14px]">+ {L("أضف حساب")}</button>}
        </Card>

        </G>
        <G on={rail === "design"}>
        <Card more open title={L("الألوان")} icon="🎨">
          <div className="grid grid-cols-2 gap-2.5">
            {([["bg", "الخلفية"], ["accent", "اللون المميّز"], ["text", "الخط"]] as const).map(([k, l]) => (
              <label key={k} className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-[13px]"><span className="font-semibold">{L(l)}</span>
                <span className="relative flex h-10 items-center justify-center rounded-xl border border-line text-[11px] font-bold" dir="ltr" style={{ background: colors[k], color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,.6)" }}>{colors[k].toUpperCase()}<input type="color" value={colors[k]} onChange={(e) => setColors({ ...colors, [k]: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={L(l)} /></span></label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[14px]">{L("الخط")}<select value={font} onChange={(e) => setFont(e.target.value)} className="field w-40">{FONT_LIBRARY.map((f) => <option key={f.id} value={f.id}>{L(f.label)}</option>)}</select></label>
        </Card>

        <Card more open title={L("الشعار")} icon="🏷️">
          <div className="flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo.url && <img src={logo.url} alt={L("الشعار")} className="h-12 max-w-[120px] rounded-lg bg-tint object-contain p-1" />}
            <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{logo.url ? L("تغيير الشعار") : L("⬆️ ارفع شعارك")}
              <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setCropFile(f); }} /></label>
            {!logo.url && kitLogo && <button type="button" onClick={() => setLogo({ path: kitLogo.path, url: kitLogo.url, on: true, box: DEFAULT_LOGO_BOX })} className="btn btn-outline px-4 py-2 text-sm">{L("✨ استخدم شعار هويتي")}</button>}
            {logo.url && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={logo.on} onChange={(e) => setLogo({ ...logo, on: e.target.checked })} className="h-4 w-4 accent-navy-700" />{L("اعرض الشعار")}</label>}
          </div>
          {logo.on && logo.url && <LogoSize box={logo.box} onChange={(b) => setLogo({ ...logo, box: b })} />}
          {upBusy && <p className="text-[14px] text-subtle">{L("جاري الرفع…")}</p>}
        </Card>

        </G>
        <G on={rail === "audio"}>
        {data.voiceover && (
          <Card more open title={L("تعليق صوتي")} icon="🎙️">
            {narr.map((n, i) => <textarea key={i} rows={2} maxLength={220} value={n} onChange={(e) => setNarr(narr.map((x, j) => (j === i ? e.target.value : x)))} className="field text-[14px]" aria-label={`${L("نص التعليق")} ${i + 1}`} />)}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-[14px]">{L("اللهجة")}<select value={dialect} onChange={(e) => setDialect(e.target.value)} className="field w-44">{GULF_DIALECTS.map(([v, ar]) => <option key={v} value={v}>{L(ar)}</option>)}</select></label>
              {voices.length > 0 && <VoicePick voices={voices} dialect={dialect} value={voiceId} onChange={setVoiceId} auto="نفس الصوت الحالي" />}
            </div>
            <button type="button" disabled={!!busy} onClick={() => act("revoice")} className="btn btn-outline self-start px-4 py-2 text-[14px]">🎙️ {L("أعد تسجيل التعليق")}</button>
            <span className="text-[12px] text-subtle">{L("إذا غيّرت جملة أو الصوت، التسجيل ياخذ دقيقة تقريباً. عدد الجمل ثابت عشان الصورة تمشي مع الصوت.")}</span>
          </Card>
        )}

        {data.voiceover && (
          <Card more open title={L("موسيقى خلفية")} icon="🎵">
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={musicOn} onChange={(e) => setMusicOn(e.target.checked)} className="h-4 w-4 accent-navy-700" />{L("موسيقى هادية بالخلفية")}</label>
            {musicOn && <label className="flex items-center gap-3 text-[14px]">{L("الصوت")}<input type="range" min={0} max={0.5} step={0.02} value={musicVol} onChange={(e) => setMusicVol(Number(e.target.value))} className="flex-1 accent-navy-700" /></label>}
          </Card>
        )}

        <Card more open title={L("صوتك من جهازك")} icon="🎧">
          <p className="text-[13px] text-subtle">{L("ارفع صوت أو موسيقى، وقصّه وحدد مكانه ومستواه. يظهر بالخط الزمني تحت الفيديو.")}</p>
          <MusicEditor music={own} onChange={setOwn} total={data.cseconds} playhead={() => frame / 30} disabled={!!busy} />
        </Card>

        </G>
        <G on={rail === "more"}>
        <Card more open title={L("سوّ مثله بفكرة جديدة")} icon="✨">
          <p className="text-[13px] text-subtle">{L("نفس التصميم والحركات، بس بالكلام والمعلومات الجديدة.")}</p>
          <textarea minLength={10} maxLength={3000} rows={3} value={simIdea} onChange={(e) => setSimIdea(e.target.value)} className="field" />
          <button type="button" disabled={simIdea.trim().length < 10 || balance < editCost || !!busy} onClick={async () => { const e = await onSimilar(simIdea, { dialect, vtype, music: musicOn }); if (e) setErr(e); }} className="btn btn-gold py-3">{L("سوّ مثله")} ({editCost} {L("ريشة")})</button>
        </Card>
        </G>
        </fieldset>
      </div>
      <aside className="order-4 flex min-w-0 flex-col gap-3 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 lg:min-h-0 lg:overflow-y-auto lg:border-r">
        <h3 className="text-[14px] font-black text-[var(--st-gold)]">{L("القص والتصدير")}</h3>
        <p className="text-[12px] leading-6 text-[var(--st-muted)]">{L("اسحب المقبضين الذهبيين على الفيديو بالخط الزمني تحت لقص بدايته ونهايته. التصدير يطلع المقطع المحدد فقط.")}</p>
        <section className={card}>
          <h3 className="font-bold text-navy-900">{L("⬇️ تصدير الفيديو (MP4)")}</h3>
          {data.exportUrl && !busy && <><p className="text-[14px] text-emerald-800">{L("✓ الفيديو جاهز")}</p><a href={data.exportUrl} download className="btn btn-gold py-3 text-center">{L("⬇️ تحميل الفيديو")}</a></>}
          <button type="button" disabled={!!busy} onClick={() => act("export")} className="btn btn-outline py-3">{data.exportUrl ? L("صدّر من جديد بآخر تعديلاتك") : L("⬇️ تصدير الفيديو (MP4)")}</button>
          <span className="text-[12px] text-subtle">{L("التصدير مجاني، ياخذ دقيقة إلى ثلاث. بعد التصدير تطلع لك شاشة الفيديو، والتعديل عليه بعدها يكلّف ريش.")}</span>
          <button type="button" onClick={() => router.push("/app/works")} className="btn btn-outline self-start px-4 py-2 text-sm">{L("روح لأعمالي")}</button>
        </section>

      </aside>
    </div>
    <div className="flex shrink-0 flex-col gap-2">
      <TimelineCard open={tlOpen} onOpen={() => setTlOpen(true)} onClose={() => setTlOpen(false)} t={frame / 30} total={data.cseconds} onSeek={(sec) => seek(Math.round(sec * 30))}>
        <FreeTimeline compact beats={data.beats} total={data.cseconds} playhead={frame / 30} trim={trim} onTrim={setTrim} disabled={!!busy}
        voice={data.voiceUrl ? { at: OFFSET, dur: Math.max(1, data.cseconds - OFFSET - 1.2) } : null} music={!!data.musicUrl && musicOn}
        own={own ? { at: own.at ?? 0, len: (own.end ?? own.dur ?? 3) - (own.start ?? 0), name: own.name } : null}
        onOwnMove={(at) => setOwn((p) => (p ? { ...p, at: +at.toFixed(2) } : p))} onSeek={(sec) => seek(Math.round(sec * 30))} />
      </TimelineCard>
    </div>
    </div>
    </EditorFrame>
    </>
  );
}
