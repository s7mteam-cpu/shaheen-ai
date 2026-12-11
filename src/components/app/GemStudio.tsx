"use client";
/* eslint-disable @next/next/no-img-element */
import { IgCardButton, IgPublish } from "@/components/app/Instagram";
import { M_GRID, M_NAV, M_PREVIEW, MSpacer, MobileBar, SheetHead, mSheet } from "@/components/app/mobileStudio";
import { ExportPanel } from "@/components/app/ExportPanel";
import { StudioIcon } from "@/components/app/StudioIcon";
import { L, LT } from "@/lib/i18n/ui";
import { RetentionNote } from "@/components/app/RetentionNote";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/app/Collapse";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize, type LogoBox } from "@/components/app/LogoDrag";
import { LogoCropper } from "@/components/app/LogoCropper";
import type { Trim } from "@/components/app/FreeTimeline";
import { EditorFrame } from "@/components/app/EditorFrame";
import { MusicEditor } from "@/components/app/MusicEditor";
import { uploadImage } from "@/components/app/DesignStart";
import "@fontsource/cairo/arabic-400.css";
import "@fontsource/cairo/arabic-700.css";
import "@fontsource/tajawal/arabic-400.css";
import "@fontsource/tajawal/arabic-700.css";
import "@fontsource/almarai/arabic-400.css";
import "@fontsource/almarai/arabic-700.css";
import "@fontsource/changa/arabic-400.css";
import "@fontsource/changa/arabic-700.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import { LookRow, HexBox } from "@/components/app/LookRow";
import { applyAdds, applyEdits, applyEls, applyFont, applyLogo, currentFont, extractColors, extractTexts, injectShots, type AddCard } from "@/lib/htmlKit";
import { FxTimeline, type TlPick, type TlRow } from "@/components/app/FxTimeline";
import { injectLibs } from "@/lib/fxCaps";
import { withClock } from "@/lib/gemClock";
import { ERR_SNIPPET } from "@/lib/freeErrSnippet";
import { ARAB_DIALECTS } from "@/lib/countries";
import { VOICE_TYPES, voicesFor, type VoiceItem } from "@/lib/voiceMatch";
import { VoicePick } from "@/components/app/VoicePick";
import type { Music } from "@/remotion/montage";
import { FontPicker } from "./FontPicker";
import { ClipOverlay, type LiveClip } from "@/components/app/ClipOverlay";
import { GROUPS, StageHint, TimelineCard, type Group } from "@/components/app/studioLayout";

type SavedMix = { voiceVol?: number; musicVol?: number; trim?: Trim; own?: (Music & { url: string }) | null };
export type GemData = {
  status: "gemini"; title: string; aspect: string; seconds: number; videoUrl: string; downloadUrl: string; htmlUrl: string; shotUrls?: Record<string, string>; stockShots?: { k: string; q: string }[]; voiceUrl: string; musicUrl: string;
  hasVoice: boolean; scenes: string[] | null; dialect: string; musicOff: boolean; editCost: number; mix: SavedMix | null; logo: { path: string; url: string; box: LogoBox } | null;
  sfxList?: { t: number; rel: string; vol: number }[]; /** (315) «انتقالات احترافية» of this video (null = made without them) */ trans?: { on: boolean; v: number } | null; mine?: { id: string; s: number; e: number; note: string; pos?: string; size?: string; mode?: string; motion?: string; url?: string; phase?: number; from?: number; bg?: boolean; box?: { x: number; y: number; w: number; h: number } | null; enter?: string }[];
};
const SIZES: Record<string, [number, number]> = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350] };
/** the preview frame is sealed (no origin), so it cannot use the page's fonts: copy the chosen family's @font-face rules into it with the files inlined */
const fontCache = new Map<string, Promise<string>>();
function fontCssFor(family: string): Promise<string> {
  const hit = fontCache.get(family); if (hit) return hit;
  const job = (async () => {
    const rules: { weight: string; range: string; url: string }[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let list: CSSRuleList; try { list = sheet.cssRules; } catch { continue; }
      for (const r of Array.from(list)) {
        if (!(r instanceof CSSFontFaceRule)) continue;
        if (r.style.getPropertyValue("font-family").replace(/["']/g, "").trim().toLowerCase() !== family.toLowerCase()) continue;
        const m = r.style.getPropertyValue("src").match(/url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/);
        if (m) rules.push({ weight: r.style.getPropertyValue("font-weight") || "400", range: r.style.getPropertyValue("unicode-range"), url: new URL(m[1], sheet.href ?? location.href).href });
      }
    }
    const parts = await Promise.all(rules.slice(0, 6).map(async (x) => {
      const buf = new Uint8Array(await (await fetch(x.url)).arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return `@font-face{font-family:"${family}";font-weight:${x.weight};${x.range ? `unicode-range:${x.range};` : ""}src:url(data:font/woff2;base64,${btoa(bin)}) format("woff2");}`;
    }));
    return parts.join("");
  })().catch(() => "");
  fontCache.set(family, job); return job;
}
type Rail = Group; // (327) the five groups of every video studio
const RAIL: [Rail, string, string][] = (Object.keys(GROUPS) as Group[]).map((g) => [g, GROUPS[g][0], GROUPS[g][1]]);
/** one clicked element's edits (274: its own colours and the seconds it shows) */
type El = { hide?: boolean; s: number; x: number; y: number; fg?: string; bg?: string; bd?: string; sh?: string; a?: number; b?: number };
const G = ({ on, children }: { on: boolean; children: React.ReactNode }) => <div className={on ? "flex flex-col gap-4" : "hidden"}>{children}</div>;
const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="text-[13px] font-semibold text-subtle">{children}</h3>;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** لوحة استوديو الفيديو الجاهز (محرك جيميناي): مشغّل واحد بإيقاف وتشغيل وشريط وقت، تعديل النصوص والألوان والخط والشعار فوريًا، مازج صوت (التعليق والموسيقى وصوتك)، وقص الفيديو. زر الحفظ يرسم فيديو جديد. */
export function GemStudio({ jobId, data, balance, onSent, voices = [], newHref = "/app/tools/free-motion" }: { newHref?: string; jobId: string; data: GemData; balance: number; onSent: (newJob: string) => void; voices?: VoiceItem[] }) {
  const seconds = Math.max(5, Math.round(data.seconds || 30));
  const saved = data.mix ?? {};
  const [raw, setRaw] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [hex, setHex] = useState<Record<string, string>>({});
  const [font, setFont] = useState("Cairo");
  const [logo, setLogo] = useState<{ path: string; url: string; box: LogoBox } | null>(data.logo);
  // the sandboxed preview cannot open a blob: or signed web link, so it gets the logo picture itself (data:)
  const [logoData, setLogoData] = useState<{ url: string; src: string } | null>(null);
  useEffect(() => {
    if (!logo?.url || logo.url.startsWith("data:") || logoData?.url === logo.url) return;
    let dead = false;
    fetch(logo.url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(b); }))
      .then((d) => { if (!dead) setLogoData({ url: logo.url, src: d }); }).catch(() => {});
    return () => { dead = true; };
  }, [logo?.url, logoData?.url]);
  const logoSrc = logo ? (logo.url.startsWith("data:") ? logo.url : logoData?.url === logo.url ? logoData.src : "") : "";
  const [musicOff, setMusicOff] = useState(data.musicOff);
  const [voiceVol, setVoiceVol] = useState(saved.voiceVol ?? 1);
  const [musicVol, setMusicVol] = useState(saved.musicVol ?? 0.14);
  const [own, setOwn] = useState<Music | null>(saved.own ?? null);
  const [trim, setTrim] = useState<Trim>(saved.trim ?? { start: 0, end: seconds });
  const [instruction, setInstruction] = useState("");
  const [vOpen, setVOpen] = useState(false);
  const [lines, setLines] = useState<string[]>(data.scenes ?? []);
  const [dialect, setDialect] = useState("");
  const [vtype, setVtype] = useState("keep");
  const [voiceId, setVoiceId] = useState("");
  const [vtone, setVtone] = useState("auto"); // (322) «نبرة الصوت»
  const [rewrite, setRewrite] = useState(false);
  const [lang, setLang] = useState("");
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doc, setDoc] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const [rail, setRail] = useState<Rail>("scenes");
  // click-to-edit: pick an element in the video, then drag / resize / hide it
  const [pick, setPick] = useState(false);
  const [els, setEls] = useState<Record<string, El>>({});
  const [adds, setAdds] = useState<AddCard[]>([]); // «أضف نص» (274)
  const [tlPicked, setTlPicked] = useState<TlPick>(null);
  const [ms, setMS] = useState<null | "panel" | "props">(null); // the phone's bottom sheet (279)
  const [mTl, setMTl] = useState(false); // (327) on a phone the timeline starts folded into a slim bar, so the video gets the room
  const [selEl, setSelEl] = useState<{ sel: string; text: string; keys?: string[] } | null>(null);
  useEffect(() => { if ((tlPicked || selEl) && typeof window !== "undefined" && window.innerWidth < 1024) setMS("props"); }, [tlPicked, selEl]); // eslint-disable-line react-hooks/exhaustive-deps
  // «أصوات الموشن» (each kept sound: remove, move, add from the library; heard live while the preview plays), «مقاطعك» (remove), «المشاهد» (as the page reports them)
  const [sfxL, setSfxL] = useState(data.sfxList ?? []);
  const [mineOff, setMineOff] = useState<string[]>([]);
  const [mineAt, setMineAt] = useState<Record<string, { s: number; e: number; pos?: string; size?: string; mode?: string; motion?: string; bg?: boolean; box?: null }>>({});
  const [scenes, setScenes] = useState<{ sel: string; s: number; e: number; text: string; texts?: string[] }[]>([]);
  const [cat, setCat] = useState<{ kit: { f: string; n: string; c: string }[] } | null>(null), [q, setQ] = useState("");
  const lastT = useRef(0), sfxRef = useRef(sfxL); sfxRef.current = sfxL;
  const fire = (from: number, to: number) => { if (to <= from || to - from > 0.6) return; for (const x of sfxRef.current) if (x.t > from && x.t <= to) { try { const a = new Audio(`/sfx/${x.rel}`); a.volume = Math.min(1, x.vol * 2.2); void a.play().catch(() => {}); } catch {} } };
  const elList = useMemo(() => Object.entries(els).filter(([, e]) => e.hide || e.s !== 1 || e.x !== 0 || e.y !== 0 || e.fg || e.bg || e.bd || e.sh || e.a !== undefined).map(([sel, e]) => ({ sel, ...e })), [els]);
  const pickRef = useRef({ pick, els, sel: selEl?.sel ?? "" }); pickRef.current = { pick, els, sel: selEl?.sel ?? "" };
  const sendPick = useCallback(() => { const p = pickRef.current; iframe.current?.contentWindow?.postMessage({ type: "pick", on: p.pick, sel: p.sel, bases: Object.fromEntries(Object.entries(p.els).map(([k, e]) => [k, { x: e.x, y: e.y }])) }, "*"); }, []);
  useEffect(() => { sendPick(); }, [pick, selEl?.sel, sendPick]);
  const editEl = (fn: (e: El) => El) => { if (selEl) setEls((p) => ({ ...p, [selEl.sel]: fn(p[selEl.sel] ?? { s: 1, x: 0, y: 0 }) })); };
  const [fontCss, setFontCss] = useState<Record<string, string>>({});
  useEffect(() => { let dead = false; fontCssFor(font).then((css) => { if (!dead && css) setFontCss((p) => (p[font] === css ? p : { ...p, [font]: css })); }); return () => { dead = true; }; }, [font]);
  const [startAt, setStartAt] = useState(Math.min(2, seconds));
  const [auto, setAuto] = useState(false);
  const [t, setT] = useState(Math.min(2, seconds));
  const [trans, setTrans] = useState(data.trans ?? null); // (315) «انتقالات احترافية»: on / off and the round (🎲), Shaheen picks the rest
  const transChanged = !!trans && (trans.on !== data.trans?.on || trans.v !== data.trans?.v);
  const [playing, setPlaying] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(0);
  // the recorder lays the page out on a phone-sized screen (432 css px wide for portrait) and draws it denser: the preview must use the very same layout, or designs switch to their large-screen layout
  const [VW, VH] = SIZES[data.aspect] ?? SIZES["9:16"];
  const PW = VH > VW ? 432 : VH === VW ? 540 : 960;
  const PH = Math.round(VH / (VW / PW));
  const tRef = useRef(t); tRef.current = t;
  const playingRef = useRef(playing); playingRef.current = playing;
  const urlRef = useRef(data.htmlUrl);
  const aV = useRef<HTMLAudioElement | null>(null), aM = useRef<HTMLAudioElement | null>(null), aO = useRef<HTMLAudioElement | null>(null);
  const [w, h] = useMemo(() => (data.aspect || "9:16").split(":").map((x) => Number(x) || 1), [data.aspect]);

  // the page is laid out at the real video size (exactly like the recorder) and only SHOWN smaller
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setCw(el.clientWidth)); ro.observe(el); setCw(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // the saved page without any logo on it (the logo is drawn from the logo card, so it can be moved or removed)
  useEffect(() => {
    let dead = false;
    fetch(urlRef.current).then((r) => (r.ok ? r.text() : Promise.reject())).then((x) => { if (!dead) setRaw(applyLogo(x, null)); }).catch(() => { if (!dead) setLoadErr(true); });
    return () => { dead = true; };
  }, []);
  // «فيديو مبتكر من موقعك»: the website pictures are put into the preview only (the saved page keeps empty marks)
  const [shotData, setShotData] = useState<Record<string, string> | null>(null);
  // (309) «🔄 غيّر الصورة»: another free photo for the same words; the preview changes at once, the video after «احفظ»
  const [swapBusy, setSwapBusy] = useState("");
  const [swapErr, setSwapErr] = useState("");
  const [swapped, setSwapped] = useState(false);
  async function swapShot(k: string) {
    setSwapBusy(k); setSwapErr("");
    try {
      const r = await fetch("/api/free-motion/shot", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: jobId, k }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.error || L("تعذّر تغيير الصورة."));
      const bl = await fetch(d.url).then((x) => (x.ok ? x.blob() : Promise.reject(new Error(L("تعذّر تحميل الصورة.")))));
      const dataUrl = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(bl); });
      setShotData((o) => ({ ...(o ?? {}), [k]: dataUrl })); setSwapped(true);
    } catch (e) { setSwapErr((e as Error).message); } finally { setSwapBusy(""); }
  }
  const shotRef = useRef(data.shotUrls);
  useEffect(() => {
    const u = shotRef.current; if (!u || !Object.keys(u).length) return;
    let dead = false;
    const one = (url?: string) => (url ? fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((bl) => new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(bl); })).catch(() => "") : Promise.resolve(""));
    const ks = Object.keys(u);
    Promise.all(ks.map((k) => one(u[k]))).then((vals) => { const o: Record<string, string> = {}; ks.forEach((k, i) => { if (vals[i]) o[k] = vals[i]; }); if (!dead && Object.keys(o).length) setShotData(o); });
    return () => { dead = true; };
  }, []);
  const fields = useMemo(() => (raw ? extractTexts(raw) : []), [raw]);
  // the text fields inside an element or a scene, matched by what it shows now (his edits included); fixed when chosen, so they stay while he types
  const keysRef = useRef<(shown: string[]) => string[]>(() => []);
  keysRef.current = (shown) => { const norm = (x: string) => x.replace(/\s+/g, " ").trim(); const set = new Set(shown.map(norm)); return fields.filter((f) => set.has(norm(vals[f.key] ?? f.value))).map((f) => f.key); };
  const keysOf = (shown: string[]) => keysRef.current(shown);
  const [sceneKeys, setSceneKeys] = useState<{ i: number; keys: string[] } | null>(null);
  const colors = useMemo(() => (raw ? extractColors(raw) : []), [raw]);
  const baseFont = useMemo(() => (raw ? currentFont(raw) : "Cairo"), [raw]);
  useEffect(() => { if (raw) { setVals(Object.fromEntries(fields.map((f) => [f.key, f.value]))); setHex(Object.fromEntries(colors.map((c) => [c, c]))); setFont(baseFont); } }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps

  // live page: edits rebuild it after a short pause and reopen it at the same second, in the same play / pause state
  useEffect(() => {
    if (raw === null) return;
    const id = setTimeout(() => {
      try {
        let p = applyEdits(raw, { texts: vals, hex });
        p = applyFont(p, font);
        p = applyEls(p, elList);
        p = applyAdds(p, adds, seconds);
        p = applyLogo(p, logo && logoSrc ? { src: logoSrc, ...logo.box } : null);
        p = injectShots(p, shotData);
        p = injectLibs(p, window.location.origin); // 3D / motion libraries: the saved page only marks where they go
        setStartAt(tRef.current); setAuto(playingRef.current);
        const extra = ERR_SNIPPET + (fontCss[font] ? `<style>${fontCss[font]}</style>` : "");
        setDoc(/<head[^>]*>/i.test(p) ? p.replace(/<head[^>]*>/i, (m) => m + extra) : extra + p); setRev((x) => x + 1);
      } catch { setError(L("تعذّر تطبيق التعديل")); }
    }, 450);
    return () => clearTimeout(id);
  }, [raw, vals, hex, font, logo, logoSrc, fontCss, elList, adds, shotData]); // eslint-disable-line react-hooks/exhaustive-deps
  const srcDoc = useMemo(() => (doc ? withClock(doc, startAt, auto, seconds) : null), [doc, startAt, auto, seconds]);

  // preview sound: voice + music + the customer's own sound follow the page clock
  useEffect(() => {
    const mk = (u: string) => { if (!u) return null; const a = new Audio(u); a.preload = "auto"; return a; };
    aV.current = mk(data.voiceUrl); aM.current = mk(data.musicUrl);
    return () => { for (const a of [aV.current, aM.current]) a?.pause(); };
  }, [data.voiceUrl, data.musicUrl]);
  useEffect(() => { aO.current?.pause(); aO.current = own?.url ? new Audio(own.url) : null; return () => aO.current?.pause(); }, [own?.url]);
  useEffect(() => { if (aV.current) aV.current.volume = Math.min(1, voiceVol); }, [voiceVol, data.voiceUrl]);
  useEffect(() => { if (aM.current) { aM.current.volume = Math.min(1, musicVol); aM.current.muted = musicOff; } }, [musicVol, musicOff, data.musicUrl]);
  useEffect(() => { if (aO.current) aO.current.volume = own?.volume == null ? 0.6 : Math.min(1, own.volume); }, [own?.volume, own?.url]);
  const ownRef = useRef(own); ownRef.current = own;
  const sync = useCallback((time: number, play: boolean) => {
    const fit = (a: HTMLAudioElement | null, at: number) => { if (a && Math.abs(a.currentTime - at) > 0.35) a.currentTime = Math.max(0, at); };
    for (const a of [aV.current, aM.current]) { if (!a) continue; if (play && time < seconds) { fit(a, time); if (a.paused) a.play().catch(() => {}); } else a.pause(); }
    const o = ownRef.current, ao = aO.current;
    if (ao && o) {
      const rel = time - (o.at ?? 0), st = o.start ?? 0, clip = (o.end ?? o.dur ?? 9999) - st;
      if (play && rel >= 0 && rel < clip) { fit(ao, st + rel); if (ao.paused) ao.play().catch(() => {}); } else ao.pause();
    }
  }, [seconds]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== iframe.current?.contentWindow) return;
      const m = (e.data ?? {}) as { type?: string; t?: number; playing?: boolean; sel?: string; text?: string; texts?: unknown; list?: unknown; x?: number; y?: number };
      if (m.type === "cues" && Array.isArray(m.list)) { setScenes((m.list as { sel: string; s: number; e: number; text: string; texts?: string[] }[]).filter((c) => typeof c?.sel === "string" && Number.isFinite(c.s)).sort((a, b) => a.s - b.s).slice(0, 40)); return; }
      if (m.type === "ready") { sendPick(); return; }
      if (m.type === "picked" && typeof m.sel === "string") { setSelEl({ sel: m.sel, text: String(m.text ?? ""), keys: keysOf(Array.isArray(m.texts) ? m.texts.map(String) : []) }); return; }
      if (m.type === "moved" && typeof m.sel === "string") { const k = m.sel, x = Math.round(Number(m.x) || 0), y = Math.round(Number(m.y) || 0); setEls((p) => ({ ...p, [k]: { ...(p[k] ?? { s: 1 }), x, y } })); return; }
      if (typeof m.t === "number") { if (m.type === "gt" && playingRef.current) fire(lastT.current, m.t); lastT.current = m.t; setT(m.t); }
      if (m.type === "state") { setPlaying(!!m.playing); sync(m.t ?? 0, !!m.playing); }
      else if (m.type === "gt" && playingRef.current) sync(m.t ?? 0, true);
      else if (m.type === "end") { setPlaying(false); sync(m.t ?? 0, false); }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [sync, sendPick]);
  const post = (type: "play" | "pause") => iframe.current?.contentWindow?.postMessage({ type }, "*");
  const seek = (sec: number) => { const v = Math.max(0, Math.min(seconds - 0.1, sec)); setT(v); setStartAt(v); setAuto(playingRef.current); setRev((x) => x + 1); };
  const toggle = () => { if (playing) post("pause"); else if (t >= seconds - 0.2) seek(0); else post("play"); };
  useEffect(() => () => { for (const a of [aV.current, aM.current, aO.current]) a?.pause(); }, []);

  const ownPlain = (o: Music | null | undefined) => (o ? { path: o.path, name: o.name, dur: o.dur ?? null, start: o.start ?? 0, end: o.end ?? null, at: o.at ?? 0, volume: o.volume ?? null, fadeIn: o.fadeIn ?? 0, fadeOut: o.fadeOut ?? 0 } : null);
  const curMix = { voiceVol, musicVol, trim, own: ownPlain(own) };
  const savedKey = JSON.stringify({ voiceVol: saved.voiceVol ?? 1, musicVol: saved.musicVol ?? 0.14, trim: saved.trim ?? { start: 0, end: seconds }, own: ownPlain(saved.own) });
  const mixChanged = JSON.stringify(curMix) !== savedKey;
  const textsChanged = fields.some((f) => (vals[f.key] ?? f.value) !== f.value);
  const sfxChanged = JSON.stringify(sfxL) !== JSON.stringify(data.sfxList ?? []);
  const regen = vOpen && !!data.scenes;
  const changed = swapped || textsChanged || colors.some((c) => (hex[c] ?? c) !== c) || font !== baseFont || (logo?.path ?? "") !== (data.logo?.path ?? "") || JSON.stringify(logo?.box ?? null) !== JSON.stringify(data.logo?.box ?? null) || musicOff !== data.musicOff || instruction.trim().length > 2 || regen || mixChanged || elList.length > 0 || sfxChanged || mineOff.length > 0 || Object.keys(mineAt).length > 0 || adds.length > 0 || transChanged;
  const changedLogo = (logo?.path ?? "") !== (data.logo?.path ?? "") || JSON.stringify(logo?.box ?? null) !== JSON.stringify(data.logo?.box ?? null);
  const cost = data.editCost * (1 + (instruction.trim().length > 2 ? 1 : 0) + (regen ? 1 : 0));

  // «↶ تراجع / ↷ إعادة» (274): every studio change (texts, colours, font, elements, added texts, sounds, clips) is one step back or forward
  const ready = raw !== null && fields.every((f) => f.key in vals);
  const snap = useMemo(() => JSON.stringify({ vals, hex, font, els, adds, sfxL, mineAt, mineOff }), [vals, hex, font, els, adds, sfxL, mineAt, mineOff]);
  const hist = useRef<{ past: string[]; fut: string[]; cur: string | null; skip: boolean }>({ past: [], fut: [], cur: null, skip: false });
  const [, bumpHist] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const hh = hist.current;
    if (hh.cur === null || hh.skip) { hh.cur = snap; hh.skip = false; return; }
    const id = setTimeout(() => { if (snap !== hh.cur) { hh.past.push(hh.cur!); if (hh.past.length > 80) hh.past.shift(); hh.fut = []; hh.cur = snap; bumpHist((x) => x + 1); } }, 450);
    return () => clearTimeout(id);
  }, [snap, ready]);
  const restore = (j: string) => { const o = JSON.parse(j); hist.current.skip = true; setVals(o.vals); setHex(o.hex); setFont(o.font); setEls(o.els); setAdds(o.adds); setSfxL(o.sfxL); setMineAt(o.mineAt); setMineOff(o.mineOff); };
  const undo = () => { const hh = hist.current; const prev = hh.past.pop(); if (!prev || hh.cur === null) return; hh.fut.push(hh.cur); hh.cur = prev; restore(prev); bumpHist((x) => x + 1); };
  const redo = () => { const hh = hist.current; const nx = hh.fut.pop(); if (!nx || hh.cur === null) return; hh.past.push(hh.cur); hh.cur = nx; restore(nx); bumpHist((x) => x + 1); };
  const undoRef = useRef({ undo, redo }); undoRef.current = { undo, redo };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const tg = e.target as HTMLElement | null; if (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)) return; if (!(e.ctrlKey || e.metaKey)) return; const key = e.key.toLowerCase(); if (key === "z" && !e.shiftKey) { e.preventDefault(); undoRef.current.undo(); } else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); undoRef.current.redo(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  // «الخط الزمني للعناصر» (274): scenes, the elements he edited (the seconds each shows), his added texts, the sounds and his clips, each its own block
  const elName = (sel: string) => { const sc = scenes.find((c) => sel === c.sel || sel.startsWith(`${c.sel} > `)); return sc ? `${L("عنصر")} · ${sc.text.slice(0, 18)}` : L("عنصر"); };
  const ownLen = own ? Math.max(0.5, Math.min((own.end ?? own.dur ?? seconds) - (own.start ?? 0), seconds - (own.at ?? 0))) : 0;
  const tlRows: TlRow[] = [
    { key: "video", name: L("الفيديو"), color: "#2a4a8f", items: [{ id: "v", s: trim.start, e: trim.end, label: `${L("الفيديو")} · ${fmt(trim.end - trim.start)}`, size: true }] },
    { key: "scene", name: L("المشاهد"), color: "#3f4f7a", items: scenes.map((c, i) => ({ id: String(i), s: c.s, e: Math.min(seconds, c.e), label: `${i + 1} · ${c.text.slice(0, 24)}` })) },
    { key: "el", name: L("عناصرك"), color: "#8a5a1f", hint: L("حدّد عنصر بالفيديو وعدّله، وبيطلع هون"), items: elList.map((e) => ({ id: e.sel, s: e.a ?? 0, e: e.b ?? seconds, label: elName(e.sel), off: !!e.hide, move: !e.hide, size: !e.hide })) },
    { key: "add", name: L("نصوصك"), color: "#1f7a5a", hint: L("أضف نص من تبويب «أضف نص»"), items: adds.map((a, i) => ({ id: String(i), s: a.s, e: a.e, label: a.text || L("نص"), move: true, size: true })) },
    { key: "sfx", name: L("الأصوات"), color: "#6a3f8a", items: sfxL.map((x, i) => ({ id: String(i), s: x.t, e: Math.min(seconds, x.t + 1.2), label: x.rel.split("/").pop()?.replace(/\.mp3$/, "") ?? "", move: true })) },
    // one row for each of his clips, so clips shown together never sit on top of each other
    ...(data.mine ?? []).map((m0, i) => { const m = { ...m0, ...(mineAt[m0.id] ?? {}) }; return { key: `mine:${m0.id}`, name: `${L("مقطعك")} ${i + 1}`, color: "#2b6fa8", items: [{ id: m0.id, s: m.s, e: m.e, label: m0.note || L("مقطعك"), off: mineOff.includes(m0.id), move: true, size: true }] }; }),
    ...(data.hasVoice ? [{ key: "voice", name: L("التعليق"), color: "#0f7a72", items: [{ id: "voice", s: 0, e: seconds, label: L("🎙 التعليق") }] }] : []),
    ...(own ? [{ key: "own", name: L("صوتك"), color: "#8a3a5a", items: [{ id: "own", s: own.at ?? 0, e: (own.at ?? 0) + ownLen, label: own.name || L("صوتك"), move: true }] }] : []),
  ];
  const tlMove = (row: string, id: string, s0: number, e0: number) => {
    if (row === "el") setEls((p) => ({ ...p, [id]: { ...(p[id] ?? { s: 1, x: 0, y: 0 }), a: s0, b: e0 } }));
    else if (row === "add") setAdds((p) => p.map((a, i) => (String(i) === id ? { ...a, s: s0, e: e0 } : a)));
    else if (row === "sfx") setSfxL((p) => p.map((x, i) => (String(i) === id ? { ...x, t: s0 } : x)));
    else if (row === "video") setTrim({ start: Math.max(0, +s0.toFixed(2)), end: Math.min(seconds, Math.max(s0 + 1, +e0.toFixed(2))) });
    else if (row === "own" && own) setOwn({ ...own, at: +Math.max(0, s0).toFixed(1) });
    else if (row.startsWith("mine")) { const m0 = (data.mine ?? []).find((m) => m.id === id); if (m0) setMineAt((q) => ({ ...q, [id]: { ...(q[id] ?? {}), s: s0, e: e0 } })); }
  };
  const tlDelete = (row: string, id: string) => {
    if (row === "el") setEls((p) => ({ ...p, [id]: { ...(p[id] ?? { s: 1, x: 0, y: 0 }), hide: !p[id]?.hide } }));
    else if (row === "add") setAdds((p) => p.filter((_, i) => String(i) !== id));
    else if (row === "sfx") setSfxL((p) => p.filter((_, i) => String(i) !== id));
    else if (row === "own") setOwn(null);
    else if (row.startsWith("mine")) setMineOff((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    setTlPicked(null);
  };
  const tlPick = (pk: TlPick) => { setTlPicked(pk); if (pk?.row === "scene") { const c = scenes[Number(pk.id)]; if (c) { seek(c.s + 0.05); setSceneKeys({ i: Number(pk.id), keys: keysOf(c.texts ?? []) }); } return; } if (pk?.row === "el") { setSelEl({ sel: pk.id, text: elName(pk.id) }); if (!pick) { if (playing) post("pause"); setPick(true); } } };
  const newAdd = () => setAdds((p) => [...p, { text: L("نص جديد"), s: +Math.min(seconds - 1, t).toFixed(2), e: +Math.min(seconds, t + 3).toFixed(2), x: 50, y: 30, size: "m" as const, bg: "#ffffff", fg: "#111111" }].slice(0, 12));
  const setAdd = (i: number, patch: Partial<AddCard>) => setAdds((p) => p.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const curEl: El = selEl ? els[selEl.sel] ?? { s: 1, x: 0, y: 0 } : { s: 1, x: 0, y: 0 };

  async function uploadLogo(f: File) {
    setBusy(true); setError("");
    try { const u = await uploadImage(f); setLogo({ path: u.path, url: u.preview, box: logo?.box ?? DEFAULT_LOGO_BOX }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true); setError("");
    try {
      const texts = Object.fromEntries(fields.filter((f) => (vals[f.key] ?? f.value) !== f.value).map((f) => [f.key, vals[f.key]]));
      const hx = Object.fromEntries(colors.filter((c) => (hex[c] ?? c) !== c).map((c) => [c, hex[c]]));
      const r = await fetch("/api/free-motion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "gemedit", fromJob: jobId, ...(sfxChanged ? { sfxList: sfxL } : {}), ...(mineOff.length ? { mineOff } : {}), ...(Object.keys(mineAt).length ? { mineAt } : {}), ...(transChanged && trans ? { transOn: trans.on, transV: trans.v } : {}), texts, hex: hx, els: elList, ...(adds.length ? { adds } : {}), font, logo: logo ? { path: logo.path, box: logo.box } : null, musicOff, mix: curMix, instruction: instruction.trim(), ...(regen ? { voiceEdit: { mode: "regen", sentences: lines, dialect: dialect || undefined, vtype, voice: voiceId || undefined, ...(vtone !== "auto" ? { tone: vtone } : {}), rewrite, translateTo: lang || undefined } } : {}) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? L("صار خطأ، حاول مرة ثانية."));
      onSent(d.jobId);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  return (
    <>
      {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); uploadLogo(f); }} />}
      <EditorFrame fill dark bare title={L("استوديو الفيديو الجاهز — شاهين")} actions={<div className="flex items-center gap-2">
        <button type="button" onClick={undo} disabled={!hist.current.past.length} title={L("تراجع (Ctrl+Z)")} className="rounded-lg border border-white/25 px-2.5 py-1.5 text-[13px] text-white disabled:opacity-40">↶ {L("تراجع")}</button>
        <button type="button" onClick={redo} disabled={!hist.current.fut.length} title={L("إعادة (Ctrl+Y)")} className="rounded-lg border border-white/25 px-2.5 py-1.5 text-[13px] text-white disabled:opacity-40">↷ {L("إعادة")}</button>
        {/* (323) the finished video, right here: download it or publish it without leaving the studio */}
        {data.downloadUrl && <a href={data.downloadUrl} download className="rounded-lg border border-white/25 px-2.5 py-1.5 text-[13px] text-white">⬇ {L("تنزيل")}</a>}
        <IgCardButton jobId={jobId} className="flex items-center gap-1.5 rounded-lg border border-white/25 px-2.5 py-1.5 text-[13px] text-white" />
        <button type="button" disabled={busy || !changed || balance < cost} onClick={save} className="btn btn-gold px-5 py-2 text-[14px] shadow-lg disabled:opacity-60">
          {busy ? L("جاري الإرسال…") : LT(`🎞 احفظ كفيديو جديد (${cost} ريشة)`, `🎞 Save as a new video (${cost} credits)`)}
        </button></div>}>
      <div className="flex min-h-0 flex-1 flex-col">
      <div className={`grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[74px_250px_minmax(0,1fr)_260px] ${M_GRID}`}>
        <nav aria-label={L("الأدوات")} className={`${M_NAV} order-2 flex items-center gap-1.5 overflow-x-auto border-[var(--st-line)] bg-[var(--st-rail)] px-1 py-2.5 [scrollbar-width:none] max-lg:border-t lg:order-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-l`}>
          {RAIL.filter(([id]) => id !== "fx" || !!trans || (data.stockShots?.length ?? 0) > 0 || (data.mine ?? []).length > 0).map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={rail === id} onClick={() => { setRail(id); setMS(ms === "panel" && rail === id ? null : "panel"); }} className={`flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold ${rail === id ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-transparent text-[var(--st-muted)] hover:bg-white/5"}`}><StudioIcon e={ic} />{L(lb)}</button>)}
        </nav>
        <div className={`order-1 flex min-h-0 min-w-0 flex-col items-center gap-2.5 overflow-hidden [background:var(--st-stage)] p-3.5 lg:order-3 [&>*]:shrink-0 ${M_PREVIEW}`}>
          <StageHint text={L("اسحب الشعار، أو اضغط أي عنصر لتعديله")} tag={`${fmt(t)} / ${fmt(seconds)}`} />
          <div className="flex min-h-0 w-full items-center justify-center" style={{ flex: "1 1 0", containerType: "size" }}>
            <div ref={box} dir="ltr" className="relative shrink-0 overflow-hidden rounded-3xl border-2 border-[#C9A45C] bg-black shadow-[0_18px_45px_rgba(0,0,0,.65)]" style={{ width: `min(${h > w ? 330 : 520}px, 100cqw, calc(100cqh * ${w / h}))`, aspectRatio: `${w} / ${h}` }}>
              {srcDoc && !loadErr ? <>
                <iframe key={`r${rev}`} ref={iframe} title={L("معاينة مباشرة")} sandbox="allow-scripts" srcDoc={srcDoc} className="absolute left-0 top-0 border-0" style={{ width: PW, height: PH, transform: `scale(${cw ? cw / PW : 0.3})`, transformOrigin: "0 0" }} />
                {(data.mine ?? []).some((m) => m.url) && <ClipOverlay t={t} playing={playing} clips={(data.mine ?? []).filter((m) => m.url).map((m) => ({ ...m, ...(mineAt[m.id] ?? {}), url: m.url!, off: mineOff.includes(m.id) }) as LiveClip)} />}
                {logo && !pick && <div className="absolute inset-0"><LogoDrag box={logo.box} onChange={(b) => setLogo((p) => (p ? { ...p, box: b } : p))} /></div>}
              </> : <div className="grid h-full place-items-center p-6 text-center text-[14px] text-white/80">{loadErr ? L("تعذّر تحميل المعاينة. حدّث الصفحة.") : L("جاري تجهيز المعاينة…")}</div>}
            </div>
          </div>
          <div dir="ltr" className="flex w-full max-w-md items-center gap-2.5 rounded-full border border-[var(--st-gold)]/40 bg-[var(--st-panel)] px-3 py-1.5 shadow-lg">
            <button type="button" onClick={() => seek(Math.max(0, t - 5))} className="shrink-0 px-1 text-[13px] font-black text-[var(--st-text)]" title={L("رجوع 5 ثواني")} aria-label={L("رجوع 5 ثواني")}>⏮</button>
            <button type="button" onClick={toggle} className="h-9 w-9 shrink-0 rounded-full bg-[var(--st-gold)] p-0 text-base font-bold text-[var(--st-bg)]" aria-label={playing ? L("إيقاف") : L("تشغيل")}>{playing ? "⏸" : "▶"}</button>
            <button type="button" onClick={() => seek(Math.min(seconds, t + 5))} className="shrink-0 px-1 text-[13px] font-black text-[var(--st-text)]" title={L("قدّام 5 ثواني")} aria-label={L("قدّام 5 ثواني")}>⏭</button>
            <input type="range" min={0} max={seconds} step={0.1} value={Math.min(t, seconds)} onChange={(e) => setT(Number(e.target.value))} onPointerUp={(e) => seek(Number((e.target as HTMLInputElement).value))} onKeyUp={(e) => seek(Number((e.target as HTMLInputElement).value))} className="flex-1 accent-[#C9A45C]" aria-label={L("الوقت")} />
            <span className="whitespace-nowrap text-end text-[12px] tabular-nums text-[var(--st-muted)]">{fmt(t)} / {fmt(seconds)}</span>
          </div>
        </div>

        <MobileBar propsOn={ms === "props"} onProps={() => setMS(ms === "props" ? null : "props")} />
        <div className={`order-3 flex min-w-0 flex-col gap-2.5 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:border-l ${mSheet(ms === "panel")}`}>
          <SheetHead title={L(RAIL.find((x) => x[0] === rail)?.[2] ?? "")} onClose={() => setMS(null)} />
          <h3 className="mb-1 text-[14px] font-black text-[var(--st-gold)]">{L(RAIL.find((r) => r[0] === rail)?.[2] ?? "")}</h3>
          <G on={rail === "scenes"}>
          <Card more open title={L("تعديل النصوص")} icon="✍️">
            <div className="flex flex-col gap-2.5">
              {fields.map((f) => (
                <label key={f.key} className="flex flex-col gap-1">
                  <span className="text-[12px] text-subtle">{f.label}</span>
                  <input dir="auto" value={vals[f.key] ?? f.value} maxLength={300} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} className="field" />
                </label>
              ))}
              {raw && fields.length === 0 && <p className="text-[13px] text-subtle">{L("ما لقينا نصوص قابلة للتعديل.")}</p>}
            </div>
            {textsChanged && data.hasVoice && !regen && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{L("تنبيه: التعليق الصوتي يبقى كما هو، وتغيير النص يغيّر المكتوب على الشاشة فقط. لتغيير الكلام المنطوق فعّل «تغيير الكلام» من بطاقة الصوت.")}</p>}
          </Card>

          </G>
          <G on={rail === "fx"}>
          {trans && <Card more open title={L("انتقالات احترافية")} icon="✨">
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={trans.on} onClick={() => setTrans({ ...trans, on: true })} className="chip">✅ {L("شغّالة")}</button>
              <button type="button" aria-pressed={!trans.on} onClick={() => setTrans({ ...trans, on: false })} className="chip">✂️ {L("بدون انتقالات")}</button>
              {trans.on && <button type="button" onClick={() => setTrans({ ...trans, v: (trans.v + 1) % 50 })} className="chip">🎲 {L("غيّر الانتقالات")}</button>}
            </div>
            <p className="text-[12px] text-subtle">{L("شاهين يختار الانتقالات اللي تناسب جو الفيديو، وتبان بالفيديو بعد ما تحفظ.")}{transChanged ? ` ${L("(تغيّرت، احفظ عشان تطبق)")}` : ""}</p>
          </Card>}
          </G>
          <G on={rail === "brand"}>
          <Card more open title={L("تعديل الألوان")} icon="🎨">
            {colors.length === 0 ? <p className="text-[13px] text-subtle">{L("ما لقينا ألوان قابلة للتعديل بهذا التصميم.")}</p> : (<>
              <LookRow pageColors={colors} onApply={(m) => setHex({ ...hex, ...m })} />
              <div className="grid grid-cols-2 gap-2.5">
                {colors.map((c) => (
                  <label key={c} className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-[13px]">
                    <span className="relative flex h-10 items-center justify-center rounded-xl border border-line text-[11px] font-bold" dir="ltr" style={{ background: hex[c] ?? c, color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,.6)" }}>
                      {(hex[c] ?? c).toUpperCase()}
                      <input type="color" value={hex[c] ?? c} onChange={(e) => setHex({ ...hex, [c]: e.target.value })} aria-label={c} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                    </span>
                    <HexBox value={hex[c] ?? c} onChange={(v) => setHex({ ...hex, [c]: v })} />
                  </label>
                ))}
              </div>
            </>)}
          </Card>

          </G>
          <G on={rail === "fx"}>
          {(data.stockShots?.length ?? 0) > 0 && (
          <Card more open title={L("الصور")} icon="🖼️">
            <p className="text-[13px] text-subtle">{L("ما عجبتك صورة؟ اضغط «غيّر» وتجيك صورة ثانية عن نفس الموضوع (مجاناً). الصورة الجديدة تثبت بالفيديو بعد «احفظ التعديل كفيديو جديد».")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {data.stockShots!.map(({ k, q }) => (
                <div key={k} className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {shotData?.[k] ? <img src={shotData[k]} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" /> : <div className="aspect-[4/3] w-full rounded-lg bg-tint" />}
                  <span className="line-clamp-1 text-[11.5px] text-subtle" dir="auto" title={q}>{q}</span>
                  <button type="button" disabled={!!swapBusy} onClick={() => swapShot(k)} className="btn btn-outline px-2 py-1.5 text-[13px] disabled:opacity-50">{swapBusy === k ? L("لحظة...") : `🔄 ${L("غيّر الصورة")}`}</button>
                </div>
              ))}
            </div>
            {swapErr && <p role="alert" className="text-[13px] font-semibold text-red-700">{swapErr}</p>}
          </Card>
          )}
          </G>
          <G on={rail === "brand"}>

          <Card more open title={L("تغيير الخط")} icon="🔤">
            <FontPicker value={font} onChange={setFont} />
          </Card>

          <Card more open title={L("الشعار")} icon="🏷️">
            <div className="flex flex-wrap items-center gap-3">
              {logo && <img src={logo.url} alt={L("الشعار")} className="h-12 max-w-[120px] rounded-lg bg-tint object-contain p-1" />}
              <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{logo ? L("تغيير الشعار") : L("⬆️ ارفع شعارك")}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} /></label>
              {logo && <button type="button" className="text-[14px] text-red-700 underline" onClick={() => setLogo(null)}>{L("إزالة الشعار")}</button>}
            </div>
            {logo && <LogoSize box={logo.box} onChange={(b) => setLogo({ ...logo, box: b })} />}
            {changedLogo && <p className="text-[13px] text-amber-800">{L("الشعار يثبت بعد ما تضغط «احفظ التعديل كفيديو جديد» تحت. إذا حدّثت الصفحة قبلها يختفي.")}</p>}
          </Card>

          </G>
          <G on={rail === "audio"}>
          <Card more open title={`${L("المؤثرات الصوتية")} (${sfxL.length})`} icon="🔊">
            <p className="text-[12px] text-subtle">{L("كل صوت لحاله: اسمعه ▶، امسحه 🗑، أو انقل الفيديو للحظة اللي بدك وأضف صوت من المكتبة. تسمعهم مباشرة وأنت تشغّل المعاينة.")}</p>
            <div className="flex max-h-[220px] flex-col gap-1 overflow-y-auto">
              {sfxL.map((x, i) => ({ x, i })).sort((a, b) => a.x.t - b.x.t).map(({ x, i }) => <div key={`${i}-${x.t}`} className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1 text-[12px] text-[#111]">
                <button type="button" onClick={() => seek(Math.max(0, x.t - 0.4))} className="font-mono" dir="ltr">{x.t.toFixed(1)}s</button>
                <span className="min-w-0 flex-1 truncate" dir="ltr">{x.rel.replace(/^.*\//, "").replace(/\.mp3$/, "")}</span>
                <button type="button" title={L("أبكر")} onClick={() => setSfxL((p) => p.map((y, j) => (j === i ? { ...y, t: Math.max(0, +(y.t - 0.2).toFixed(2)) } : y)))} className="px-1">⏪</button>
                <button type="button" title={L("أتأخر")} onClick={() => setSfxL((p) => p.map((y, j) => (j === i ? { ...y, t: Math.min(seconds - 0.4, +(y.t + 0.2).toFixed(2)) } : y)))} className="px-1">⏩</button>
                <button type="button" onClick={() => { try { void new Audio(`/sfx/${x.rel}`).play(); } catch {} }} className="px-1">▶</button>
                <button type="button" onClick={() => setSfxL((p) => p.filter((_, j) => j !== i))} className="px-1 text-red-700">🗑</button>
              </div>)}
              {!sfxL.length && <p className="text-[12px] text-subtle">{L("ما في مؤثرات محفوظة. أضف من المكتبة.")}</p>}
            </div>
            {!cat ? <button type="button" className="btn btn-outline mt-1 self-start px-3 py-1.5 text-[13px]" onClick={() => fetch("/sfx/catalog.json").then((r) => r.json()).then((j) => setCat(j)).catch(() => {})}>➕ {L("أضف صوت عند")} {t.toFixed(1)}s</button> : <div className="mt-1 flex flex-col gap-1.5">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ابحث بالإنجليزي: whoosh، pop، click، impact…")} className="rounded-lg border border-line px-2 py-1 text-[13px] text-[#111]" dir="ltr" />
              <div className="flex max-h-[180px] flex-col gap-1 overflow-y-auto">{cat.kit.filter((x) => !q.trim() || `${x.n} ${x.c} ${x.f}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 80).map((x) => <div key={x.f} className="flex items-center gap-2 rounded border border-line bg-white px-2 py-1 text-[12px] text-[#111]" dir="ltr"><span className="min-w-0 flex-1 truncate">{x.n}</span><button type="button" onClick={() => { try { void new Audio(`/sfx/${x.f}`).play(); } catch {} }} className="px-1">▶</button><button type="button" onClick={() => setSfxL((p) => [...p, { t: Math.round(t * 100) / 100, rel: x.f, vol: 0.3 }].slice(0, 60))} className="rounded bg-navy-800 px-2 text-white">+ {t.toFixed(1)}s</button></div>)}</div>
            </div>}
          </Card>
          </G>
          <G on={rail === "fx"}>
          {(data.mine ?? []).length > 0 && <Card more open title={L("مقاطعك")} icon="🎞️">
            {(data.mine ?? []).map((m0) => { const m = { ...m0, ...(mineAt[m0.id] ?? {}) }; const set = (patch: Record<string, string | number | boolean>) => setMineAt((q) => ({ ...q, [m0.id]: { ...(q[m0.id] ?? {}), s: q[m0.id]?.s ?? m0.s, e: q[m0.id]?.e ?? m0.e, ...patch, ...(["pos", "size", "mode", "motion"].some((k) => k in patch) ? { box: null } : {}) } })); const B = (on: boolean) => `rounded border px-1.5 py-0.5 text-[11px] ${on ? "border-gold-500 bg-gold-500/10 font-bold" : "border-line"}`; const off = mineOff.includes(m0.id); return (
              <div key={m0.id} className="flex flex-col gap-1.5 rounded-lg border border-line p-2 text-[13px]">
                <div className="flex items-center gap-2"><button type="button" onClick={() => seek(m.s)} className="font-mono" dir="ltr">{m.s.toFixed(1)}–{m.e.toFixed(1)}s</button><span className={`min-w-0 flex-1 truncate ${off ? "line-through opacity-50" : ""}`}>{m.note || L("مقطعك")}</span><button type="button" onClick={() => setMineOff((p) => (p.includes(m0.id) ? p.filter((x) => x !== m0.id) : [...p, m0.id]))} className="text-[12px] font-semibold text-red-700">{off ? L("↩️ رجّعه") : L("🗑 شيله")}</button></div>
                {!off && <>
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <label className="flex items-center gap-1">{L("يبدأ")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={m.s} onChange={(e) => { const v = Math.max(0, Math.min(seconds - 1, Number(e.target.value) || 0)); const len = Math.max(1, m.e - m.s); set({ s: +v.toFixed(2), e: +Math.min(seconds, v + len).toFixed(2) }); }} className="w-16 rounded border border-line px-1 py-0.5" aria-label={L("يبدأ بالثانية")} /></label>
                    <label className="flex items-center gap-1">{L("ينتهي")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={m.e} onChange={(e) => { const v = Math.max(m.s + 1, Math.min(seconds, Number(e.target.value) || 0)); set({ e: +v.toFixed(2) }); }} className="w-16 rounded border border-line px-1 py-0.5" aria-label={L("ينتهي بالثانية")} /></label>
                    <span className="text-subtle">{L("بالثانية")}</span>
                  </div>
                  {m.box && <p className="text-[11px] text-subtle">{L("📐 مكانه وحجمه من تصميم المصمم. أي زر مكان أو حجم تحت بيغيّره.")}</p>}
                  <div className="flex flex-wrap items-center gap-1" dir="ltr"><button type="button" className={B(false)} onClick={() => set({ s: Math.max(0, +(m.s - 0.5).toFixed(2)), e: Math.max(0.5, +(m.e - 0.5).toFixed(2)) })}>⏪</button><button type="button" className={B(false)} onClick={() => set({ s: +(m.s + 0.5).toFixed(2), e: Math.min(seconds, +(m.e + 0.5).toFixed(2)) })}>⏩</button><button type="button" className={B(false)} onClick={() => set({ e: Math.max(m.s + 1, +(m.e - 0.5).toFixed(2)) })}>➖</button><button type="button" className={B(false)} onClick={() => set({ e: Math.min(seconds, +(m.e + 0.5).toFixed(2)) })}>➕</button></div>
                  <div className="flex flex-wrap gap-1">{([["full", "ملء الشاشة"], ["side", "نافذة"]] as const).map(([k, n]) => <button key={k} type="button" className={B((m.mode || "full") === k)} onClick={() => set({ mode: k })}>{L(n)}</button>)}</div>
                  {m.mode === "side" && <>
                    <div className="grid w-28 grid-cols-3 gap-1" dir="ltr">{["tl", "top", "tr", "left", "center", "right", "bl", "bottom", "br"].map((k) => <button key={k} type="button" className={B(!m.box && (m.pos || "center") === k)} onClick={() => set({ pos: k })}>{({ tl: "↖", top: "↑", tr: "↗", left: "←", center: "●", right: "→", bl: "↙", bottom: "↓", br: "↘" } as Record<string, string>)[k]}</button>)}</div>
                    <div className="flex flex-wrap gap-1">{([["s", "صغير"], ["m", "وسط"], ["l", "كبير"]] as const).map(([k, n]) => <button key={k} type="button" className={B(!m.box && (m.size || "l") === k)} onClick={() => set({ size: k })}>{L(n)}</button>)}{([["slide", "تثبت"], ["float", "تطفو"], ["orbit", "تدور"]] as const).map(([k, n]) => <button key={k} type="button" className={B((m.motion || "slide") === k)} onClick={() => set({ motion: k })}>{L(n)}</button>)}</div>
                    <button type="button" className={`self-start ${B(m.bg === true)}`} onClick={() => set({ bg: !(m.bg === true) })}>{m.bg === true ? L("✅ خلفية سادة وراه") : L("خلفية سادة وراه")}</button>
                  </>}
                </>}
              </div>); })}
            <p className="text-[11px] text-subtle">{L("التغيير يطلع بالتصدير.")}</p>
          </Card>}
          </G>
          <G on={rail === "audio"}>
          <Card more open title={L("الصوت وإضافة صوت من جوالك")} icon="🎚️">
            {data.hasVoice && (
              <label className="flex flex-col gap-1 text-[13px]"><span className="flex justify-between font-semibold text-subtle"><span>{L("🎙️ علو التعليق الصوتي")}</span><span dir="ltr">{Math.round(voiceVol * 100)}%</span></span>
                <input type="range" dir="ltr" min={0} max={1.5} step={0.05} value={voiceVol} onChange={(e) => setVoiceVol(Number(e.target.value))} aria-label={L("علو التعليق")} /></label>
            )}
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={!musicOff} onChange={(e) => setMusicOff(!e.target.checked)} className="h-4 w-4 accent-navy-700" />{L("🎵 موسيقى خلفية")}</label>
            {!musicOff && (
              <label className="flex flex-col gap-1 text-[13px]"><span className="flex justify-between font-semibold text-subtle"><span>{L("علو الموسيقى")}</span><span dir="ltr">{Math.round(musicVol * 100)}%</span></span>
                <input type="range" dir="ltr" min={0} max={1} step={0.02} value={musicVol} onChange={(e) => setMusicVol(Number(e.target.value))} aria-label={L("علو الموسيقى")} /></label>
            )}
            <p className="text-[12px] text-subtle">{L("المعاينة تشغّل الصوت حتى 100%، والرفع فوقه (حتى 150%) يظهر في الفيديو النهائي.")}</p>
            <Sub>{L("صوتك الخاص (يضاف فوق التعليق والموسيقى)")}</Sub>
            <MusicEditor music={own} onChange={setOwn} total={seconds} playhead={() => tRef.current} disabled={busy} />
          </Card>
          {data.hasVoice && (
            <Card more open title={L("تغيير الكلام المنطوق")} icon="🎙️">
              {!data.scenes ? <p className="text-[13px] text-subtle">{L("هذا الفيديو صُمّم قبل تفعيل هذي الميزة. صمّم فيديو جديد وبيفعّل لك تعديل الكلام واللهجة والترجمة.")}</p> : (
                <>
                  <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={vOpen} onChange={(e) => setVOpen(e.target.checked)} className="h-4 w-4 accent-navy-700" />{L("أبغى أغيّر الكلام أو اللهجة أو الصوت أو أترجم")}</label>
                  {vOpen && (
                    <div className="flex flex-col gap-3">
                      <p className="text-[13px] text-subtle">{L("اكتب الجملة المنطوقة لكل مشهد. الجملة الأطول من وقت مشهدها تتسارع شوي، فاختصرها إذا طالت.")}</p>
                      {lines.map((x, i) => (
                        <label key={i} className="flex flex-col gap-1"><span className="text-[12px] text-subtle">{L("مشهد")} {i + 1}</span>
                          <textarea dir="auto" rows={2} maxLength={300} value={x} onChange={(e) => setLines(lines.map((y, k) => (k === i ? e.target.value : y)))} className="field" /></label>
                      ))}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex flex-col gap-1 text-[13px]">{L("اللهجة")}
                          <select value={dialect} onChange={(e) => { setDialect(e.target.value); }} className="field"><option value="">{L("كما هي")}</option>{ARAB_DIALECTS.filter(([v]) => !voices.length || voicesFor(voices, v).length).map(([v, ar]) => <option key={v} value={v}>{L(ar)}</option>)}</select></label>
                      </div>
                      {voices.length > 0 && <VoicePick voices={voices} dialect={dialect || undefined} value={voiceId} onChange={setVoiceId} auto="كما هو" tone={vtone} onTone={setVtone} />}
                      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={rewrite} disabled={!!lang} onChange={(e) => setRewrite(e.target.checked)} className="h-4 w-4 accent-navy-700" />{L("أعد صياغة الجمل باللهجة المختارة (بالذكاء)")}</label>
                      <label className="flex flex-col gap-1 text-[13px]">{L("ترجمة إلى لغة ثانية (الصوت والنصوص)")}
                        <select value={lang} onChange={(e) => setLang(e.target.value)} className="field"><option value="">{L("بدون ترجمة")}</option>{([["en", "English"], ["fr", "Français"], ["es", "Español"], ["tr", "Türkçe"], ["de", "Deutsch"], ["it", "Italiano"]] as const).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
                      {lang && <p className="text-[12px] text-subtle">{L("بالترجمة تنقلب الشاشة لاتجاه اليسار، وممكن بعض العناصر تحتاج تعديل بالوصف.")}</p>}
                      <p className="text-[12px] text-subtle">{LT(`تغيير الكلام يكلّف ${data.editCost} ريشة إضافية.`, `A voice change costs ${data.editCost} extra credits.`)}</p>
                    </div>
                  )}
                </>
              )}
            </Card>
          )}

          </G>
          <G on={rail === "scenes"}>
          <Card more open title={L("أضف نص أو بطاقة")} icon="➕">
            <p className="text-[12px] text-subtle">{L("يطلع بالثانية اللي واقف عليها، وتقدر تغيّر وقته من الخط الزمني تحت.")}</p>
            <button type="button" onClick={newAdd} disabled={adds.length >= 12} className="btn btn-gold self-start px-3 py-1.5 text-[13px] disabled:opacity-50">{L("➕ أضف نص هون")} ({fmt(t)})</button>
            {adds.map((a, i) => (
              <div key={i} className="flex flex-col gap-1.5 rounded-xl border border-line p-2 text-[12px]">
                <input dir="auto" value={a.text} maxLength={120} onChange={(e) => setAdd(i, { text: e.target.value })} className="field !py-1.5 text-[14px]" placeholder={L("النص")} />
                <input dir="auto" value={a.sub ?? ""} maxLength={120} onChange={(e) => setAdd(i, { sub: e.target.value })} className="field !py-1 text-[12px]" placeholder={L("سطر ثاني (اختياري)")} />
                <div className="flex flex-wrap items-center gap-2">
                  {(["s", "m", "l"] as const).map((z) => <button key={z} type="button" className={`rounded border px-1.5 py-0.5 ${a.size === z ? "border-gold-500 bg-gold-500/10 font-bold" : "border-line"}`} onClick={() => setAdd(i, { size: z })}>{L(z === "s" ? "صغير" : z === "m" ? "وسط" : "كبير")}</button>)}
                  <label className="flex items-center gap-1">{L("الخلفية")}<input type="color" value={a.bg} onChange={(e) => setAdd(i, { bg: e.target.value })} className="h-6 w-8 rounded border border-line" /></label>
                  <label className="flex items-center gap-1">{L("النص")}<input type="color" value={a.fg} onChange={(e) => setAdd(i, { fg: e.target.value })} className="h-6 w-8 rounded border border-line" /></label>
                </div>
                <label className="flex items-center gap-2">{L("يمين ويسار")}<input type="range" dir="ltr" min={5} max={95} value={a.x} onChange={(e) => setAdd(i, { x: Number(e.target.value) })} className="flex-1" /></label>
                <label className="flex items-center gap-2">{L("فوق وتحت")}<input type="range" dir="ltr" min={5} max={90} value={a.y} onChange={(e) => setAdd(i, { y: Number(e.target.value) })} className="flex-1" /></label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1">{L("من")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={a.s} onChange={(e) => { const v = Math.max(0, Math.min(seconds - 0.5, Number(e.target.value) || 0)); setAdd(i, { s: v, e: Math.max(v + 0.5, a.e) }); }} className="w-16 rounded border border-line px-1 py-0.5" /></label>
                  <label className="flex items-center gap-1">{L("لحد")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={a.e} onChange={(e) => setAdd(i, { e: Math.max(a.s + 0.5, Math.min(seconds, Number(e.target.value) || 0)) })} className="w-16 rounded border border-line px-1 py-0.5" /></label>
                  <button type="button" className="ms-auto text-[12px] font-semibold text-red-700" onClick={() => setAdds((p) => p.filter((_, j) => j !== i))}>{L("🗑 احذف")}</button>
                </div>
              </div>))}
          </Card>
          </G>
          <G on={rail === "ai"}>
          <Card more open title={L("تعديل بالوصف (بالذكاء)")} icon="✨">
            <p className="text-[13px] text-subtle">{L("اوصف اللي تبغاه بكلامك: الخلفية، مكان النص وحركته، إضافة أيقونة، تأثير... والذكاء يعدّل التصميم. توقيت المشاهد والصوت يبقون كما هم.")}</p>
            <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={3} maxLength={3000} className="field" placeholder={L("مثال: خلّ الخلفية فاتحة، وحرّك العنوان من فوق، وزيد أيقونة واتساب بجنب الرقم")} />
            {instruction.trim().length > 2 && <p className="text-[12px] text-subtle">{LT(`التعديل بالوصف يكلّف ${data.editCost} ريشة إضافية، وممكن ما ينفّذ كل شي بالضبط.`, `AI edit costs ${data.editCost} extra credits and may not match exactly.`)}</p>}
          </Card>
          </G>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
        </div>
        <aside className={`order-4 flex min-w-0 flex-col gap-3 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 text-[var(--st-text)] lg:min-h-0 lg:overflow-y-auto lg:border-r ${mSheet(ms === "props")}`}>
          <SheetHead title={L("خصائص العنصر المحدد")} onClose={() => setMS(null)} />
          <h3 className="text-[14px] font-black text-[var(--st-gold)] max-lg:hidden">{L("خصائص العنصر المحدد")}</h3>
          {sceneKeys && sceneKeys.keys.length > 0 && <div className="flex flex-col gap-1.5 rounded-2xl border border-[var(--st-line)] p-2"><span className="text-[11px] font-bold text-[var(--st-muted)]">✏️ {L("نصوص مشهد")} {sceneKeys.i + 1}:</span>{fields.filter((f) => sceneKeys.keys.includes(f.key)).map((f) => <input key={f.key} dir="auto" className="field !py-1 text-[13px]" value={vals[f.key] ?? f.value} maxLength={300} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />)}<button type="button" onClick={() => setSceneKeys(null)} className="px-1 text-[12px]">✕</button></div>}
          {!pick && !sceneKeys && <p className="text-[12px] leading-6 text-[var(--st-muted)]">{L("اضغط أي شي بالخط الزمني تحت (مشهد، عنصر، نص، صوت، مقطع) ليتحدد ويطلع تعديله هون، أو حدّد عنصر من الفيديو نفسه.")}</p>}
          <div className={`rounded-2xl border p-3 ${pick ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)]" : "border-[var(--st-line)] bg-[var(--st-card)]"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" aria-pressed={pick} onClick={() => { if (!pick && playing) post("pause"); if (pick) setSelEl(null); setPick(!pick); }} className={`btn px-3 py-2 text-[13px] ${pick ? "btn-gold" : "btn-outline"}`}>{pick ? L("✓ خلصت تحريك العناصر") : L("✋ حرّك أو امسح عنصر بالفيديو")}</button>
              {elList.length > 0 && <button type="button" className="text-[12px] text-red-400 underline" onClick={() => { setEls({}); setSelEl(null); }}>{L("رجّع كل العناصر لأصلها")} ({elList.length})</button>}
            </div>
            {pick && (
              <div className="mt-3 flex flex-col gap-2">
                {!selEl ? <p className="text-[12px] leading-6 text-[var(--st-muted)]">{L("اضغط على أي نص أو شكل داخل الفيديو لتحديده، واسحبه بالماوس أو الإصبع لتغيير مكانه.")}</p> : (
                  <>
                    <p className="truncate text-[12px] text-[var(--st-text)]">{L("العنصر المحدد")}: <b>{selEl.text || L("شكل بدون نص")}</b> · {Math.round((els[selEl.sel] ?? { s: 1, x: 0, y: 0 }).s * 100)}%</p>
                    {(selEl.keys ?? []).length > 0 && <div className="flex flex-col gap-1.5"><span className="text-[12px] font-bold text-[var(--st-muted)]">✏️ {L("النص المكتوب")}</span>{fields.filter((f) => selEl.keys!.includes(f.key)).map((f) => <input key={f.key} dir="auto" className="field !py-1.5 text-[14px]" value={vals[f.key] ?? f.value} maxLength={300} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />)}</div>}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, s: Math.min(3, +(e.s + 0.1).toFixed(2)) }))}>{L("➕ كبّر")}</button>
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, s: Math.max(0.3, +(e.s - 0.1).toFixed(2)) }))}>{L("➖ صغّر")}</button>
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, hide: !e.hide }))}>{(els[selEl.sel] ?? { s: 1, x: 0, y: 0 }).hide ? L("👁 رجّعه") : L("🗑 امسحه")}</button>
                      <button type="button" className="chip" disabled={selEl.sel.split(" > ").length <= 2} onClick={() => setSelEl({ sel: selEl.sel.split(" > ").slice(0, -1).join(" > "), text: "" })}>{L("⬆ حدّد المجموعة الأكبر")}</button>
                      <button type="button" className="chip" onClick={() => editEl(() => ({ s: 1, x: 0, y: 0 }))}>{L("↺ أصله")}</button>
                    </div>
                    <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--st-line)] p-2">
                      <span className="text-[12px] font-bold text-[var(--st-muted)]">🎨 {L("ألوانه")}</span>
                      {([["fg", "النص"], ["bg", "الخلفية"], ["bd", "الإطار"], ["sh", "الشكل المرسوم"]] as const).map(([k, n]) => (
                        <label key={k} className="flex items-center justify-between gap-2 text-[12px]">
                          <span>{L(n)}</span>
                          <span className="flex items-center gap-1">
                            <input type="color" value={curEl[k] ?? (k === "fg" ? "#ffffff" : "#000000")} onChange={(e) => editEl((x) => ({ ...x, [k]: e.target.value }))} className="h-7 w-10 cursor-pointer rounded border border-[var(--st-line)] bg-transparent" aria-label={L(`لون ${n}`)} />
                            {curEl[k] && <button type="button" className="px-1 text-[12px] text-[var(--st-muted)]" onClick={() => editEl((x) => { const y = { ...x }; delete y[k]; return y; })} title={L("رجّع لونه الأصلي")}>✕</button>}
                          </span>
                        </label>))}
                    </div>
                    <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--st-line)] p-2">
                      <span className="text-[12px] font-bold text-[var(--st-muted)]">⏱ {L("وقت ظهوره (بالثانية)")}</span>
                      <div className="flex flex-wrap items-center gap-2 text-[12px]">
                        <label className="flex items-center gap-1">{L("من")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={curEl.a ?? 0} onChange={(e) => { const v = Math.max(0, Math.min(seconds - 0.3, Number(e.target.value) || 0)); editEl((x) => ({ ...x, a: v, b: Math.max(v + 0.3, x.b ?? seconds) })); }} className="w-16 rounded border border-[var(--st-line)] bg-transparent px-1 py-0.5" /></label>
                        <label className="flex items-center gap-1">{L("لحد")}<input type="number" dir="ltr" min={0} max={seconds} step={0.1} value={curEl.b ?? seconds} onChange={(e) => { const v = Math.max(0.3, Math.min(seconds, Number(e.target.value) || 0)); editEl((x) => ({ ...x, a: Math.min(x.a ?? 0, v - 0.3), b: v })); }} className="w-16 rounded border border-[var(--st-line)] bg-transparent px-1 py-0.5" /></label>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" className="chip" onClick={() => editEl((x) => ({ ...x, a: +t.toFixed(2), b: Math.max(+t.toFixed(2) + 0.3, x.b ?? seconds) }))}>{L("يبدأ من هلأ")}</button>
                        <button type="button" className="chip" onClick={() => editEl((x) => ({ ...x, a: Math.min(x.a ?? 0, +t.toFixed(2) - 0.3), b: +t.toFixed(2) }))}>{L("يختفي هلأ")}</button>
                        {curEl.a !== undefined && <button type="button" className="chip" onClick={() => editEl((x) => { const y = { ...x }; delete y.a; delete y.b; return y; })}>{L("كل وقته الأصلي")}</button>}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          <details className="mt-auto rounded-xl border border-[var(--st-line)] p-2"><summary className="cursor-pointer text-[12px] font-semibold text-[var(--st-muted)]">⬇ {L("تنزيل الفيديو والملف")}</summary><div className="mt-2 flex flex-col gap-2">
            <p className="text-[11px] text-[var(--st-muted)]">{balance < cost ? L("رصيدك ما يكفي للتعديل.") : L("الفيديو المعدّل يستغرق من 7 إلى 10 دقائق، ويضاف لأعمالك والأصلي يبقى.")}</p>
            <a href={data.downloadUrl} download className="btn btn-gold px-4 py-2 text-center text-[13px]">⬇ {L("نزّل الفيديو الجاهز")}</a>
<details className="rounded-xl border border-[var(--st-line,#D8DEE8)] p-2"><summary className="cursor-pointer text-[12.5px] font-bold">📐 {L("صدّر بمقاس أو جودة ثانية (ببلاش)")}</summary><div className="mt-2"><ExportPanel jobId={jobId} seconds={seconds} /></div></details><div className="mt-2"><IgPublish jobId={jobId} /></div>
            <Link href={newHref} className="btn btn-outline px-4 py-2 text-center text-[13px]">{L("تصميم جديد")}</Link>
            <RetentionNote />
            <details className="rounded-xl border border-[var(--st-line)] p-2 text-[12px]"><summary className="cursor-pointer font-semibold text-[var(--st-muted)]">{L("الفيديو المرسوم (آخر نسخة محفوظة)")}</summary><video src={data.videoUrl} controls playsInline className="mx-auto mt-2 max-h-[40vh] w-full rounded-xl bg-black" /></details>
          </div></details>
        </aside>
      </div>
      <TimelineCard open={mTl} onOpen={() => setMTl(true)} onClose={() => setMTl(false)} t={t} total={seconds} onSeek={seek}>
        <FxTimeline total={seconds} t={t} playing={playing} onToggle={toggle} onSeek={seek} rows={tlRows} picked={tlPicked} onPick={tlPick} onMove={tlMove} onDelete={tlDelete} onPlayItem={(row, id) => { if (row !== "sfx") return; const x = sfxL[Number(id)]; if (x) { try { void new Audio(`/sfx/${x.rel}`).play(); } catch {} } }} />
      </TimelineCard>
      <MSpacer />
      </div>
      </EditorFrame>
    </>
  );
}
