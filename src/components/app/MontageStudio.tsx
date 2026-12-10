"use client";
import { IgPublish } from "@/components/app/Instagram";
import { ExportPanel } from "@/components/app/ExportPanel";
import { StudioIcon } from "@/components/app/StudioIcon";
import { DOODLES } from "@/remotion/doodles";
import { RetentionNote } from "@/components/app/RetentionNote";
import { CHARS, MOODS, POSES } from "@/remotion/characters";
import { L, LT } from "@/lib/i18n/ui";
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
import { MontageVideo } from "@/remotion/MontageVideo";
import { ILLUS_STYLES } from "@/remotion/styles";
import { CaptionDrag } from "@/components/app/CaptionDrag";
import { ElBar, ElPicker, type Picked } from "@/components/app/ElPicker";
import { MusicEditor } from "@/components/app/MusicEditor";
import { EditorFrame } from "@/components/app/EditorFrame";
import { MontageTimeline, type TSel } from "@/components/app/MontageTimeline";
import { MontageInspector } from "@/components/app/MontageInspector";
import { BeatPanel, GrainPicker, StickerPanel, StockSearch } from "@/components/app/MontageExtras";
import { SITE_GROUPS, SITE_STYLES, lookFor, siteStyleById } from "@/remotion/siteStyles";
import { OPUS_PICK, OPUS_GROUPS } from "@/remotion/opusPick";
import { OPUS_TRANSITIONS } from "@/remotion/opusList";
import { BOARD_STYLES, DSTYLES, DSTYLE_BOARD, DARK_BOARDS, CAPTION_STYLES, GRAPHIC_KINDS, LAYOUTS, TRANSITIONS, TITLE_STYLES, EMOJIS, GRADES, MFPS, SUB_LANGS, dimensions, introFrames, montageTexts, setMontageText, totalFrames, videoSeconds, type CaptionPos, type CaptionStyle, type Corner, type GraphicKind, type MontageSpec, type Transition } from "@/remotion/montage";
import { FontPicker } from "./FontPicker";
import { Progress } from "@/components/app/Progress";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize } from "@/components/app/LogoDrag";
import { LogoCropper } from "@/components/app/LogoCropper";
import { createClient } from "@/lib/supabase/client";
import { ARAB_DIALECTS } from "@/lib/countries";
import { VOICE_TYPES, TONES, voiceDialects } from "@/lib/voiceMatch";

type Track = { name: string; mood?: string; url: string };

const G = ({ on, children }: { on: boolean; children: React.ReactNode }) => <div className={on ? "flex flex-col gap-4" : "hidden"}>{children}</div>;
/** the preview box of the design (width × height in px) — the video is fitted inside it */
const PREVIEW_BOX: Record<string, [number, number]> = { "9:16": [225, 365], "1:1": [310, 310], "16:9": [440, 250], "4:5": [290, 365] };
type Tab = "texts" | "colors" | "audio" | "images" | "fx" | "ai";
const RAIL: [Tab, string, string][] = [["texts", "✍️", "النصوص"], ["colors", "🎨", "الألوان"], ["audio", "🎵", "الصوت"], ["images", "🖼️", "الصور"], ["fx", "🎬", "لمسات"], ["ai", "🪄", "بالوصف"]];
const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="text-[13px] font-semibold text-subtle">{children}</h3>;
const styles: [CaptionStyle, string][] = CAPTION_STYLES;
const positions: [CaptionPos, string][] = [["top", "فوق"], ["middle", "بالوسط"], ["lower", "تحت الوسط"], ["bottom", "تحت"]];
const transitions: [Transition, string][] = TRANSITIONS;
const corners: [Corner, string][] = [["tl", "فوق يسار"], ["tr", "فوق يمين"], ["bl", "تحت يسار"], ["br", "تحت يمين"]];
const colorLabels = { text: "لون النص", accent: "اللون المميز", bg: "لون البطاقات" } as const;

type Kit = { colors: string[]; font: string | null; handle: string | null; name: string | null } | null;

export function MontageStudio({ jobId, initial, editCost, tracks, kit = null, voices = [], newHref = "/app/tools/video-editing", failedReason = "" }: { failedReason?: string; newHref?: string; jobId: string; initial: MontageSpec; editCost: number; tracks: Track[]; kit?: Kit; voices?: { id: string; name: string; note?: string }[] }) {
  const key = `montage:${jobId}`;
  const [spec, setSpec] = useState<MontageSpec>(initial);
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [drawText, setDrawText] = useState("");
  const [drawStyle, setDrawStyle] = useState<string>("");
  const [error, setError] = useState<string | null>(failedReason ? L("ما اكتمل التصدير السابق، ورجّعنا لك الريش. مشروعك محفوظ كامل، اضغط تصدير من جديد. وإذا تكرر الفشل راسلنا وبنراجعه.") : null);
  const [instruction, setInstruction] = useState("");
  const [sent, setSent] = useState(false);
  const [perScene, setPerScene] = useState(false);
  const [render, setRender] = useState<{ status: string; progress: number; url?: string }>({ status: "queued", progress: 0 });
  const player = useRef<PlayerRef>(null);
  const [tab, setTab] = useState<Tab>("texts");
  const [tsel, setTsel] = useState<TSel>(null);
  /** Phone only: which tool sheet is slid up from the bottom (like CapCut). Desktop ignores it. */
  const [sheet, setSheet] = useState<null | "tab" | "sel">(null);
  useEffect(() => { if (tsel) setSheet("sel"); }, [tsel]);
  const [pick, setPick] = useState(false);
  const [picked, setPicked] = useState<Picked>(null);
  const setEls = (els: MontageSpec["els"]) => setSpec((p) => ({ ...p, els }));

  // Keep the draft between visits (the video link is always the fresh one from the server).
  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem(key);
      if (s) {
        const d = JSON.parse(s) as MontageSpec;
        const urls = new Map((initial.broll ?? []).map((b) => [b.path, b.url]));
        // links expire: take fresh ones from the server, keep the customer's edits
        setSpec({ ...d, src: initial.src, logo: d.logo ? (initial.logo && initial.logo.path === d.logo.path ? { ...d.logo, url: initial.logo.url } : d.logo) : initial.logo, broll: (d.broll ?? []).map((b) => ({ ...b, url: urls.get(b.path) ?? b.url })), vo: initial.vo ? { ...initial.vo, on: d.vo?.on ?? initial.vo.on } : null, music: d.music?.path && initial.music?.path === d.music.path ? { ...d.music, url: initial.music.url } : d.music });
      }
    } catch {}
  }, [key, initial.src, initial.logo, initial.broll, initial.music, initial.vo]);
  // local design preview only: lets test scripts seek the player
  useEffect(() => { if (jobId === "demo") (window as unknown as { __mp?: unknown }).__mp = player.current; });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify({ ...spec, src: "" })); } catch {} }, [key, spec]);
  const [lang, setLang] = useState(initial.subs2?.lang ?? "en");
  const [uploading, setUploading] = useState(false);
  const [voText, setVoText] = useState(initial.vo?.text ?? "");
  const [voVoice, setVoVoice] = useState(initial.vo?.voice || "auto");
  const [voDialect, setVoDialect] = useState("same");
  const availD = voiceDialects(voices as { dialects?: string[] }[]);
  const [voType, setVoType] = useState("auto");
  const [voTone, setVoTone] = useState("plain");
  const voAudio = useRef<HTMLAudioElement | null>(null);
  const [voPlaying, setVoPlaying] = useState(false);
  const voName = voices.find((v) => v.id === spec.vo?.voice)?.name ?? L("تعليق صوتي");
  const voSecs = spec.vo?.words.length ? spec.vo.words[spec.vo.words.length - 1].e : 0;
  function toggleVo() {
    if (!spec.vo?.url) return;
    if (voPlaying) { voAudio.current?.pause(); setVoPlaying(false); return; }
    voAudio.current?.pause();
    voAudio.current = new Audio(spec.vo.url);
    voAudio.current.onended = () => setVoPlaying(false);
    voAudio.current.play().then(() => setVoPlaying(true)).catch(() => {});
  }
  /** ✕ on the voice bar: remove the voice-over; captions go back to the original speech. */
  function removeVo() {
    voAudio.current?.pause(); setVoPlaying(false);
    setSpec((sp) => ({ ...sp, vo: null, videoVolume: 1 }));
  }
  useEffect(() => () => voAudio.current?.pause(), []);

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

  const { width, height } = dimensions(spec.aspect);
  const texts = useMemo(() => montageTexts(spec), [spec]);
  const seconds = Math.round(totalFrames(spec) / MFPS);

  async function call<T>(action: string, body: object): Promise<T | null> {
    setBusy(action); setError(null);
    try {
      const r = await fetch(`/api/montage/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, ...body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? L("صار خطأ، حاول مرة ثانية."));
      return d as T;
    } catch (e) { const m = (e as Error).message ?? ""; setError(/[\u0600-\u06FF]/.test(m) ? m : L("صار خطأ، حاول مرة ثانية.")); return null; } finally { setBusy(null); }
  }

  /** Adds a title at the moment the player is paused on. */
  /** A ready-to-edit graphic of the chosen kind at the playhead. */
  function addGraphic(kind: GraphicKind) {
    const f = player.current?.getCurrentFrame() ?? 0;
    const at = +Math.max(0, Math.min(videoSeconds(spec) - 1, (f - introFrames(spec)) / MFPS)).toFixed(2);
    const base = { kind, at, dur: 3 };
    const g = kind === "timer" ? { ...base, text: L("في أقل من دقيقة"), hl: L("دقيقة") }
      : kind === "counter" ? { ...base, value: 100, suffix: "٪", text: L("نتيجة مضمونة") }
      : kind === "steps" ? { ...base, text: L("الخطوات"), items: [{ label: L("الخطوة الأولى") }, { label: L("الخطوة الثانية") }, { label: L("الخطوة الثالثة") }] }
      : kind === "checklist" ? { ...base, text: L("تحتاج"), items: [{ label: L("فكرة واضحة") }, { label: L("أداة مناسبة") }] }
      : kind === "compare" ? { ...base, bad: L("الطريقة القديمة"), good: L("الطريقة الصح") }
      : kind === "terrain" ? { ...base, dur: 5, place: L("الكويت"), lat: 29.3759, lon: 47.9774, zoom: 10, mapmode: "sat" as const }
      : kind === "icon" ? { ...base, icon: "bulb" as const, text: L("فكرة ذكية") }
      : kind === "bars" ? { ...base, text: L("المبيعات"), items: [{ label: L("قبل"), value: 40 }, { label: L("بعد"), value: 95 }] }
      : kind === "donut" ? { ...base, value: 75, text: L("من العملاء راضين") }
      : kind === "line" ? { ...base, text: L("نمو مستمر"), values: [2, 3, 2.6, 4, 5.2, 7] }
      : kind === "quote" ? { ...base, text: L("الجودة ما تحتاج إعلان"), sub: L("اسمك") }
      : kind === "arrow" ? { ...base, text: L("الرابط تحت"), fx: "underline" as const, hl: L("تحت") }
      : kind === "definition" ? { ...base, text: L("المصطلح"), sub: L("معناه بكلمات بسيطة"), hl: L("تعريف") }
      : kind === "quiz" ? { ...base, dur: 5, text: L("وش الجواب الصح؟"), items: [{ label: L("الخيار الأول") }, { label: L("الخيار الثاني") }, { label: L("الخيار الثالث") }], value: 2 }
      : kind === "truefalse" ? { ...base, dur: 4, text: L("العبارة هنا"), value: 1 }
      : kind === "timeline" ? { ...base, text: L("المراحل"), items: [{ label: L("البداية") }, { label: L("الوسط") }, { label: L("النهاية") }] }
      : kind === "cycle" ? { ...base, text: L("الدورة"), items: [{ label: L("مرحلة ١") }, { label: L("مرحلة ٢") }, { label: L("مرحلة ٣") }, { label: L("مرحلة ٤") }] }
      : kind === "mindmap" ? { ...base, text: L("الموضوع"), items: [{ label: L("فرع ١") }, { label: L("فرع ٢") }, { label: L("فرع ٣") }, { label: L("فرع ٤") }] }
      : kind === "proscons" ? { ...base, items: [{ label: L("ميزة"), value: 1 }, { label: L("ميزة ثانية"), value: 1 }, { label: L("عيب"), value: 0 }] }
      : kind === "character" ? { ...base, dur: 4, char: "man" as const, mood: "happy" as const, pose: "point" as const, doodle: "bulb", text: L("تعال أشرح لك") }
      : kind === "doodle" ? { ...base, dur: 4, doodle: "bulb", text: L("فكرة ذكية") }
      : kind === "equation" ? { ...base, text: "2 + 3 = 5" }
      : kind === "fraction" ? { ...base, values: [3, 4], text: L("ثلاثة أرباع") }
      : kind === "vocab" ? { ...base, text: "Knowledge", hl: "ˈnɒlɪdʒ", sub: L("المعرفة"), good: "Knowledge is power." }
      : kind === "pyramid" ? { ...base, text: L("الأولويات"), items: [{ label: L("الأساس") }, { label: L("المستوى الثاني") }, { label: L("القمة") }] }
      : kind === "table" ? { ...base, text: L("المقارنة"), items: [{ label: L("البند: القيمة") }, { label: L("البند الثاني: القيمة") }] }
      : kind === "fillblank" ? { ...base, dur: 4, text: L("عاصمة الكويت هي ___"), good: L("مدينة الكويت") }
      : kind === "cube" ? { ...base, dur: 4, text: L("أربع نقاط مهمة"), items: [{ label: L("الأولى"), icon: "star" as const }, { label: L("الثانية"), icon: "bolt" as const }, { label: L("الثالثة"), icon: "heart" as const }, { label: L("الرابعة"), icon: "check" as const }] }
      : kind === "globe" ? { ...base, text: L("حول العالم") }
      : kind === "text3d" ? { ...base, text: L("شاهين") }
      : kind === "plot" ? { ...base, dur: 4, text: "y = sin(x)", hl: "sin" }
      : kind === "geometry" ? { ...base, shape: "triangle" as const, text: L("المثلث"), items: [{ label: "a" }, { label: "b" }, { label: "c" }], sub: "a² + b² = c²" }
      : kind === "burst" ? { ...base, text: L("تم بنجاح"), icon: "check" as const }
      : kind === "confetti" ? { ...base, text: L("مبروك!") }
      : kind === "dotgrid" ? { ...base, text: L("واحد من كل ٦٣"), value: 31 }
      : kind === "sketchbars" ? { ...base, text: L("قبل وبعد"), items: [{ label: L("قبل"), value: 30 }, { label: L("بعد"), value: 90 }] }
      : kind === "price" ? { ...base, text: L("اسم المنتج"), values: [12, 8], sub: L("اليوم بس") }
      : kind === "offer" ? { ...base, value: 30, text: L("على كل المنتجات") }
      : kind === "menu" ? { ...base, dur: 4, text: L("المنيو"), items: [{ label: L("الصنف الأول"), value: 3 }, { label: L("الصنف الثاني"), value: 4 }] }
      : kind === "rating" ? { ...base, value: 5, suffix: "4.9", text: L("تقييم عملائنا") }
      : kind === "testimonial" ? { ...base, dur: 4, value: 5, text: L("خدمة ممتازة وسريعة"), sub: L("اسم العميل") }
      : kind === "contact" ? { ...base, text: L("تواصل معنا"), items: [{ label: L("واتساب: 99999999"), icon: "chat" as const }, { label: L("الموقع: الكويت"), icon: "pin" as const }] }
      : kind === "hours" ? { ...base, text: L("ساعات العمل"), items: [{ label: L("السبت - الخميس: 9ص - 10م") }] }
      : kind === "specs" ? { ...base, text: L("المواصفات"), items: [{ label: L("غرف"), value: 3, icon: "home" as const }, { label: L("متر"), value: 200, icon: "chart" as const }] }
      : kind === "appointment" ? { ...base, dur: 4, text: L("احجز موعدك"), value: 2 }
      : kind === "beforeafter" ? { ...base, dur: 4, text: L("قبل وبعد"), bad: L("قبل"), good: L("بعد") }
      : kind === "countdown" ? { ...base, text: L("العرض ينتهي بعد") }
      : kind === "delivery" ? { ...base, text: L("توصيل خلال ٣٠ دقيقة") }
      : kind === "dish" ? { ...base, emoji: "🍲", text: L("طازج ومن القلب") }
      : kind === "shine" ? { ...base, emoji: "🚗", text: L("لمعة ما تنقاوم") }
      : kind === "mist" ? { ...base, text: L("عطر يدوم") }
      : kind === "ecg" ? { ...base, value: 72, text: L("صحتك أولاً") }
      : kind === "flight" ? { ...base, dur: 4, text: L("رحلتك الجاية"), items: [{ label: L("الكويت") }, { label: L("جورجيا") }] }
      : kind === "scales" ? { ...base, text: L("حقك محفوظ"), items: [{ label: L("حقوقك") }, { label: L("واجباتك") }], value: 1 }
      : kind === "shutter" ? { ...base, text: L("لحظتك الحلوة") }
      : kind === "giftbox" ? { ...base, text: L("مفاجأة!"), sub: L("هدية مع كل طلب") }
      : kind === "house" ? { ...base, text: L("بيت أحلامك"), sub: L("المفتاح بإيدك") }
      : kind === "ring" ? { ...base, value: 80, text: L("وصلت لهدفك") }
      : kind === "map" ? { ...base, dur: 3.5, text: L("زورونا"), sub: L("السالمية - شارع سالم المبارك") }
      : kind === "route" ? { ...base, dur: 4, text: L("نوصل لين بابك"), items: [{ label: L("المحل") }, { label: L("بيتك") }], sub: L("خلال 30 دقيقة") }
      : kind === "flow" ? { ...base, items: [{ icon: "bulb" as const, label: L("فكرتك") }, { icon: "sparkle" as const, label: L("شاهين") }, { icon: "video" as const, label: L("فيديو") }] }
      : { ...base, text: L("عنوان كبير") };
    setSpec({ ...spec, graphics: [...(spec.graphics ?? []), g].sort((a, b) => a.at - b.at) });
  }

  function addTitle() {
    const f = player.current?.getCurrentFrame() ?? 0;
    const at = Math.max(0, Math.min(videoSeconds(spec) - 1, (f - introFrames(spec)) / MFPS));
    setSpec({ ...spec, titles: [...spec.titles, { text: L("عنوان جديد"), at: +at.toFixed(2), dur: 2.5, pos: "top" as const }].sort((a, b) => a.at - b.at) });
  }
  const removeTitle = (i: number) => setSpec({ ...spec, titles: spec.titles.filter((_, j) => j !== i) });
  const nowAt = () => Math.max(0, Math.min(videoSeconds(spec) - 0.5, ((player.current?.getCurrentFrame() ?? 0) - introFrames(spec)) / MFPS));
  const addEmoji = (e: string) => setSpec({ ...spec, emojis: [...(spec.emojis ?? []), { e, at: +nowAt().toFixed(2), dur: 1.5 }].sort((a, b) => a.at - b.at) });
  const removeEmoji = (i: number) => setSpec({ ...spec, emojis: (spec.emojis ?? []).filter((_, j) => j !== i) });
  /** Brand kit → colours, font and contact line. */
  function applyBrand() {
    if (!kit) return;
    const hex = kit.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
    const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
    const sat = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...c) - Math.min(...c); };
    const accent = [...hex].sort((a, b) => sat(b) - sat(a))[0] ?? spec.colors.accent;
    const bg = [...hex].sort((a, b) => lum(a) - lum(b))[0] ?? spec.colors.bg;
    setSpec({
      ...spec, colors: { ...spec.colors, accent, bg }, font: kit.font || spec.font,
      intro: { ...spec.intro, title: spec.intro.title || kit.name || "" },
      outro: { ...spec.outro, on: true, subtitle: kit.handle || spec.outro.subtitle },
      logo: spec.logo ? { ...spec.logo, on: true } : spec.logo,
    });
  }
  const removeBroll = (i: number) => setSpec({ ...spec, broll: (spec.broll ?? []).filter((_, j) => j !== i) });

  const [cropFile, setCropFile] = useState<File | null>(null);
  /** The customer's logo, added or replaced right here. */
  async function addLogo(file: File) {
    setUploading(true); setError(null);
    try {
      const r = await fetch("/api/uploads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "image", type: file.type, size: file.size, name: file.name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(L(d.error));
      const supabase = createClient();
      const up = await supabase.storage.from("uploads").uploadToSignedUrl(d.path, d.token, file);
      if (up.error) throw new Error(L("تعذّر رفع الشعار."));
      const signed = await supabase.storage.from("uploads").createSignedUrl(d.path, 60 * 60 * 6);
      setSpec((sp) => ({ ...sp, logo: { path: d.path, url: signed.data?.signedUrl ?? "", on: true, pos: sp.logo?.pos ?? "tr", box: sp.logo?.box ?? DEFAULT_LOGO_BOX } }));
    } catch (e) { setError((e as Error).message || L("تعذّر رفع الشعار.")); } finally { setUploading(false); }
  }

  /** Upload a photo and show it at the moment the player is paused on. */
  async function addBroll(file: File) {
    setUploading(true); setError(null);
    try {
      const r = await fetch("/api/uploads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "image", type: file.type, size: file.size, name: file.name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(L(d.error));
      const supabase = createClient();
      const up = await supabase.storage.from("uploads").uploadToSignedUrl(d.path, d.token, file);
      if (up.error) throw new Error(L("تعذّر رفع الصورة."));
      const signed = await supabase.storage.from("uploads").createSignedUrl(d.path, 60 * 60 * 6);
      const at = +nowAt().toFixed(2);
      setSpec((sp) => ({ ...sp, broll: [...(sp.broll ?? []), { path: d.path, url: signed.data?.signedUrl ?? "", at, dur: 2.5 }].sort((a, b) => a.at - b.at) }));
    } catch (e) { setError((e as Error).message || L("تعذّر رفع الصورة.")); } finally { setUploading(false); }
  }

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
          <Link href={newHref} className="btn border border-line bg-white px-6 py-3">{L("مونتاج جديد")}</Link>
        </div>
      </div>
    );
  }

  return (
    <>
    {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); addLogo(f); }} />}
    <EditorFrame fill dark bare title={L("استوديو المونتاج — شاهين")} actions={
      <button type="button" disabled={!!busy} className="btn btn-gold px-5 py-2 text-[14px] shadow-lg"
        onClick={async () => { const d = await call<{ ok: true }>("export", { spec: { ...spec, src: "" } }); if (d) { try { localStorage.removeItem(key); } catch {} setSent(true); } }}>
        {busy === "export" ? L("جاري الإرسال…") : L("⬇️ تصدير الفيديو (MP4)")}
      </button>}><div className="flex min-h-0 flex-1 flex-col">
    <div className="grid grid-cols-1 max-lg:contents lg:min-h-0 lg:flex-1 lg:grid-cols-[74px_250px_minmax(0,1fr)_260px]">
      <nav aria-label={L("الأدوات")} className="order-3 flex shrink-0 items-center gap-1.5 overflow-x-auto border-[var(--st-line)] bg-[var(--st-rail)] px-1 py-2 [scrollbar-width:none] max-lg:border-t max-lg:border-[#C9A45C]/30 lg:order-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-l">
        {RAIL.map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setSheet("tab"); }} className={`flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold ${tab === id ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-transparent text-[var(--st-muted)] hover:bg-white/5"}`}><StudioIcon e={ic} />{L(lb)}</button>)}
      <button type="button" onClick={() => setSheet("sel")} className="flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border border-transparent px-1 py-2 text-[10px] font-bold text-[var(--st-muted)] lg:hidden"><span className="text-[18px]" aria-hidden>⚙️</span>{L("خصائص")}</button>
      </nav>
      <div className="order-1 flex min-h-0 flex-col items-center gap-2 overflow-hidden [background:var(--st-stage)] p-2.5 max-lg:h-[43svh] max-lg:shrink-0 lg:order-3 lg:p-3.5 [&>*]:shrink-0">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {([["9:16", "9:16 ريلز"], ["1:1", "1:1 مربع"], ["16:9", "16:9 يوتيوب"]] as const).map(([a, l]) => <button key={a} type="button" aria-pressed={spec.aspect === a} onClick={() => setSpec((sp) => ({ ...sp, aspect: a }))} className="chip !px-3 !py-1 !text-[12px]">{L(l)}</button>)}
          <span className="px-2 text-[12px] text-subtle" dir="ltr">{seconds}s</span>
        </div>
<div className="flex min-h-0 w-full items-center justify-center" style={{ flex: "1 1 0", containerType: "size" }}>
        <div dir="ltr" className="relative shrink-0 overflow-hidden rounded-3xl border-2 border-[#C9A45C] bg-black shadow-[0_18px_45px_rgba(0,0,0,.65)]" style={{ width: `min(${PREVIEW_BOX[spec.aspect][0]}px, calc(${PREVIEW_BOX[spec.aspect][1]}px * ${width / height}), 100cqw, calc(100cqh * ${width / height}))`, aspectRatio: `${width} / ${height}` }}>
          {mounted ? (
            <Player ref={player} component={MontageVideo} inputProps={spec} durationInFrames={totalFrames(spec)} fps={MFPS}
              compositionWidth={width} compositionHeight={height} style={{ width: "100%" }} controls acknowledgeRemotionLicense />
          ) : <div style={{ aspectRatio: `${width} / ${height}` }} />}
          {pick && mounted && <ElPicker els={spec.els ?? []} picked={picked} onPick={setPicked} onChange={setEls} />}
          {!pick && spec.captions.on && typeof spec.captions.y === "number" && (
            <div className="pointer-events-none absolute inset-x-0 top-0" style={{ aspectRatio: `${width} / ${height}` }}>
              <CaptionDrag x={spec.captions.x ?? 0.5} y={spec.captions.y} onChange={(p) => setSpec((sp) => ({ ...sp, captions: { ...sp.captions, x: p.x, y: p.y } }))} />
            </div>
          )}
          {!pick && spec.logo?.on && spec.logo.box && (
            <div className="pointer-events-none absolute inset-x-0 top-0" style={{ aspectRatio: `${width} / ${height}` }}>
              <LogoDrag box={spec.logo.box} onChange={(b) => setSpec((p) => (p.logo ? { ...p, logo: { ...p.logo, box: b } } : p))} />
            </div>
          )}
        </div>
</div>
      </div>

      <div className={`flex min-w-0 flex-col gap-2.5 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:max-h-[52svh] max-lg:overflow-y-auto max-lg:rounded-t-3xl max-lg:border-t-2 max-lg:border-[#C9A45C] max-lg:shadow-[0_-18px_45px_rgba(0,0,0,.6)] lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:border-l ${sheet === "tab" ? "" : "max-lg:hidden"}`}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-[14px] font-black text-[var(--st-gold)]">{L(RAIL.find((r) => r[0] === tab)?.[2] ?? "")}</h3>
          <button type="button" onClick={() => setSheet(null)} className="rounded-full bg-[#C9A45C] px-4 py-1 text-[12px] font-black text-[#0A1E36] lg:hidden">{L("✓ تم")}</button>
        </div>
        <G on={tab === "texts"}><Card more open title={L("الترجمة")} icon="💬">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
            <span className="font-semibold">{L("إظهار الترجمة على الفيديو")}</span>
            <input type="checkbox" checked={spec.captions.on} onChange={(e) => setSpec({ ...spec, captions: { ...spec.captions, on: e.target.checked } })} className="h-5 w-5" />
          </label>
          {spec.captions.on && <>
            <Sub>{L("مكان الترجمة")}</Sub>
            <div className="flex flex-wrap gap-2">
              {positions.map(([p, l]) => <button key={p} type="button" aria-pressed={typeof spec.captions.y !== "number" && (spec.captions.pos ?? "bottom") === p} onClick={() => setSpec({ ...spec, captions: { ...spec.captions, pos: p, x: null, y: null } })} className="chip">{L(l)}</button>)}
              <button type="button" aria-pressed={typeof spec.captions.y === "number"} onClick={() => setSpec({ ...spec, captions: { ...spec.captions, x: spec.captions.x ?? 0.5, y: spec.captions.y ?? (spec.layout === "board" ? 0.88 : 0.75) } })} className="chip">{L("✋ تحريك حر")}</button>
            </div>
            {["split", "circle", "corner", "card"].includes(spec.layout ?? "full") && <p className="text-[12px] text-subtle">{L("بهالتقسيمة الكلام يطلع كبير داخل اللوحة نفسها. «فوق/بالوسط/تحت» تشتغل بالشاشة الكاملة واللوحة المتحركة والموشن والفيديو التعليمي.")}</p>}
            {typeof spec.captions.y === "number" && <p className="text-[13px] text-subtle">{L("اسحب المستطيل الذهبي على الفيديو لأي مكان تبيه.")}</p>}
            <Sub>{L("شكل الترجمة")}</Sub>
          </>}
          {spec.captions.on && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={spec.captions.shadow !== false} onChange={(e) => setSpec({ ...spec, captions: { ...spec.captions, shadow: e.target.checked } })} className="h-4 w-4" />{L("ظل وحدود غامقة خلف الترجمة")}</label>}
          {spec.captions.on && <div className="flex flex-wrap gap-2">{styles.map(([s, l]) => <button key={s} type="button" aria-pressed={spec.captions.style === s} onClick={() => setSpec({ ...spec, captions: { ...spec.captions, style: s } })} className="chip">{L(l)}</button>)}</div>}
        </Card></G>

        <G on={tab === "colors"}><Card more open title={L("تعديل الألوان")} icon="🎨">
          <div className="flex flex-col gap-2.5">
            {(Object.keys(colorLabels) as (keyof typeof colorLabels)[]).map((k) => (
              <label key={k} className="flex cursor-pointer flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-subtle">{colorLabels[k]}</span>
                <span className="relative flex h-10 items-center justify-center rounded-xl border border-line text-[11px] font-bold" dir="ltr" style={{ background: spec.colors[k], color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,.6)" }}>
                  {spec.colors[k].toUpperCase()}
                  <input type="color" value={spec.colors[k]} onChange={(e) => setSpec({ ...spec, colors: { ...spec.colors, [k]: e.target.value } })} aria-label={colorLabels[k]} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </span>
              </label>
            ))}
          </div>
        </Card></G>

        <G on={tab === "texts"}><Card more open title={L("تعديل النصوص")} icon="✍️">
          <div className="flex flex-col gap-2.5">
            {texts.map((f) => (
              <div key={f.key} className="flex items-end gap-2">
                <label className="flex flex-1 flex-col gap-1">
                  <span className="text-[12px] text-subtle">{L(f.label)}</span>
                  <input value={f.value} onChange={(e) => setSpec(setMontageText(spec, f.key, e.target.value))} className="field" />
                </label>
                {f.key.startsWith("titles.") && <button type="button" onClick={() => removeTitle(Number(f.key.split(".")[1]))} aria-label={LT(`حذف ${L(f.label)}`, `Delete ${L(f.label)}`)} className="mb-1 rounded-lg px-3 py-2 text-red-700 hover:bg-red-50">{L("حذف")}</button>}
              </div>
            ))}
            <button type="button" onClick={addTitle} className="btn border border-dashed border-field bg-white py-2.5 text-[14px]">{L("＋ أضف عنوان متحرك عند اللحظة اللي واقف عليها بالفيديو")}</button>
          </div>

          <Sub>{L("البداية والنهاية")}</Sub>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={spec.intro.on} onClick={() => setSpec({ ...spec, intro: { ...spec.intro, on: !spec.intro.on, title: spec.intro.title || L("اسم نشاطك") } })} className="chip">{L("بطاقة البداية")}</button>
            <button type="button" aria-pressed={spec.outro.on} onClick={() => setSpec({ ...spec, outro: { ...spec.outro, on: !spec.outro.on, title: spec.outro.title || L("تابعنا للمزيد") } })} className="chip">{L("بطاقة النهاية")}</button>
          </div>
        </Card></G>

        <G on={tab === "texts"}><Card more open title={L("تغيير الخط")} icon="🔤">
          <FontPicker value={spec.font} onChange={(id) => setSpec({ ...spec, font: id })} />
        </Card></G>

        <G on={tab === "fx"}><Card more open title={L("الرسوم المتحركة والشاشة المقسومة")} icon="✨">
          <Sub>{L("شكل الفيديو")}</Sub>
          <div className="flex flex-wrap gap-2">
            {spec.layout === "board" ? <span className="text-[14px] text-subtle">{L("فيديو متحرك: الرسوم تملأ الشاشة مع صوت الشرح.")}</span>
              : LAYOUTS.map(([v, l]) => <button key={v} type="button" aria-pressed={(spec.layout ?? "full") === v} onClick={() => setSpec({ ...spec, layout: v })} className="chip">{L(l)}</button>)}
          </div>
          {spec.layout && spec.layout !== "full" && (
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={(spec.panel ?? "light") === "light"} onClick={() => setSpec({ ...spec, panel: "light" })} className="chip">{L("لوحة فاتحة")}</button>
              <button type="button" aria-pressed={spec.panel === "dark"} onClick={() => setSpec({ ...spec, panel: "dark" })} className="chip">{L("لوحة داكنة")}</button>
            </div>
          )}
          {(spec.graphics ?? []).some((g) => g.kind === "character") && (
            <div className="flex flex-col gap-2"><span className="text-[13px] font-semibold text-navy-800">{L("ستايل الشخصية")}</span>
              <div className="flex flex-wrap gap-2">{DSTYLES.map(([v, l]) => <button key={v} type="button" aria-pressed={(spec.cstyle ?? "marker") === v} onClick={() => setSpec({ ...spec, cstyle: v === "marker" ? undefined : v, ...(v !== "marker" && DSTYLE_BOARD[v] ? { board: DSTYLE_BOARD[v], panel: DARK_BOARDS.includes(DSTYLE_BOARD[v]!) ? "dark" : spec.panel } : {}) })} className="chip">{L(v === "marker" ? "كرتون ملوّن" : l)}</button>)}</div>
            </div>
          )}
          {(spec.graphics ?? []).some((g) => g.kind === "doodle" || (g.kind === "character" && g.doodle)) && (
            <div className="flex flex-col gap-2"><span className="text-[13px] font-semibold text-navy-800">{L("ستايل الرسمات")}</span>
              <div className="flex flex-wrap gap-2">{DSTYLES.map(([v, l]) => <button key={v} type="button" aria-pressed={(spec.dstyle ?? "marker") === v} onClick={() => setSpec({ ...spec, dstyle: v === "marker" ? undefined : v, ...(v !== "marker" && DSTYLE_BOARD[v] ? { board: DSTYLE_BOARD[v], panel: DARK_BOARDS.includes(DSTYLE_BOARD[v]!) ? "dark" : spec.panel } : {}) })} className="chip">{L(l)}</button>)}</div>
            </div>
          )}
          {spec.layout && spec.layout !== "full" && (
            <div className="flex flex-col gap-2"><span className="text-[13px] font-semibold text-navy-800">{L("خلفية اللوحة")}</span>
              <div className="flex flex-wrap gap-2">{BOARD_STYLES.map(([v, l]) => <button key={v} type="button" aria-pressed={(spec.board ?? "soft") === v} onClick={() => setSpec({ ...spec, board: v })} className="chip">{L(l)}</button>)}</div>
            </div>
          )}
          <div className="flex flex-col gap-2"><span className="text-[13px] font-semibold text-navy-800">{L("مكان النص بكل المشاهد")}</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={spec.tpos !== "top"} onClick={() => setSpec({ ...spec, tpos: undefined })} className="chip">{L("تحت الرسمة")}</button>
              <button type="button" aria-pressed={spec.tpos === "top"} onClick={() => setSpec({ ...spec, tpos: "top" })} className="chip">{L("فوق الرسمة")}</button>
            </div>
          </div>
          <div className="flex flex-col gap-2"><span className="text-[13px] font-semibold text-navy-800">{L("حجم النص بكل المشاهد")}</span>
            <div className="flex flex-wrap gap-2">{([[0.8, "أصغر"], [1, "عادي"], [1.2, "أكبر"], [1.4, "كبير جداً"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={(spec.tscale ?? 1) === v} onClick={() => setSpec({ ...spec, tscale: v === 1 ? undefined : v })} className="chip">{L(l)}</button>)}</div>
          </div>
          <p className="text-[13px] leading-6 text-subtle">{L("المشاهد تطلع مع كلامك بالضبط. تقدر تكتب لشاهين تحت مثلاً: «لما أقول دقيقة حط ساعة فوق»، أو تضيفها بنفسك عند اللحظة اللي واقف عليها بالفيديو.")}</p>
          {(spec.graphics ?? []).some((g) => g.kind === "scene" && (g.text || g.sub)) && (() => {
            const sc = (spec.graphics ?? []).filter((g) => g.kind === "scene" && (g.text || g.sub));
            const first = sc[0];
            const all = (patch: Partial<typeof first>) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x) => (x.kind === "scene" && (x.text || x.sub) ? { ...x, ...patch } : x)) });
            return (
              <div className="flex flex-col gap-3 rounded-2xl border border-line bg-tint/50 p-3 text-[13px]">
                <span className="font-semibold text-navy-800">{L("نص كل المشاهد (يتغيّر بكل المشاهد مرة وحدة)")}</span>
                <label className="flex items-center gap-3">{L("مكان النص")}<input type="range" min={5} max={95} value={Math.round((first.ty ?? 0.12) * 100)} onChange={(e) => all({ ty: Number(e.target.value) / 100 })} className="w-40" /></label>
                <label className="flex items-center gap-3">{L("الحجم")}<input type="range" min={50} max={160} value={Math.round((first.ts ?? 1) * 100)} onChange={(e) => all({ ts: Number(e.target.value) / 100 })} className="w-40" /></label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={first.shade !== false} onChange={(e) => all({ shade: e.target.checked })} />{L("ظل غامق خلف النص")}</label>
                <button type="button" onClick={() => setPerScene(!perScene)} className="chip self-start">{perScene ? L("إخفاء تعديل كل مشهد لحاله") : L("تعديل كل مشهد لحاله (اختياري)")}</button>
              </div>
            );
          })()}
          {(spec.graphics ?? []).some((g) => g.kind === "site") && (
            <label className="flex flex-col gap-1.5 text-[14px]"><span className="font-semibold">{L("ستايل تصفّح الموقع")}</span>
              <select className="field" defaultValue="" onChange={(e) => { const st = siteStyleById(e.target.value); if (!st) return; let n = 0; setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x) => (x.kind === "site" && x.site ? { ...x, site: { ...x.site, look: lookFor(st, n++) } } : x)) }); }}>
                <option value="">{L("غيّر الستايل (50 ستايل)…")}</option>
                {SITE_GROUPS.map((gr) => <optgroup key={gr} label={L(gr)}>{SITE_STYLES.filter((x) => x.group === gr).map((x) => <option key={x.id} value={x.id}>{L(x.name)}</option>)}</optgroup>)}
              </select></label>
          )}
          <Sub>{L("المشاهد المتحركة")}</Sub>
          <div className="flex flex-col gap-2">
            {(spec.graphics ?? []).length === 0 && <p className="text-[13px] text-subtle">{L("ما فيه مشاهد للحين.")}</p>}
            {(spec.graphics ?? []).map((g, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-[14px]">
                <button type="button" onClick={() => player.current?.seekTo(introFrames(spec) + Math.round(g.at * MFPS))} className="shrink-0 rounded-lg bg-tint px-2 py-1 font-mono text-[12px]" dir="ltr">{g.at.toFixed(1)}s</button>
                <span className="shrink-0 font-semibold">{L(GRAPHIC_KINDS.find((k) => k[0] === g.kind)?.[1] ?? (g.kind === "site" ? "تصفّح الموقع" : g.kind === "clip" ? "لقطة واقعية" : ""))}</span>
                {g.kind === "opus" ? <>
                  <span className="shrink-0 font-semibold">✨ {OPUS_PICK.find((x) => x[0] === g.oid)?.[1] ?? g.oid}</span>
                  {(OPUS_PICK.find((x) => x[0] === g.oid)?.[3] ?? []).map((_, k) => <input key={k} value={g.otexts?.[k] ?? ""} maxLength={80} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, otexts: Object.assign([...(x.otexts ?? [])], { [k]: e.target.value }) } : x)) })} className="min-w-[120px] flex-1 rounded-lg border border-line px-2 py-1 text-[13px]" aria-label={L("نص الحركة")} />)}
                </> : <span className="min-w-0 flex-1 truncate text-subtle">{g.text ?? g.items?.map((x) => x.label).join(" · ") ?? g.good ?? ""}</span>}
                {(g.kind === "headline" || g.kind === "quote" || g.kind === "arrow") && (
                  <select value={g.fx ?? ""} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, fx: (e.target.value || undefined) as typeof x.fx, hl: x.hl || x.text?.split(/\s+/).slice(-1)[0] } : x)) })} aria-label={L("تأثير الكلمة")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                    <option value="">{L("بدون تأثير")}</option><option value="marker">{L("تظليل")}</option><option value="circle">{L("دائرة")}</option><option value="underline">{L("خط تحت")}</option><option value="typewriter">{L("آلة كاتبة")}</option>
                  </select>
                )}
                {g.kind === "character" && (
                  <>
                    <select value={g.char ?? "man"} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, char: e.target.value as typeof x.char } : x)) })} aria-label={L("الشخصية")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      {Object.entries(CHARS).map(([k, c]) => <option key={k} value={k}>{L(c.label)}</option>)}
                    </select>
                    <select value={g.char2 ?? ""} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, char2: (e.target.value || undefined) as typeof x.char2 } : x)) })} aria-label={L("شخصية ثانية (حوار)")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      <option value="">{L("بدون حوار")}</option>
                      {Object.entries(CHARS).map(([k, c]) => <option key={k} value={k}>{L("مع")} {L(c.label)}</option>)}
                    </select>
                    <select value={g.mood ?? "happy"} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, mood: e.target.value as typeof x.mood } : x)) })} aria-label={L("الشعور")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      {MOODS.map((k) => <option key={k} value={k}>{L({ happy: "مبتسم", surprised: "متفاجئ", think: "يفكر", sad: "حزين", wow: "مبهور" }[k])}</option>)}
                    </select>
                    <select value={g.pose ?? "idle"} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, pose: e.target.value as typeof x.pose } : x)) })} aria-label={L("الحركة")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      {POSES.map((k) => <option key={k} value={k}>{L({ idle: "واقف", point: "يأشّر", wave: "يلوّح" }[k])}</option>)}
                    </select>
                    <select value={g.tpos ?? ""} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, tpos: (e.target.value || undefined) as "top" | undefined } : x)) })} aria-label={L("مكان الكتابة")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      <option value="">{L("الكتابة تحت")}</option><option value="top">{L("الكتابة فوق")}</option>
                    </select>
                    <select value={g.side ?? "r"} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, side: e.target.value as "l" | "r" } : x)) })} aria-label={L("مكانه")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                      <option value="r">{L("يمين")}</option><option value="l">{L("يسار")}</option>
                    </select>
                  </>
                )}
                {g.kind === "terrain" && (
                  <>
                    <input defaultValue={g.place ?? ""} placeholder={L("اسم المكان")} aria-label={L("اسم المكان")} onBlur={async (e) => {
                      const q = e.target.value.trim(); if (!q || q === g.place) return;
                      try { const r = await fetch(`/api/map/geocode?q=${encodeURIComponent(q)}`); const res = await r.json(); if (!r.ok) { alert(res.error || "ما لقيت المكان."); return; }
                        setSpec((sp) => ({ ...sp, graphics: (sp.graphics ?? []).map((x, j) => (j === i ? { ...x, place: q, lat: res.lat, lon: res.lon, zoom: res.zoom } : x)) })); } catch { /* ignore */ }
                    }} className="w-32 shrink-0 rounded-lg border border-line bg-white px-2 py-1" />
                    <select value={g.mapmode ?? "sat"} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, mapmode: e.target.value as "sat" | "relief" } : x)) })} aria-label={L("نوع الخريطة")} className="shrink-0 rounded-lg border border-line bg-white px-2 py-1">
                      <option value="sat">{L("أقمار صناعية")}</option><option value="relief">{L("تضاريس")}</option>
                    </select>
                  </>
                )}
                {(g.kind === "doodle" || g.kind === "character") && !g.items?.length && (
                  <select value={g.doodle ?? (g.kind === "character" ? "" : "bulb")} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, doodle: e.target.value || undefined } : x)) })} aria-label={L("الرسمة")} className="shrink-0 rounded-lg border border-line bg-white px-1 py-1 text-[12px]">
                    {g.kind === "character" && <option value="">{L("بدون رسمة")}</option>}{Object.entries(DOODLES).map(([k, d]) => <option key={k} value={k}>{L(d.label)}</option>)}
                  </select>
                )}
                <button type="button" onClick={() => setSpec({ ...spec, graphics: (spec.graphics ?? []).filter((_, j) => j !== i) })} className="shrink-0 rounded-lg px-2 py-1 text-red-700 hover:bg-red-50">{L("حذف")}</button>
                {perScene && g.kind === "scene" && (g.text || g.sub) && (
                  <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2 text-[12px]">
                    <label className="flex items-center gap-2">{L("مكان النص")}<input type="range" min={5} max={95} value={Math.round((g.ty ?? 0.12) * 100)} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, ty: Number(e.target.value) / 100 } : x)) })} className="w-28" /></label>
                    <label className="flex items-center gap-2">{L("الحجم")}<input type="range" min={50} max={160} value={Math.round((g.ts ?? 1) * 100)} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, ts: Number(e.target.value) / 100 } : x)) })} className="w-24" /></label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={g.shade !== false} onChange={(e) => setSpec({ ...spec, graphics: (spec.graphics ?? []).map((x, j) => (j === i ? { ...x, shade: e.target.checked } : x)) })} />{L("ظل غامق خلف النص")}</label>
                  </div>
                )}
              </div>
            ))}
          </div>
          <span className="text-[13px] font-semibold text-navy-800">{L("＋ أضف مشهد عند اللحظة اللي واقف عليها:")}</span>
          <div className="flex flex-wrap gap-2">{GRAPHIC_KINDS.filter(([k]) => k !== "scene").map(([k, l]) => <button key={k} type="button" onClick={() => addGraphic(k)} className="chip">{L(l)}</button>)}</div>
          {/* (311) the Opus motions that read Arabic well: added at the moment the preview is standing on */}
          <label className="flex flex-col gap-1.5 rounded-2xl bg-tint p-3 text-[14px]">
            <b>✨ {L("حركات احترافية")} ({OPUS_PICK.length})</b>
            <select value="" onChange={(e) => { const id = e.target.value; if (!id) return; const p = OPUS_PICK.find((x) => x[0] === id); const f = player.current?.getCurrentFrame() ?? 0; const at = +Math.max(0, Math.min(videoSeconds(spec) - 1, (f - introFrames(spec)) / MFPS)).toFixed(2); setSpec({ ...spec, graphics: [...(spec.graphics ?? []), { kind: "opus" as const, oid: id, at, dur: Math.min(6, Math.max(2, (p?.[4] ?? 120) / MFPS)), otexts: (p?.[3] ?? []).map((_, k) => [L("عنوان قوي"), L("سطر يشرح الفكرة"), L("اطلب الحين")][k] ?? "") }].sort((a, b) => a.at - b.at) }); }} className="field bg-white" aria-label={L("حركات احترافية")}>
              <option value="">{L("اختر حركة…")}</option>
              {OPUS_GROUPS.map(([c, label]) => <optgroup key={c} label={L(label)}>{OPUS_PICK.filter((x) => x[2] === c).map(([id, t]) => <option key={id} value={id}>{t}</option>)}</optgroup>)}
            </select>
            <span className="text-[12px] text-subtle">{L("تنضاف عند اللحظة اللي واقف عليها، وتعدّل نصوصها من القائمة فوق.")}</span>
          </label>
          <Sub>{L("🎨 ارسم مشهد بالذكاء الاصطناعي")}</Sub>
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3">
            <input value={drawText} onChange={(e) => setDrawText(e.target.value)} maxLength={400} className="field" placeholder={L("مثال: ثلاث رجال بالديوانية يشربون شاي ويطالعون جوالاتهم")} />
            <div className="flex flex-wrap gap-2">{ILLUS_STYLES.map(([v, l]) => <button key={v} type="button" aria-pressed={(drawStyle || spec.illus || "gulf-cartoon") === v} onClick={() => setDrawStyle(v)} className="chip">{L(l)}</button>)}</div>
            <button type="button" disabled={drawText.trim().length < 3 || !!busy} className="btn btn-primary self-start px-5 py-2.5"
              onClick={async () => {
                const f = player.current?.getCurrentFrame() ?? 0;
                const at = +Math.max(0, Math.min(videoSeconds(spec) - 1, (f - introFrames(spec)) / MFPS)).toFixed(2);
                const d = await call<{ img: string; url: string; prompt: string; style: string }>("illustrate", { prompt: drawText, style: drawStyle || spec.illus });
                if (d) { setSpec({ ...spec, illus: d.style || spec.illus, graphics: [...(spec.graphics ?? []), { kind: "scene" as const, at, dur: 3.5, img: d.img, url: d.url, prompt: d.prompt, style: d.style }].sort((a, b) => a.at - b.at) }); setDrawText(""); }
              }}>{L("ارسم وأضف عند اللحظة الحالية")} ({editCost} {L("ريشة")})</button>
          </div>
        </Card></G>

        <G on={tab === "fx"}><Card more open title={L("لمسات احترافية")} icon="🎬">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="font-semibold">{L("🔊 مؤثرات صوتية")}</span>
              <input type="checkbox" checked={!!spec.sfx} onChange={(e) => setSpec({ ...spec, sfx: e.target.checked })} className="h-5 w-5" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="font-semibold">{L("📊 شريط تقدّم فوق")}</span>
              <input type="checkbox" checked={!!spec.progress} onChange={(e) => setSpec({ ...spec, progress: e.target.checked })} className="h-5 w-5" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 sm:col-span-2">
              <span className="font-semibold">{L("🎞 تصدير بجودة 4K (ليوتيوب، يتأخر أكثر)")}</span>
              <input type="checkbox" checked={spec.quality === "4k"} onChange={(e) => setSpec({ ...spec, quality: e.target.checked ? "4k" : "1080" })} className="h-5 w-5" />
            </label>
          </div>

          <Sub>{L("الانتقال عند كل قطع")}</Sub>
          <div className="flex flex-wrap gap-2">{transitions.map(([v, l]) => <button key={v} type="button" aria-pressed={!spec.opus && (spec.transition ?? "none") === v} onClick={() => setSpec({ ...spec, transition: v, opus: undefined })} className="chip">{L(l)}</button>)}</div>
          {/* (310) the 96 professional transitions of Opus: one for every cut, or a different one at each cut */}
          <div className="flex flex-col gap-2 rounded-2xl bg-tint p-3">
            <span className="text-[13.5px] font-bold">✨ {L("انتقالات احترافية")} ({OPUS_TRANSITIONS.length})</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={spec.opus === "mix"} onClick={() => setSpec({ ...spec, opus: "mix", transition: "none" })} className="chip">🎲 {L("منوّع: انتقال مختلف بكل قطع")}</button>
              <button type="button" aria-pressed={!spec.opus && spec.transition === "none"} onClick={() => setSpec({ ...spec, opus: undefined, transition: "none" })} className="chip">✂️ {L("بدون انتقالات (قطع مباشر)")}</button>
            </div>
            <select value={spec.opus && spec.opus !== "mix" ? spec.opus : ""} onChange={(e) => setSpec({ ...spec, opus: e.target.value || undefined, transition: e.target.value ? "none" : spec.transition })} className="field bg-white text-[14px]" aria-label={L("انتقالات احترافية")}>
              <option value="">{L("اختر انتقال واحد لكل القطعات…")}</option>
              {OPUS_TRANSITIONS.map(([v, l]) => <option key={v} value={v}>{L(l)}</option>)}
            </select>
            <span className="text-[12px] text-subtle">{L("انتقال حقيقي بين اللقطتين، والمعاينة فوق تتحدث على طول.")}</span>
          </div>

          <Sub>{L("ستايل النصوص على الفيديو")}</Sub>
          <div className="flex flex-wrap gap-2">{TITLE_STYLES.map(([v, l]) => <button key={v} type="button" aria-pressed={spec.titles.length > 0 && spec.titles.every((t) => (t.style ?? "pill") === v)} onClick={() => setSpec({ ...spec, titles: spec.titles.map((t) => ({ ...t, style: v })) })} className="chip">{L(l)}</button>)}</div>
          <label className="flex items-center gap-3 text-[14px]"><span className="shrink-0 font-semibold">{L("مكان كل النصوص")}</span>
            <input type="range" min={5} max={95} value={Math.round((spec.titleY ?? 0.2) * 100)} onChange={(e) => setSpec({ ...spec, titleY: Number(e.target.value) / 100, graphics: (spec.graphics ?? []).map((g) => (g.ty == null ? g : { ...g, ty: undefined })) })} className="w-full" />
            {spec.titleY != null && <button type="button" onClick={() => setSpec({ ...spec, titleY: undefined })} className="shrink-0 text-[13px] text-navy-700 underline">{L("رجّع")}</button>}</label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3"><span className="font-semibold">{L("حركة سينمائية بطيئة")}</span>
              <input type="checkbox" checked={!!spec.drift} onChange={(e) => setSpec({ ...spec, drift: e.target.checked })} className="h-5 w-5" /></label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3"><span className="font-semibold">{L("حواف داكنة (فينييت)")}</span>
              <input type="checkbox" checked={!!spec.vignette} onChange={(e) => setSpec({ ...spec, vignette: e.target.checked })} className="h-5 w-5" /></label>
          </div>

          <Sub>{L("🎞 حبيبات الفيلم")}</Sub>
          <GrainPicker spec={spec} setSpec={setSpec} />

          <Sub>{L("🥁 حركة مع إيقاع الموسيقى")}</Sub>
          <BeatPanel spec={spec} setSpec={setSpec} total={totalFrames(spec) / MFPS} />

          <Sub>{L("ستيكرات متحركة")}</Sub>
          <StickerPanel spec={spec} setSpec={setSpec} nowAt={nowAt} />

          <Sub>{L("شعار نشاطك")}</Sub>
          {spec.logo ? (
            <>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
                <span className="font-semibold">{L("إظهار الشعار بالزاوية")}</span>
                <input type="checkbox" checked={spec.logo.on} onChange={(e) => setSpec({ ...spec, logo: { ...spec.logo!, on: e.target.checked } })} className="h-5 w-5" />
              </label>
              {spec.logo.on && <div className="flex flex-wrap gap-2">
                {corners.map(([c, l]) => <button key={c} type="button" aria-pressed={!spec.logo!.box && spec.logo!.pos === c} onClick={() => setSpec({ ...spec, logo: { ...spec.logo!, pos: c, box: null } })} className="chip">{L(l)}</button>)}
                <button type="button" aria-pressed={!!spec.logo.box} onClick={() => setSpec({ ...spec, logo: { ...spec.logo!, box: spec.logo!.box ?? DEFAULT_LOGO_BOX } })} className="chip">{L("✋ تحريك وتكبير حر")}</button>
              </div>}
              {spec.logo.on && spec.logo.box && <LogoSize box={spec.logo.box} onChange={(b) => setSpec({ ...spec, logo: { ...spec.logo!, box: b } })} />}
              <label className="btn btn-outline cursor-pointer self-start px-4 py-2 text-sm">{L("تغيير الشعار")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} /></label>
            </>
          ) : (
            <label className="btn btn-outline cursor-pointer self-start px-4 py-2 text-sm">{L("⬆️ ارفع شعارك")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} /></label>
          )}

          <Sub>{L("إيموجي")}</Sub>
          {(spec.emojis ?? []).length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {(spec.emojis ?? []).map((x, i) => (
                <li key={i} className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pe-1 ps-3 text-[14px]">
                  <span className="text-[18px]">{x.e}</span><span className="text-subtle" dir="ltr">{x.at.toFixed(1)}s</span>
                  <button type="button" onClick={() => removeEmoji(i)} aria-label={LT(`حذف ${x.e}`, `Delete ${x.e}`)} className="rounded-full px-2 text-red-700 hover:bg-red-50">×</button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[12px] text-subtle">{L("وقّف الفيديو عند اللحظة اللي تبيها، واضغط على إيموجي لإضافته.")}</p>
          <div className="flex flex-wrap gap-1.5">{EMOJIS.map((e) => <button key={e} type="button" onClick={() => addEmoji(e)} aria-label={LT(`أضف ${e}`, `Add ${e}`)} className="rounded-xl border border-line bg-white px-2.5 py-1.5 text-[20px] hover:border-gold-500">{e}</button>)}</div>
        </Card></G>

        <G on={tab === "audio"}><Card more open title={L("الصورة والصوت")} icon="🎛️">
          <Sub>{L("ستايل الألوان والإضاءة")} {spec.autoBright && spec.autoBright > 1 ? L("(صحّحنا إضاءة الفيديو الغامق تلقائياً)") : ""}</Sub>
          <div className="flex flex-wrap gap-2">{GRADES.map(([g, l]) => <button key={g} type="button" aria-pressed={(spec.grade ?? "none") === g} onClick={() => setSpec({ ...spec, grade: g })} className="chip">{L(l)}</button>)}</div>
          {(spec.face ?? []).length > 0 && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="font-semibold">{L("🎯 تتبّع الوجه (القص يلحق الشخص)")}</span>
              <input type="checkbox" checked={!!spec.track} onChange={(e) => setSpec({ ...spec, track: e.target.checked })} className="h-5 w-5" />
            </label>
          )}
          <Sub>{L("صوت الفيديو الأصلي")}</Sub>
          <div className="flex flex-wrap gap-2">
            {([[1, L("كامل")], [0.25, L("منخفض")], [0, L("صامت")]] as const).map(([v, l]) => <button key={l} type="button" aria-pressed={Math.abs((spec.videoVolume ?? 1) - v) < 0.14} onClick={() => setSpec({ ...spec, videoVolume: v })} className="chip">{L(l)}</button>)}
          </div>
          {kit && <button type="button" onClick={applyBrand} className="btn border border-gold-500 bg-gold-500/10 py-2.5 text-[14px] font-semibold text-navy-900">{L("🏷️ طبّق هويتي التجارية (الألوان، الخط، الشعار، الحساب)")}</button>}
        </Card></G>

        <G on={tab === "audio"}><Card more open title={L("التعليق الصوتي")} icon="🎙️">
          {spec.vo ? (
            /* the voice track: play it, or ✕ to delete and record a new one */
            <div className="flex items-center gap-3 rounded-2xl border border-navy-800/15 bg-navy-800 px-3 py-3 text-white">
              <button type="button" onClick={toggleVo} aria-label={voPlaying ? L("إيقاف") : L("تشغيل الصوت")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-500 text-navy-900">{voPlaying ? "❚❚" : "▶"}</button>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="truncate text-[14px] font-semibold">🎙️ {voName}</span>
                <span aria-hidden className="flex h-5 items-center gap-[3px] overflow-hidden">
                  {Array.from({ length: 34 }, (_, i) => <span key={i} className="w-[3px] rounded-full bg-gold-500/80" style={{ height: `${25 + Math.abs(Math.sin(i * 1.7) * 75)}%` }} />)}
                </span>
              </div>
              <span className="shrink-0 text-[12px] text-white/70" dir="ltr">{voSecs.toFixed(0)}s</span>
              <button type="button" onClick={removeVo} aria-label={L("حذف التعليق الصوتي")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[18px] hover:bg-red-600">✕</button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] text-subtle">{L("اكتب الكلام واختر الصوت، وبيتسجّل فوق الفيديو والترجمة تمشي معه.")}</p>
              <textarea value={voText} onChange={(e) => setVoText(e.target.value)} rows={5} maxLength={1500} className="field" placeholder={L("اكتب الكلام اللي تبي ينقال…")} />
              {voices.length > 0 && (
                <div className="flex flex-col gap-2">
                  <Sub>{L("اللهجة")}</Sub>
                  <div className="flex flex-wrap gap-2">{([["same", "مثل ما كتبت"], ...ARAB_DIALECTS.map(([v, ar]) => [v, ar] as const), ["en", "English"]] as (readonly [string, string])[]).filter(([v]) => v === "same" || !availD || availD.has(v)).map(([v, l]) => <button key={v} type="button" aria-pressed={voDialect === v} onClick={() => setVoDialect(v)} className="chip">{L(l)}</button>)}</div>
                  <Sub>{L("إحساس الصوت")}</Sub>
                  <div className="flex flex-wrap gap-2">{[["plain", "عادي"], ...TONES.filter(([v]) => v !== "auto")].map(([v, l]) => <button key={v} type="button" aria-pressed={voTone === v} onClick={() => setVoTone(v)} className="chip">{L(l)}</button>)}</div>
                  <Sub>{L("اختر الصوت")}</Sub>
                  <button type="button" aria-pressed={voVoice === "auto"} onClick={() => setVoVoice("auto")} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start ${voVoice === "auto" ? "border-navy-800 bg-navy-800 text-white" : "border-line bg-white"}`}><span aria-hidden>✨</span><span className="flex-1 font-semibold">{L("تلقائي (حسب اللهجة)")}</span>{voVoice === "auto" && <span aria-hidden>✓</span>}</button>
                  {voices.map((v) => (
                    <button key={v.id} type="button" aria-pressed={voVoice === v.id} onClick={() => setVoVoice(v.id)}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start ${voVoice === v.id ? "border-navy-800 bg-navy-800 text-white" : "border-line bg-white"}`}>
                      <span aria-hidden>🎙️</span><span className="flex-1 font-semibold">{L(v.name)}</span>{voVoice === v.id && <span aria-hidden>✓</span>}
                    </button>
                  ))}
                </div>
              )}
              <button type="button" disabled={!voText.trim() || !!busy} className="btn btn-primary self-start px-5 py-2.5"
                onClick={async () => {
                  const d = await call<{ spec: MontageSpec; url: string; text: string }>("voice", { spec: { ...spec, src: "", words: [], face: [] }, text: voText, voice: voVoice, dialect: voDialect, vtype: voType, tone: voTone });
                  if (d) { setSpec((sp) => ({ ...sp, segments: d.spec.segments, videoVolume: d.spec.videoVolume, vo: { ...d.spec.vo!, url: d.url } })); setVoText(d.text); }
                }}>
                {busy === "voice" ? L("جاري التسجيل…") : LT(`🎙️ سجّل الصوت (${editCost} ريشة)`, `🎙️ Record voice (${editCost} credits)`)}
              </button>
            </div>
          )}
        </Card></G>

        <G on={tab === "images"}><Card more open title={L("صور إضافية فوق الكلام")} icon="🖼️">
          {(spec.broll ?? []).length > 0 ? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {(spec.broll ?? []).map((b, i) => (
                <li key={b.path + i} className="relative overflow-hidden rounded-xl border border-line bg-tint">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.url && <img src={b.url} alt="" className="aspect-square w-full object-cover" />}
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 text-[11px] text-white" dir="ltr">{b.at.toFixed(1)}s</span>
                  {b.cut ? <span className="absolute right-1 top-1 rounded bg-emerald-600 px-1.5 text-[11px] text-white">{L("مقصوصة ✓")}</span> : (
                    <button type="button" disabled={!!busy} title={L("شيل الخلفية")} className="absolute bottom-1 left-1 rounded-lg bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-navy-900"
                      onClick={async () => { const d = await call<{ path: string; url: string }>("cutout", { path: b.path, bucket: b.bucket ?? "uploads" }); if (d) setSpec((sp) => ({ ...sp, broll: (sp.broll ?? []).map((x) => (x.path === b.path ? { ...x, path: d.path, url: d.url, bucket: "results" as const, cut: true } : x)) })); }}>
                      {busy === "cutout" ? "…" : L("✂️ شيل الخلفية")}
                    </button>
                  )}
                  <button type="button" onClick={() => removeBroll(i)} aria-label={L("حذف الصورة")} className="absolute left-1 top-1 rounded-full bg-white/90 px-2 text-red-700">×</button>
                </li>
              ))}
            </ul>
          ) : <p className="text-[13px] text-subtle">{L("ما فيه صور إضافية. أضف صور منتجاتك أو محلك وبتطلع فوق الكلام.")}</p>}
          <label className={`btn border border-dashed border-field bg-white py-2.5 text-[14px] ${uploading ? "opacity-60" : "cursor-pointer"}`}>
            {uploading ? L("جاري رفع الصورة…") : L("＋ أضف صورة عند اللحظة اللي واقف عليها بالفيديو")}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) addBroll(f); e.target.value = ""; }} />
          </label>
          <p className="text-[12px] text-subtle">{LT(`«✂️ شيل الخلفية» يخلّي المنتج يطفو فوق الفيديو بدون خلفية (${editCost} ريشة).`, `“✂️ Remove background” makes the product float over the video (${editCost} credits).`)}</p>
          <StockSearch jobId={jobId} disabled={!!busy} onAdd={(p) => setSpec((sp) => ({ ...sp, broll: [...(sp.broll ?? []), { path: p.path, url: p.url, bucket: "results" as const, credit: p.credit, at: +nowAt().toFixed(2), dur: 2.5 }].sort((a, b) => a.at - b.at) }))} />
        </Card></G>

        <G on={tab === "ai"}><Card more open title={L("ترجمة بلغة ثانية")} icon="🌍">
          {spec.subs2 ? (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="font-semibold">{L("إظهار ترجمة")} {SUB_LANGS.find((l) => l.id === spec.subs2!.lang)?.label} {L("تحت الكلام")}</span>
              <input type="checkbox" checked={spec.subs2.on} onChange={(e) => setSpec({ ...spec, subs2: { ...spec.subs2!, on: e.target.checked } })} className="h-5 w-5" />
            </label>
          ) : <p className="text-[13px] text-subtle">{L("أضف ترجمة تحت الكلام العربي، توصل لجمهور أكبر.")}</p>}
          <div className="flex flex-wrap gap-2">{SUB_LANGS.map((l) => <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => setLang(l.id)} className="chip">{L(l.label)}</button>)}</div>
          <button type="button" disabled={!!busy} className="btn btn-primary self-start px-5 py-2.5"
            onClick={async () => { const d = await call<{ subs2: NonNullable<MontageSpec["subs2"]> }>("translate", { spec: { ...spec, src: "" }, lang }); if (d) setSpec((sp) => ({ ...sp, subs2: d.subs2 })); }}>
            {busy === "translate" ? L("جاري الترجمة…") : LT(`ترجم الكلام (${editCost} ريشة)`, `Translate speech (${editCost} credits)`)}
          </button>
        </Card></G>

        <G on={tab === "ai"}><Card more open title={L("تعديل متقدّم (بالوصف)")} icon="✨">
          <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={3} className="field" placeholder={L("مثال: زيد عناوين للأفكار الأساسية، وكبّر أكثر على الجمل القوية، وخلّ الألوان أحمر وأسود")} />
          <button type="button" disabled={!instruction.trim() || !!busy} className="btn btn-primary self-start px-5 py-2.5"
            onClick={async () => { const d = await call<{ spec: MontageSpec }>("revise", { spec: { ...spec, src: "", words: [], face: [] }, instruction }); if (d) { const urls = new Map((spec.broll ?? []).map((b) => [b.path, b.url])); setSpec({ ...d.spec, src: spec.src, words: spec.words, segments: spec.segments, face: spec.face, logo: d.spec.logo ? { ...d.spec.logo, url: spec.logo?.url ?? "" } : null, broll: (d.spec.broll ?? []).map((b) => ({ ...b, url: urls.get(b.path) ?? "" })), subs2: spec.subs2, vo: spec.vo, music: d.spec.music?.path && spec.music?.path === d.spec.music.path ? { ...d.spec.music, url: spec.music.url } : d.spec.music }); setInstruction(""); } }}>
            {busy === "revise" ? L("جاري التعديل…") : LT(`طبّق التعديل (${editCost} ريشة)`, `Apply edit (${editCost} credits)`)}
          </button>
          <p className="text-[12px] text-subtle">{L("يعدّل العناوين والتكبير والإيموجي والانتقالات والمؤثرات والألوان والخط والبطاقات ومكان الترجمة. القصّ نفسه يبقى مثل ما هو.")}</p>
        </Card></G>

        <G on={tab === "audio"}><Card more open title={L("موسيقى خلفية")} icon="🎵">
          {tracks.length > 0 && (
            <ul className="flex flex-col gap-2">
              {tracks.map((t) => {
                const chosen = spec.music?.url === t.url;
                return (
                  <li key={t.url} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${chosen ? "border-gold-500 bg-gold-500/10" : "border-line bg-white"}`}>
                    <span className="flex flex-1 flex-col"><span className="font-semibold">{t.name}</span>{t.mood && <span className="text-[12px] text-subtle" dir="ltr">{t.mood}</span>}</span>
                    <button type="button" onClick={() => setSpec({ ...spec, music: chosen ? null : { url: t.url, name: t.name } })} className={`rounded-lg px-3.5 py-1.5 text-[14px] font-semibold ${chosen ? "bg-gold-500 text-navy-900" : "bg-navy-800 text-white"}`}>{chosen ? L("مختارة ✓") : L("اختر")}</button>
                  </li>
                );
              })}
            </ul>
          )}
          <MusicEditor music={spec.music} onChange={(mu) => setSpec((sp) => ({ ...sp, music: mu }))} total={totalFrames(spec) / MFPS} playhead={() => (player.current?.getCurrentFrame() ?? 0) / MFPS} disabled={!!busy} />
        </Card></G>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-800">{L(error)}</p>}

      </div>
      <aside className={`flex min-w-0 flex-col gap-3 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:max-h-[52svh] max-lg:overflow-y-auto max-lg:rounded-t-3xl max-lg:border-t-2 max-lg:border-[#C9A45C] max-lg:shadow-[0_-18px_45px_rgba(0,0,0,.6)] lg:order-4 lg:min-h-0 lg:overflow-y-auto lg:border-r ${sheet === "sel" ? "" : "max-lg:hidden"}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-black text-[var(--st-gold)]">{L("خصائص العنصر المحدد")}</h3>
          <button type="button" onClick={() => setSheet(null)} className="rounded-full bg-[#C9A45C] px-4 py-1 text-[12px] font-black text-[#0A1E36] lg:hidden">{L("✓ تم")}</button>
        </div>
        <MontageInspector spec={spec} setSpec={setSpec} sel={tsel} setSel={setTsel} />
        <div className="mt-2 border-t border-[var(--st-line)] pt-3">
          <ElBar on={pick} onToggle={() => { if (pick) setPicked(null); else player.current?.pause(); setPick(!pick); }} els={spec.els ?? []} picked={picked} onPick={setPicked} onChange={setEls} />
        </div>
      </aside>
    </div>
    <div className="order-2 flex shrink-0 flex-col gap-2 lg:order-none">
      <MontageTimeline spec={spec} setSpec={setSpec} player={player} tracks={tracks} sel={tsel} setSel={setTsel} />
    </div>
    </div></EditorFrame>
    </>
  );
}
