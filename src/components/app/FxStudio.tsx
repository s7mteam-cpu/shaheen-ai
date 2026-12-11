"use client";
import { IgCardButton, IgPublish } from "@/components/app/Instagram";
import { M_GRID, M_NAV, M_PREVIEW, MSpacer, MobileBar, SheetHead, mSheet } from "@/components/app/mobileStudio";
import { ExportPanel } from "@/components/app/ExportPanel";
import { StudioIcon } from "@/components/app/StudioIcon";
import { L } from "@/lib/i18n/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { withClock } from "@/lib/gemClock";
import { fontCssFor } from "@/lib/iframeFonts";
import { LookRow, HexBox } from "@/components/app/LookRow";
import { applyEdits, applyEls, applyAdds, extractColors, extractTexts, type ElEdit, type AddCard, type AddKind } from "@/lib/htmlKit";
import { LOTTIE_IDS } from "@/lib/lottieIds";
import { ClipOverlay, type LiveClip } from "@/components/app/ClipOverlay";
import { FONT_LIBRARY } from "@/lib/fonts";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize, type LogoBox } from "@/components/app/LogoDrag";
import { uploadImage } from "@/components/app/DesignStart";
import { EditorFrame } from "@/components/app/EditorFrame";
import { FxTimeline, type TlRow, type TlPick } from "@/components/app/FxTimeline";
import { GROUPS, StageHint, SubTabs, TimelineCard, type Group } from "@/components/app/studioLayout";
import { captionLayer, withCaps, injectPhotos, injectLibs, onlyLayer, FX_BEHIND, FX_EMPTY, FX_FILLER, type FxWord } from "@/lib/fxCaps";

type Page = { a: number; b: number; html: string; els: ElEdit[] };
type Data = { downloadUrl?: string; title: string; aspect: string; seconds: number; srcUrl: string; pages: Page[]; words: FxWord[]; captions: boolean; accent: string; editCost: number; photos?: Record<string, string>; /** «ورا المتحدث»: the cut-out speaker (a see-through video), when this montage has one */ matteUrl?: string; /** the montage's sound can be mixed again: which parts it has and their volumes (1 = as made) */ sound?: { sfx: boolean; music: boolean; gSfx: number; gMusic: number; list?: Sfx[] } | null; capSkin?: string; capFont?: string; logo?: Logo | null; brandLogo?: { path: string; url: string } | null; voiceUrl?: string; musicUrl?: string; mine?: Mine[]; mineUrls?: Record<string, string>; hold?: number };
type Mine = { id: string; s: number; e: number; mode: "side" | "full"; pos?: string; size?: string; motion?: string; note: string; seconds: number; from?: number; phase?: number; cx?: number; cy?: number };
type MineAt = { s: number; e: number; pos?: string; size?: string; mode?: string; motion?: string };
type Cue = { sel: string; s: number; e: number; text: string; texts?: string[] };
type Logo = { path: string; url: string; box: LogoBox };
type ElMap = Record<string, { s: number; x: number; y: number; hide?: boolean }>;
const SIZES: Record<string, [number, number]> = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350] };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type Sfx = { t: number; f?: string; k?: string; v: number };
type Cat = { kit: { f: string; n: string; c: string }[]; ui: { packs: string[]; cues: { cue: string; n: string; c: string }[] } };
const sfxUrl = (x: Sfx) => (x.f ? `/sfx/${x.f}` : x.k ? `/sfx/${x.k}.mp3` : "");
const CAP_SKINS: [string, string][] = [["bold", "عريض"], ["punch", "ضربة"], ["clean", "نظيف"], ["highlight", "تظليل الكلمة"], ["pill", "كبسولة"], ["gradient", "تدرّج"], ["neon", "نيون"], ["editorial", "صحفي"], ["wipe", "مسح"], ["weight", "وزن متغيّر"], ["blend", "دمج"], ["glitch", "تشويش"], ["sparks", "شرارات"], ["squeeze", "عصر"], ["texture", "ملمس"], ["camera", "كاميرا"], ["depth", "عمق"], ["slam", "سقوط قوي"], ["tiktok", "تيك توك"], ["box", "صندوق الكلمة"], ["karaoke", "كاريوكي"], ["outline", "مفرّغ"], ["bounce", "نطّة"], ["reveal", "ظهور ناعم"], ["shadow3d", "ظل بارز"], ["duo", "لونين"], ["marker", "قلم تمييز"], ["zoom", "تكبير الكلمة"]];
const ADD_COLORS: [string, string, string][] = [["#ffffff", "#111111", "أبيض"], ["#111111", "#ffffff", "أسود"], ["#C9A45C", "#111111", "ذهبي"], ["#e53935", "#ffffff", "أحمر"], ["#1e88e5", "#ffffff", "أزرق"], ["#43a047", "#ffffff", "أخضر"]];
type Snap = { texts: Record<number, Record<string, string>>; hex: Record<string, string>; els: Record<number, ElMap>; wordEdits: Record<number, string>; captions: boolean; sfx: Sfx[] | null; adds: Record<number, AddCard[]>; capSkin: string; capFont: string; gSfx: number; gMusic: number; logo: Logo | null; mineOff: string[]; mineAt: Record<string, MineAt> };
/** (327) the tools in the five groups every video studio shares */
type TabId = (typeof TABS)[number][0];
const TAB_GROUP: Record<TabId, Group> = { texts: "scenes", add: "scenes", caps: "scenes", colors: "brand", logo: "brand", sound: "audio", els: "fx", ask: "ai" };
const TABS = [["els", "🖐️", "العناصر"], ["add", "➕", "أضف نص"], ["logo", "🏷️", "الشعار"], ["texts", "✏️", "النصوص"], ["colors", "🎨", "الألوان"], ["caps", "💬", "الترجمة"], ["sound", "🔊", "الصوت"], ["ask", "✨", "عدّل بالوصف"]] as const;

/** «استوديو المونتاج المبتكر»: the customer's own video plays under the saved graphics pages; he moves, resizes or removes any element, rewrites texts, changes colours, corrects the caption words, or asks for a change in words. Exporting makes a new video (a new job); the original montage stays. */
export function FxStudio({ jobId, balance }: { jobId: string; balance: number }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [texts, setTexts] = useState<Record<number, Record<string, string>>>({});
  const [hex, setHex] = useState<Record<string, string>>({});
  const [els, setEls] = useState<Record<number, ElMap>>({});
  const [wordEdits, setWordEdits] = useState<Record<number, string>>({});
  const [gSfx, setGSfx] = useState(1);
  const [gMusic, setGMusic] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [sfx, setSfx] = useState<Sfx[] | null>(null); // «أصوات الاستوديو»: every effect of the montage, to remove or add
  const [cat, setCat] = useState<Cat | null>(null), [q, setQ] = useState(""), [pack, setPack] = useState("soft"), [pickF, setPickF] = useState("");
  const names = useMemo(() => { const m = new Map<string, string>(); for (const x of cat?.kit ?? []) m.set(x.f, x.n); for (const p of cat?.ui.packs ?? []) for (const c of cat?.ui.cues ?? []) m.set(`ui/${p}/${c.cue}.mp3`, `${c.n} (${p})`); return m; }, [cat]);
  const play1 = (url: string) => { if (!url) return; try { const a = new Audio(url); a.volume = 0.8; void a.play(); } catch {} };
  const [ask, setAsk] = useState("");
  const [adds, setAdds] = useState<Record<number, AddCard[]>>({}); // «أضف نص»: his own new text cards, per piece
  const [capSkin, setCapSkin] = useState(""), [capFont, setCapFont] = useState("");
  const [mineOff, setMineOff] = useState<string[]>([]), [mineAt, setMineAt] = useState<Record<string, MineAt>>({}); // «مقاطعك»: removed / moved clips
  const [hold, setHold] = useState<number | null>(null); // «ثبّت آخر لقطة»: null = as it was made
  const [logo, setLogo] = useState<Logo | null>(null), [logoBusy, setLogoBusy] = useState(false); // «الشعار»: laid on the whole exported video
  const [nText, setNText] = useState(""), [nSize, setNSize] = useState<"s" | "m" | "l">("m"), [nCol, setNCol] = useState(0), [nY, setNY] = useState(20), [nLen, setNLen] = useState(2.5);
  const [nKind, setNKind] = useState<AddKind>("card"), [nSub, setNSub] = useState(""), [nIcon, setNIcon] = useState(""); // «أضف بطاقة»: a part of the design library
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("els");
  const [idx, setIdx] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pick, setPick] = useState(false);
  const [selEl, setSelEl] = useState<{ sel: string; text: string; keys?: string[] } | null>(null); // keys: the text fields of this element (fixed when it is chosen, so they stay while he types)
  const [fontCss, setFontCss] = useState("");
  const [doc, setDoc] = useState<string | null>(null);
  const [docBack, setDocBack] = useState<string | null>(null); // «ورا المتحدث»: the graphics that sit behind him, shown under his cut-out
  const [pickBack, setPickBack] = useState(false);
  const [canAlpha, setCanAlpha] = useState(false);
  useEffect(() => { setCanAlpha(/Chrome\//.test(navigator.userAgent)); }, []); // see-through video plays in Chrome-family browsers
  const [startAt, setStartAt] = useState(0);
  const [rev, setRev] = useState(0);
  const [cw, setCw] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [dirty, setDirty] = useState(false);
  const video = useRef<HTMLVideoElement>(null), iframe = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null);
  const iframeBack = useRef<HTMLIFrameElement>(null), matteV = useRef<HTMLVideoElement>(null);
  const voiceA = useRef<HTMLAudioElement>(null), musicA = useRef<HTMLAudioElement>(null), lastT = useRef(0); // «الصوت المباشر»: his voice alone + the music + every effect played live
  const [cues, setCues] = useState<Record<number, Cue[]>>({}); // the cards of each piece, as the page itself reports them
  const [picked, setPicked] = useState<TlPick>(null);
  const [ms, setMS] = useState<null | "panel" | "props">(null); // the phone's bottom sheet (279)
  const [mTl, setMTl] = useState(false); // (327) on a phone the timeline starts folded into a slim bar
  useEffect(() => { if (picked && typeof window !== "undefined" && window.innerWidth < 1024) setMS("props"); }, [picked]);
  const keysFor = (shown: string[]) => keysRef.current(shown);
  const pendSel = useRef<{ k: number; sel: string } | null>(null); // a card chosen on the timeline in another piece: chosen once that piece is open
  const ready = useRef(false), sent = useRef(0), idxRef = useRef(0), lastOpen = useRef(0), tShown = useRef(0);

  useEffect(() => {
    let dead = false;
    fetch(`/api/free-montage?job=${jobId}&studio=1`, { cache: "no-store" }).then(async (r) => {
      const d = await r.json().catch(() => null);
      if (dead) return;
      if (!r.ok || d?.status !== "studio") { setLoadErr(L(d?.error ?? "تعذّر فتح الاستوديو.")); return; }
      setData(d as Data); setCaptions(d.captions !== false); setCapSkin(typeof d.capSkin === "string" ? d.capSkin : ""); setCapFont(typeof d.capFont === "string" ? d.capFont : ""); setLogo(d.logo && typeof d.logo.path === "string" ? d.logo : null); if (d.sound) setSfx(Array.isArray(d.sound.list) ? d.sound.list : []); if (d.sound) { setGSfx(Number(d.sound.gSfx) >= 0 ? Number(d.sound.gSfx) : 1); setGMusic(Number(d.sound.gMusic) >= 0 ? Number(d.sound.gMusic) : 1); }
      setEls(Object.fromEntries((d.pages as Page[]).map((p, i) => [i, Object.fromEntries((p.els ?? []).map((e) => [e.sel, { s: e.s ?? 1, x: e.x ?? 0, y: e.y ?? 0, hide: !!e.hide }]))])));
    }).catch(() => { if (!dead) setLoadErr(L("تعذّر فتح الاستوديو.")); });
    fontCssFor("Cairo").then((css) => { if (!dead && css) setFontCss(css); });
    return () => { dead = true; };
  }, [jobId]);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setCw(el.clientWidth)); ro.observe(el); setCw(el.clientWidth); return () => ro.disconnect(); }, [data]);

  const [VW, VH] = SIZES[data?.aspect ?? "9:16"] ?? SIZES["9:16"];
  const PW = VH > VW ? 432 : VH === VW ? 540 : 960, PH = Math.round(VH / (VW / PW)); // the recorder's own layout size: element moves are saved in these pixels
  const tall = (data?.aspect ?? "9:16") !== "16:9";
  const seconds = data?.seconds ?? 1;
  const pages = useMemo(() => data?.pages ?? [], [data]);
  const words = useMemo(() => (data?.words ?? []).map((w, i) => (typeof wordEdits[i] === "string" ? { ...w, t: wordEdits[i] } : w)), [data, wordEdits]);
  const chunkAt = useCallback((sec: number) => { const i = pages.findIndex((p) => sec >= p.a && sec < p.b); return i >= 0 ? i : Math.max(0, pages.length - 1); }, [pages]);
  const page = pages[idx];
  const elList = useCallback((i: number): ElEdit[] => Object.entries(els[i] ?? {}).map(([sel, e]) => ({ sel, ...e })), [els]);

  // the page of the current piece with every edit on it (rebuilt a moment after the last change)
  useEffect(() => {
    if (!page) return;
    const id = setTimeout(() => {
      let p = page.html || FX_EMPTY;
      try { p = applyEdits(p, { texts: texts[idx] ?? {}, hex }); p = applyEls(p, elList(idx)); p = applyAdds(p, adds[idx] ?? [], page.b - page.a); } catch { /* keep the page as it is */ }
      p = injectLibs(injectPhotos(p, data?.photos), window.location.origin);
      const caps = captions ? captionLayer(words, page.a, page.b, { tall, accent: data?.accent }) : "";
      // with a cut-out speaker: two pages (behind him / in front of him) with his cut-out between them, as in the exported video
      const layered = !!data?.matteUrl && canAlpha && FX_BEHIND.test(p);
      const back = layered ? onlyLayer(p, "back") : "";
      p = withCaps(layered ? onlyLayer(p, "front") : p, caps);
      const extra = `<style>${fontCss}html,body{margin:0;overflow:hidden;background:transparent!important}</style>`;
      const cur = Math.min(video.current?.currentTime ?? 0, seconds - 0.01);
      ready.current = false; sent.current = cur; lastOpen.current = Date.now();
      setStartAt(Math.max(0, cur - page.a));
      const withExtra = (h: string) => (/<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => m + extra) : extra + h);
      setDocBack(back ? withExtra(back) : null); if (!back) setPickBack(false);
      setDoc(withExtra(p)); setRev((x) => x + 1);
    }, 180);
    return () => clearTimeout(id);
  }, [page, idx, texts, hex, elList, adds, captions, words, tall, fontCss, data?.accent, data?.photos, data?.matteUrl, canAlpha, seconds]);
  const srcDoc = useMemo(() => (doc && page ? withClock(doc, startAt, false, Math.max(1, page.b - page.a)) : null), [doc, startAt, page]);
  const srcBack = useMemo(() => (docBack && page ? withClock(docBack, startAt, false, Math.max(1, page.b - page.a)) : null), [docBack, startAt, page]);
  const both = useCallback((msg: unknown) => { iframe.current?.contentWindow?.postMessage(msg, "*"); iframeBack.current?.contentWindow?.postMessage(msg, "*"); }, []);

  const pickRef = useRef({ pick, sel: selEl?.sel ?? null as string | null, bases: {} as Record<string, { x: number; y: number }> });
  pickRef.current = { pick, sel: selEl?.sel ?? null, bases: Object.fromEntries(Object.entries(els[idx] ?? {}).map(([k, e]) => [k, { x: e.x, y: e.y }])) };
  const sendPick = useCallback(() => { const p = pickRef.current; both({ type: "pick", on: p.pick, sel: p.sel, bases: p.bases }); }, [both]);
  useEffect(() => { sendPick(); }, [pick, selEl, sendPick]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== iframe.current?.contentWindow && e.source !== iframeBack.current?.contentWindow) return;
      const m = (e.data ?? {}) as { type?: string; sel?: string; text?: string; texts?: unknown; x?: number; y?: number };
      if (m.type === "ready") { ready.current = true; sendPick(); return; }
      if (m.type === "cues" && Array.isArray((m as { list?: unknown }).list)) { const i = idxRef.current, list = ((m as { list: Cue[] }).list).filter((c) => typeof c?.sel === "string" && Number.isFinite(c.s)).slice(0, 80); const pd = pendSel.current; if (pd && pd.k === i) { const c = list.find((x) => x.sel === pd.sel); if (c) { pendSel.current = null; setTimeout(() => setSelEl({ sel: c.sel, text: c.text, keys: keysFor(c.texts ?? []) }), 0); } } setCues((p) => { const had = p[i] ?? []; const merged = [...had.filter((h) => !list.some((x) => x.sel === h.sel)), ...list]; return { ...p, [i]: merged }; }); return; }
      if (m.type === "picked" && typeof m.sel === "string") { setSelEl({ sel: m.sel, text: String(m.text ?? ""), keys: keysFor(Array.isArray(m.texts) ? m.texts.map(String) : []) }); return; }
      if (m.type === "moved" && typeof m.sel === "string") { const k = m.sel, x = Math.round(Number(m.x) || 0), y = Math.round(Number(m.y) || 0), i = idxRef.current; setEls((p) => ({ ...p, [i]: { ...(p[i] ?? {}), [k]: { ...(p[i]?.[k] ?? { s: 1 }), x, y } } })); setDirty(true); }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [sendPick]);

  // the customer's video is the clock: the graphics page is stepped to the video's own second on every frame
  useEffect(() => {
    if (!pages.length) return;
    let raf = 0;
    const tick = () => {
      const v = video.current;
      if (v) {
        const cur = Math.min(v.currentTime, seconds - 0.01), i = chunkAt(cur);
        if (i !== idxRef.current || cur < sent.current - 0.08) { // another piece, or the customer went back: the page is opened again at that second
          if (Date.now() - lastOpen.current > 250) { lastOpen.current = Date.now(); ready.current = false; sent.current = cur; if (i !== idxRef.current) { idxRef.current = i; setIdx(i); setSelEl(null); } else { setStartAt(Math.max(0, cur - pages[i].a)); setRev((x) => x + 1); } }
        } else if (ready.current && cur > sent.current + 0.001) { both({ type: "to", t: cur - pages[i].a }); sent.current = cur; }
        // live sound: his voice and the music follow the video; each effect sounds when the playhead passes it
        const live = !!data?.voiceUrl;
        for (const a of [voiceA.current, musicA.current]) if (a && live) { if (Math.abs(a.currentTime - cur) > 0.15) a.currentTime = cur; if (v.paused !== a.paused) { if (v.paused) a.pause(); else void a.play().catch(() => {}); } }
        if (live && !v.paused && sfxRef.current) { const from = lastT.current; if (cur > from && cur - from < 0.5) for (const x of sfxRef.current) if (x.t > from && x.t <= cur) { const u = sfxUrl(x); if (u) { try { const au = new Audio(u); au.volume = Math.min(1, Math.max(0, x.v * gSfxRef.current * 2.2)); void au.play().catch(() => {}); } catch {} } } }
        lastT.current = cur;
        const m = matteV.current; // the cut-out follows the customer's video
        if (m) { if (Math.abs(m.currentTime - cur) > 0.12) m.currentTime = cur; if (v.paused !== m.paused) { if (v.paused) m.pause(); else void m.play().catch(() => {}); } }
        if (Math.abs(cur - tShown.current) > 0.05) { tShown.current = cur; setT(cur); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pages, seconds, chunkAt, both]);

  const sfxRef = useRef<Sfx[] | null>(null), gSfxRef = useRef(1);
  sfxRef.current = sfx; gSfxRef.current = gSfx;
  useEffect(() => { if (musicA.current) musicA.current.volume = Math.min(1, 0.22 * gMusic); }, [gMusic, data]);
  const toggle = () => { const v = video.current; if (!v) return; if (v.paused) { setPick(false); void v.play(); } else v.pause(); };
  const seek = (sec: number) => { const v = video.current; if (v) v.currentTime = Math.max(0, Math.min(seconds - 0.05, sec)); };
  const setEl = (fn: (e: { s: number; x: number; y: number; hide?: boolean }) => { s: number; x: number; y: number; hide?: boolean } | null) => {
    if (!selEl) return;
    const k = selEl.sel;
    setEls((p) => { const cur = { ...(p[idx] ?? {}) }, next = fn(cur[k] ?? { s: 1, x: 0, y: 0 }); if (next) cur[k] = next; else delete cur[k]; return { ...p, [idx]: cur }; });
    setDirty(true);
  };

  const fields = useMemo(() => (page?.html ? extractTexts(page.html, 60) : []), [page]);
  // the text fields that sit inside the chosen element: matched by what the element shows now (his edits included)
  const keysRef = useRef<(shown: string[]) => string[]>(() => []);
  keysRef.current = (shown) => { const norm = (x: string) => x.replace(/\s+/g, " ").trim(); const set = new Set(shown.map(norm)); return fields.filter((f) => set.has(norm(texts[idx]?.[f.key] ?? f.value))).map((f) => f.key); };
  const colors = useMemo(() => { const n = new Map<string, number>(); for (const p of pages) for (const [i, c] of extractColors(p.html || "", 8).entries()) n.set(c, (n.get(c) ?? 0) + (8 - i)); return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c); }, [pages]);
  const capWords = useMemo(() => (data?.words ?? []).map((w, i) => ({ w, i })).filter(({ w }) => page && w.s >= page.a - 0.01 && w.s < page.b), [data, page]);
  const hidden = Object.entries(els[idx] ?? {}).filter(([, e]) => e.hide);

  // «تراجع / إعادة»: every change is kept as a step (a moment after the last change), so any edit can be taken back
  const hist = useRef<{ list: Snap[]; at: number; quiet: boolean }>({ list: [], at: -1, quiet: false });
  const [, setHv] = useState(0);
  const snap: Snap = useMemo(() => ({ texts, hex, els, wordEdits, captions, sfx, adds, capSkin, capFont, gSfx, gMusic, logo, mineOff, mineAt }), [texts, hex, els, wordEdits, captions, sfx, adds, capSkin, capFont, gSfx, gMusic, logo, mineOff, mineAt]);
  useEffect(() => {
    if (!data) return;
    const h = hist.current;
    if (h.quiet) { h.quiet = false; return; }
    const id = setTimeout(() => { const last = h.list[h.at]; if (last && JSON.stringify(last) === JSON.stringify(snap)) return; h.list = [...h.list.slice(0, h.at + 1), snap].slice(-80); h.at = h.list.length - 1; setHv((x) => x + 1); }, 400);
    return () => clearTimeout(id);
  }, [snap, data]);
  const restore = (to: number) => {
    const h = hist.current, x = h.list[to]; if (!x) return;
    h.at = to; h.quiet = true;
    setTexts(x.texts); setHex(x.hex); setEls(x.els); setWordEdits(x.wordEdits); setCaptions(x.captions); setSfx(x.sfx); setAdds(x.adds); setCapSkin(x.capSkin); setCapFont(x.capFont); setGSfx(x.gSfx); setGMusic(x.gMusic); setLogo(x.logo); setMineOff(x.mineOff); setMineAt(x.mineAt);
    setSelEl(null); setDirty(to > 0); setHv((v) => v + 1);
  };
  const canUndo = hist.current.at > 0, canRedo = hist.current.at < hist.current.list.length - 1;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); const h = hist.current; if (e.shiftKey) { if (h.at < h.list.length - 1) restore(h.at + 1); } else if (h.at > 0) restore(h.at - 1); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const addCard = () => {
    const txt = nText.trim(); if ((!txt && !(nKind === "icon" && nIcon)) || !page) return;
    const [bg, fg] = ADD_COLORS[nCol] ?? ADD_COLORS[0];
    const s0 = Math.max(0, Math.min(page.b - page.a - 0.5, t - page.a)), e0 = Math.min(page.b - page.a, s0 + nLen);
    setAdds((p) => ({ ...p, [idx]: [...(p[idx] ?? []), { text: txt, ...(nSub.trim() ? { sub: nSub.trim() } : {}), ...(libPage ? { kind: nKind } : {}), ...(nIcon ? { icon: nIcon } : {}), s: Math.round(s0 * 100) / 100, e: Math.round(e0 * 100) / 100, x: 50, y: nY, size: nSize, bg, fg }].slice(0, 12) }));
    setNText(""); setNSub(""); setDirty(true);
  };
  const libPage = !!page?.html && /\/\*fxlib1\*\//.test(page.html); // made with the fixed library: the new card is one of its parts
  const setAdd = (j: number, fn: (a: AddCard) => AddCard | null) => { setAdds((p) => { const list = [...(p[idx] ?? [])], n = fn(list[j]); if (n) list[j] = n; else list.splice(j, 1); return { ...p, [idx]: list }; }); setDirty(true); };

  const logoChanged = (logo?.path ?? "") !== (data?.logo?.path ?? "") || JSON.stringify(logo?.box ?? null) !== JSON.stringify(data?.logo?.box ?? null);
  const pickLogo = async (f: File | undefined) => {
    if (!f) return;
    setLogoBusy(true); setErr("");
    try { const u = await uploadImage(f); setLogo({ path: u.path, url: u.preview, box: logo?.box ?? DEFAULT_LOGO_BOX }); setDirty(true); }
    catch (e) { setErr(e instanceof Error ? e.message : L("ما نجح رفع الصورة.")); }
    setLogoBusy(false);
  };

  // ───── the professional timeline: every card, text, word and sound as its own block ─────
  const tlRows: TlRow[] = useMemo(() => {
    const rows: TlRow[] = [];
    rows.push({ key: "pieces", name: `✨ ${L("المقاطع")}`, color: "#4C1D95", items: pages.map((p, i) => ({ id: String(i), s: p.a, e: p.b, label: `${L("مقطع")} ${i + 1}` })) });
    const cards = Object.entries(cues).flatMap(([k, list]) => { const i = Number(k), p = pages[i]; if (!p) return []; return list.map((c) => ({ id: `${i}|${c.sel}`, s: Math.min(p.b, p.a + c.s), e: Math.min(p.b, p.a + Math.max(c.e, c.s + 0.3)), label: c.text || L("رسمة"), off: !!els[i]?.[c.sel]?.hide })); });
    rows.push({ key: "cards", name: `🃏 ${L("البطاقات")}`, color: "#7c3aed", items: cards, hint: L("شغّل الفيديو لتظهر بطاقات كل مقطع هون") });
    const added = Object.entries(adds).flatMap(([k, list]) => { const i = Number(k), p = pages[i]; if (!p) return []; return list.map((a, j) => ({ id: `${i}|${j}`, s: p.a + a.s, e: p.a + a.e, label: a.text, move: true, size: true })); });
    if ((data?.mine ?? []).length) rows.push({ key: "mine", name: `🎞️ ${L("مقاطعك")}`, color: "#0e7490", items: (data?.mine ?? []).map((m) => { const t = mineAt[m.id]; return { id: m.id, s: t ? t.s : m.s, e: t ? t.e : m.e, label: `${m.mode === "full" ? L("ملء الشاشة") : L("نافذة")}${m.note ? ` · ${m.note}` : ""}`, off: mineOff.includes(m.id), move: true, size: true }; }) });
    rows.push({ key: "adds", name: `➕ ${L("نصوصك")}`, color: "#b45309", items: added, hint: L("من تبويب «أضف نص»") });
    if (captions && (data?.words ?? []).length) rows.push({ key: "caps", name: `💬 ${L("الترجمة")}`, color: "#0f8b8d", items: (data?.words ?? []).map((w, i) => { const v = typeof wordEdits[i] === "string" ? wordEdits[i] : w.t; return { id: String(i), s: w.s, e: w.e ?? w.s + 0.3, label: v || w.t, off: !v.trim() }; }) });
    if (data?.sound && sfx) rows.push({ key: "sfx", name: `🔊 ${L("الأصوات")}`, color: "#be123c", items: sfx.map((x, i) => ({ id: String(i), s: x.t, e: Math.min(seconds, x.t + 0.7), label: (x.f && names.get(x.f)) || x.f?.replace(/^.*\//, "").replace(/\.mp3$/, "") || x.k || "♪", move: true })), hint: L("من تبويب «الصوت» تضيف") });
    if (data?.sound?.music) rows.push({ key: "music", name: `🎵 ${L("الموسيقى")}`, color: "#047857", items: [{ id: "m", s: 0, e: seconds, label: gMusic === 0 ? L("مطفية") : `${L("الموسيقى")} ${Math.round(gMusic * 100)}%` }] });
    return rows;
  }, [pages, cues, els, adds, captions, data, wordEdits, sfx, names, seconds, gMusic, mineAt, mineOff]);
  const mineNow = (m: Mine) => ({ ...m, ...(mineAt[m.id] ?? {}) }) as Mine;
  const setMine1 = (id: string, patch: Partial<MineAt>) => { const m = data?.mine?.find((x) => x.id === id); if (!m) return; setMineAt((q) => ({ ...q, [id]: { ...(q[id] ?? {}), s: q[id]?.s ?? m.s, e: q[id]?.e ?? m.e, ...patch } })); setDirty(true); };
  const tlPick = (p: TlPick) => {
    setPicked(p);
    if (!p) return;
    if (p.row === "cards") { const [k, sel] = [Number(p.id.split("|")[0]), p.id.slice(p.id.indexOf("|") + 1)]; const c = cues[k]?.find((x) => x.sel === sel); if (k === idx && c) setSelEl({ sel, text: c.text, keys: keysFor(c.texts ?? []) }); else pendSel.current = { k, sel }; }
    if (p.row === "caps") { setTab("caps"); }
    if (p.row === "adds") { setTab("add"); }
    if (p.row === "sfx") { setTab("sound"); }
  };
  const tlMove = (row: string, id: string, s0: number, e0: number) => {
    if (row === "sfx") { const i = Number(id); setSfx((p) => (p ?? []).map((x, j) => (j === i ? { ...x, t: Math.round(s0 * 100) / 100 } : x))); setDirty(true); return; }
    if (row === "mine") { const m = data?.mine?.find((x) => x.id === id); if (!m) return; const e = Math.min(e0, s0 + m.seconds), s = Math.max(0, Math.min(s0, e - 1)); setMineAt((q) => ({ ...q, [id]: { ...(q[id] ?? {}), s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100 } })); setDirty(true); return; }
    if (row === "adds") {
      const [k, j] = id.split("|").map(Number), p = pages[k]; if (!p) return;
      const len = p.b - p.a, s = Math.max(0, Math.min(len - 0.3, s0 - p.a)), e = Math.max(s + 0.3, Math.min(len, e0 - p.a));
      setAdds((q) => ({ ...q, [k]: (q[k] ?? []).map((a, n) => (n === j ? { ...a, s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100 } : a)) })); setDirty(true);
    }
  };
  const tlDelete = (row: string, id: string) => {
    if (row === "cards") {
      const k = Number(id.split("|")[0]), sel = id.slice(id.indexOf("|") + 1);
      setEls((p) => { const cur = { ...(p[k] ?? {}) }, was = cur[sel]; if (was?.hide) { const { hide: _h, ...rest } = was; void _h; if (rest.s === 1 && !rest.x && !rest.y) delete cur[sel]; else cur[sel] = { ...rest, hide: false }; } else cur[sel] = { ...(was ?? { s: 1, x: 0, y: 0 }), hide: true }; return { ...p, [k]: cur }; });
      setDirty(true); return;
    }
    if (row === "mine") { setMineOff((q) => (q.includes(id) ? q.filter((x) => x !== id) : [...q, id])); setDirty(true); return; }
    if (row === "adds") { const [k, j] = id.split("|").map(Number); setAdds((q) => ({ ...q, [k]: (q[k] ?? []).filter((_, n) => n !== j) })); setPicked(null); setDirty(true); return; }
    if (row === "caps") { const i = Number(id), w = data?.words?.[i]; if (!w) return; setWordEdits((p) => { const cur = typeof p[i] === "string" ? p[i] : w.t; const n = { ...p }; if (!cur.trim()) delete n[i]; else n[i] = ""; return n; }); setDirty(true); return; }
    if (row === "sfx") { const i = Number(id); setSfx((p) => (p ?? []).filter((_, j) => j !== i)); setPicked(null); setDirty(true); }
  };
  // keyboard: Space plays, Delete removes the picked block, ← → step (Shift: one second)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === " ") { e.preventDefault(); toggle(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && picked) { e.preventDefault(); tlDelete(picked.row, picked.id); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); const st = e.shiftKey ? 1 : 0.1; seek((video.current?.currentTime ?? 0) + (e.key === "ArrowLeft" ? st : -st)); } // RTL: left is later
      else if (e.key === "Escape") setPicked(null);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  async function exportNow() {
    if (!data || busy) return;
    setBusy(true); setErr(""); video.current?.pause();
    const chunks = Object.fromEntries(pages.map((_, i) => [i, { texts: texts[i] ?? {}, hex, els: elList(i), adds: adds[i] ?? [] }]));
    const body = { job: jobId, edit: { chunks, words: wordEdits, captions, ...(hold !== null && hold !== (data.hold ?? 0) ? { hold } : {}), ...(mineOff.length ? { mineOff } : {}), ...(Object.keys(mineAt).length ? { mineAt } : {}), ...(logoChanged ? { logo: logo ? { path: logo.path, box: logo.box } : null } : {}), ...(capSkin && capSkin !== (data.capSkin ?? "") ? { capSkin } : {}), ...(capFont && capFont !== (data.capFont ?? "") ? { capFont } : {}), ...(data.sound ? { sound: { sfx: gSfx, music: gMusic } } : {}), ...(sfx && data.sound ? { sfxList: sfx } : {}) }, ...(ask.trim().length >= 4 ? { ask: { chunk: idx, text: ask.trim() } } : {}) };
    const r = await fetch("/api/free-montage", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    setBusy(false);
    if (!r || !r.ok || !d?.jobId) { setErr(L(d?.error ?? "تعذّر بدء التصدير.")); return; }
    router.push(`/app/tools/free-montage?job=${d.jobId}`); router.refresh();
  }

  if (loadErr) return <div className="card max-w-2xl p-6"><p className="font-semibold text-red-700">{loadErr}</p><Link href={`/app/tools/free-montage?job=${jobId}`} className="btn btn-outline mt-4 inline-flex px-5 py-2.5">{L("رجوع")}</Link></div>;
  if (!data) return <div className="card max-w-2xl p-6 text-[15px] text-muted">{L("يفتح الاستوديو…")}</div>;
  const [w, h] = data.aspect.split(":").map((x) => Number(x) || 1);
  const cur = selEl ? els[idx]?.[selEl.sel] : undefined;
  const hasAsk = ask.trim().length >= 4;
  const canExport = (dirty || hasAsk) && !busy && (!hasAsk || balance >= data.editCost);

  const RAILTABS = TABS;
  const group = TAB_GROUP[tab];
  const groupTabs = TABS.filter((x) => TAB_GROUP[x[0]] === group);
  const pickGroup = (g: Group) => { const first = TABS.find((x) => TAB_GROUP[x[0]] === g)![0]; const next = TAB_GROUP[tab] === g ? tab : first; setTab(next); if (next !== "els") setPick(false); setMS(ms === "panel" && TAB_GROUP[tab] === g ? null : "panel"); };
  return (
    <EditorFrame fill dark bare title={L("استوديو المونتاج المبتكر — شاهين")} actions={
      <div className="flex items-center gap-2">
        <Link href={`/app/tools/free-montage?job=${jobId}`} className="btn btn-outline px-3 py-2 text-[13px]">{L("رجوع")}</Link>
        <button type="button" disabled={!canUndo} onClick={() => restore(hist.current.at - 1)} title={L("تراجع (Ctrl+Z)")} className="btn btn-outline px-3 py-2 text-[13px] disabled:opacity-40">↶ {L("تراجع")}</button>
        {/* (323) the finished video, right here: download it or publish it without leaving the studio */}
        {data?.downloadUrl && <a href={data.downloadUrl} download className="btn btn-outline px-3 py-2 text-[13px]">⬇ {L("تنزيل")}</a>}
        {data && <IgCardButton jobId={jobId} className="btn btn-outline gap-1.5 px-3 py-2 text-[13px]" />}
        <button type="button" disabled={!canRedo} onClick={() => restore(hist.current.at + 1)} title={L("إعادة (Ctrl+Shift+Z)")} className="btn btn-outline px-3 py-2 text-[13px] disabled:opacity-40">↷ {L("إعادة")}</button>
        <button type="button" disabled={!canExport} title={canExport ? undefined : L("غيّر شي أول (نص، لون، عنصر…) وبعدها يتفعل")} onClick={exportNow} className="btn btn-gold px-5 py-2 text-[14px] shadow-lg">{busy ? L("لحظات…") : `🎬 ${L("صدّر الفيديو")}${hasAsk ? ` (${data.editCost} ${L("ريشة")})` : ` (${L("مجاناً")})`}`}</button>
      </div>}>
    <div className="flex min-h-0 flex-1 flex-col">
    <div className={`grid grid-cols-1 lg:min-h-0 lg:flex-1 lg:grid-cols-[74px_250px_minmax(0,1fr)_260px] ${M_GRID}`}>
      <nav aria-label={L("الأدوات")} className={`${M_NAV} order-2 flex items-center gap-1.5 overflow-x-auto border-[var(--st-line)] bg-[var(--st-rail)] px-1 py-2.5 [scrollbar-width:none] max-lg:border-t lg:order-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-l`}>
        {(Object.keys(GROUPS) as Group[]).map((g) => [g, GROUPS[g][0], GROUPS[g][1]] as const).map(([id, ic, lb]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => pickGroup(id)} className={`flex w-[62px] shrink-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-bold ${group === id ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-transparent text-[var(--st-muted)] hover:bg-white/5"}`}><StudioIcon e={ic} />{L(lb)}</button>)}
      </nav>
      <div className={`order-1 flex min-h-0 min-w-0 flex-col items-center gap-2.5 overflow-hidden [background:var(--st-stage)] p-3.5 lg:order-3 [&>*]:shrink-0 ${M_PREVIEW}`}>
        <StageHint text={L("اضغط أي عنصر بالفيديو لتعديله")} tag={`${mmss(t)} / ${mmss(seconds)}`} />
        <div className="flex min-h-0 w-full items-center justify-center" style={{ flex: "1 1 0", containerType: "size" }}>
          <div ref={box} dir="ltr" className="relative shrink-0 overflow-hidden rounded-3xl border-2 border-[#C9A45C] bg-black shadow-[0_18px_45px_rgba(0,0,0,.65)]" style={{ width: `min(${tall ? 330 : 520}px, 100cqw, calc(100cqh * ${w / h}))`, aspectRatio: `${w} / ${h}` }}>
            {data.voiceUrl && <audio ref={voiceA} src={data.voiceUrl} preload="auto" />}
            {data.voiceUrl && data.musicUrl && <audio ref={musicA} src={data.musicUrl} preload="auto" />}
            <video ref={video} src={data.srcUrl} muted={!!data.voiceUrl} playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
            {data.mineUrls && Object.keys(data.mineUrls).length > 0 && <ClipOverlay t={t} playing={playing} clips={(data.mine ?? []).filter((m) => data.mineUrls?.[m.id]).map((m) => ({ ...mineNow(m), url: data.mineUrls![m.id], off: mineOff.includes(m.id) }) as LiveClip)} />}
            {srcBack && <iframe key={`b${rev}`} ref={iframeBack} title={L("عناصر الخلف")} sandbox="allow-scripts" srcDoc={srcBack} className="absolute left-0 top-0 border-0" style={{ width: PW, height: PH, transform: `scale(${cw ? cw / PW : 0.3})`, transformOrigin: "0 0", background: "transparent", pointerEvents: pick && pickBack ? "auto" : "none" }} />}
            {srcBack && data.matteUrl && <video ref={matteV} src={data.matteUrl} muted playsInline preload="auto" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
            {srcDoc && <iframe key={`r${rev}`} ref={iframe} title={L("معاينة مباشرة")} sandbox="allow-scripts" srcDoc={srcDoc} className="absolute left-0 top-0 border-0" style={{ width: PW, height: PH, transform: `scale(${cw ? cw / PW : 0.3})`, transformOrigin: "0 0", background: "transparent", pointerEvents: pick && !(srcBack && pickBack) ? "auto" : "none" }} />}
            {logo && <img src={logo.url} alt="" className="pointer-events-none absolute z-[5] h-auto object-contain" style={{ left: `${logo.box.x * 100}%`, top: `${logo.box.y * 100}%`, width: `${logo.box.w * 100}%`, transform: "translate(-50%, -50%)" }} />}
            {logo && tab === "logo" && !pick && <LogoDrag box={logo.box} onChange={(b) => { setLogo((p) => (p ? { ...p, box: b } : p)); setDirty(true); }} />}
            {!playing && !pick && tab !== "logo" && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[54px] text-white/85 drop-shadow">▶</span>}
          </div>
        </div>
        <div className="flex w-full max-w-md items-center gap-3" dir="ltr">
          <button type="button" onClick={toggle} className="rounded-lg bg-[var(--st-gold)] px-3 py-1.5 text-[14px] font-bold text-[var(--st-bg)]">{playing ? "⏸" : "▶"}</button>
          <input type="range" min={0} max={seconds} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-0 flex-1 accent-[#C9A45C]" aria-label={L("موضع الفيديو")} />
          <span className="w-[86px] text-end text-[12px] tabular-nums text-[var(--st-muted)]">{mmss(t)} / {mmss(seconds)}</span>
        </div>
        <p className="text-[11px] text-[var(--st-muted)]">{L("المعاينة تقريبية؛ الفيديو المصدَّر هو المرجع. التعديل على المقطع الظاهر الآن.")}</p>
        {!canExport && !busy && <p className="rounded-lg bg-[var(--st-on-bg)] px-3 py-1.5 text-center text-[12px] font-bold text-[var(--st-gold)]">{hasAsk && balance < data.editCost ? L("رصيدك ما يكفي لطلب الذكاء.") : L("زر التصدير يتفعل بعد ما تغيّر شي: نص، لون، عنصر أو كلمة بالترجمة.")}</p>}
      </div>

      <MobileBar propsOn={ms === "props"} onProps={() => setMS(ms === "props" ? null : "props")} />
      <div className={`order-3 flex min-w-0 flex-col gap-2.5 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 text-[var(--st-text)] lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:border-l ${mSheet(ms === "panel")}`}>
        <SheetHead title={L(GROUPS[group][1])} onClose={() => setMS(null)} />
        <h3 className="mb-1 text-[14px] font-black text-[var(--st-gold)]">{L(GROUPS[group][1])}</h3>
        <SubTabs items={groupTabs} value={tab} onChange={(v) => { setTab(v); if (v !== "els") setPick(false); }} />

        {tab === "els" && <div className="flex flex-col gap-3">
          <button type="button" onClick={() => { video.current?.pause(); setPick((x) => !x); if (pick) setSelEl(null); }} className={`btn px-4 py-2.5 text-[15px] ${pick ? "btn-gold" : "btn-outline"}`}>{pick ? `✅ ${L("خلصت التحريك")}` : `🖐️ ${L("اختر وحرّك عنصر")}`}</button>
          {srcBack && <div className="flex gap-2">{([[false, "عناصر الأمام"], [true, "عناصر الخلف (ورا المتحدث)"]] as const).map(([b, name]) => <button key={name} type="button" aria-pressed={pickBack === b} onClick={() => { setPickBack(b); setSelEl(null); }} className={`rounded-lg border px-3 py-1.5 text-[13px] ${pickBack === b ? "border-gold-500 bg-gold-500/10 font-semibold" : "border-line bg-white"}`}>{L(name)}</button>)}</div>}
          <p className="text-[13px] text-subtle">{L("وقّف الفيديو عند العنصر، فعّل الزر، ثم اضغط العنصر بالمعاينة واسحبه لمكانه. اضغط مرة ثانية داخله لاختيار جزء منه.")}</p>
          {hidden.length > 0 && <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold">{L("عناصر محذوفة بهذا المقطع")}</span>{hidden.map(([sel], n) => <button key={sel} type="button" className="rounded-lg border border-line bg-white px-3 py-1.5 text-start text-[13px]" onClick={() => { setEls((p) => { const c = { ...(p[idx] ?? {}) }; delete c[sel]; return { ...p, [idx]: c }; }); setDirty(true); }}>↩️ {L("رجّع العنصر")} {n + 1}</button>)}</div>}
        </div>}

        {tab === "add" && page && <div className="flex flex-col gap-3">
          <p className="text-[12px] text-subtle">{L("وقّف الفيديو عند اللحظة اللي بدك، اكتب النص واضغط أضف. يطلع على المقطع الظاهر الآن.")}</p>
          {libPage && <div className="grid grid-cols-2 gap-1.5 text-[12px]">{([["card", "🃏 بطاقة"], ["accent", "🟨 بطاقة ملوّنة"], ["dark", "⬛ بطاقة غامقة"], ["title", "🔠 عنوان كبير"], ["num", "🔢 رقم كبير"], ["tag", "🏷️ شارة"], ["lower", "🪪 شريط اسم"], ["quote", "❝ اقتباس"], ["cta", "📣 بطاقة ختام"], ["icon", "✨ أيقونة متحركة"]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={nKind === k} onClick={() => setNKind(k)} className={`rounded-lg border px-2 py-1.5 text-start ${nKind === k ? "border-gold-500 bg-gold-500/10 font-bold" : "border-line"}`}>{L(n)}</button>)}</div>}
          <textarea value={nText} onChange={(e) => setNText(e.target.value)} maxLength={120} rows={2} className="field" placeholder={L(nKind === "num" ? "مثال: 70%" : nKind === "lower" ? "مثال: د. صالح العجمي" : nKind === "cta" ? "مثال: سجّل الآن" : "مثال: سجّل الآن 👇")} />
          {libPage && ["card", "accent", "dark", "num", "lower", "cta"].includes(nKind) && <input value={nSub} onChange={(e) => setNSub(e.target.value)} maxLength={120} className="field" placeholder={L(nKind === "lower" ? "السطر الثاني: الصفة (مثال: مدرب معتمد)" : nKind === "cta" ? "فوقه: مثال واتساب 67778416 أو www.shaheen-kw.com" : nKind === "num" ? "تحته: مثال من الناس" : "سطر صغير ثاني (اختياري)")} />}
          {libPage && ["card", "accent", "dark", "tag", "icon"].includes(nKind) && <label className="flex items-center gap-2 text-[12px]">{L(nKind === "icon" ? "الأيقونة:" : "أيقونة متحركة (اختياري):")}<select value={nIcon} onChange={(e) => setNIcon(e.target.value)} className="min-w-0 flex-1 rounded border border-line bg-white px-1.5 py-1 text-[#111]" dir="ltr"><option value="">{nKind === "icon" ? "—" : L("بدون")}</option>{LOTTIE_IDS.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}
          {!libPage && <p className="text-[11px] text-subtle">{L("هذا الفيديو معمول قبل مكتبة القطع، فالبطاقة تطلع بالشكل البسيط.")}</p>}
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">{L("الحجم:")}{([["s", "صغير"], ["m", "وسط"], ["l", "كبير"]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={nSize === k} onClick={() => setNSize(k)} className={`rounded-lg border px-2.5 py-1 ${nSize === k ? "border-gold-500 bg-gold-500/10 font-bold" : "border-line"}`}>{L(n)}</button>)}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">{L("اللون:")}{ADD_COLORS.map(([bg, fg, n], j) => <button key={bg} type="button" aria-pressed={nCol === j} onClick={() => setNCol(j)} title={L(n)} className={`h-7 w-7 rounded-full border-2 text-[10px] font-black ${nCol === j ? "border-[var(--st-gold)]" : "border-line"}`} style={{ background: bg, color: fg }}>أ</button>)}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">{L("المكان:")}{([[15, "فوق"], [50, "وسط"], [72, "تحت"]] as const).map(([y, n]) => <button key={y} type="button" aria-pressed={nY === y} onClick={() => setNY(y)} className={`rounded-lg border px-2.5 py-1 ${nY === y ? "border-gold-500 bg-gold-500/10 font-bold" : "border-line"}`}>{L(n)}</button>)}</div>
          <label className="flex items-center gap-2 text-[12px]">{L("المدة:")} <input type="range" min={1} max={8} step={0.5} value={nLen} onChange={(e) => setNLen(Number(e.target.value))} className="flex-1 accent-[#C9A45C]" /> <span dir="ltr">{nLen}s</span></label>
          <button type="button" disabled={!nText.trim()} onClick={addCard} className="btn btn-gold self-start px-4 py-2 text-[14px] disabled:opacity-50">➕ {L("أضف عند")} {mmss(t)}</button>
          {(adds[idx] ?? []).length > 0 && <div className="flex flex-col gap-2 border-t border-line pt-3">
            <span className="text-[13px] font-semibold">{L("نصوصك بهذا المقطع")}</span>
            {(adds[idx] ?? []).map((a, j) => <div key={j} className="flex flex-col gap-1.5 rounded-lg border border-line bg-white p-2 text-[12px] text-[#111]">
              <input value={a.text} maxLength={120} onChange={(e) => { const v = e.target.value; setAdd(j, (x) => ({ ...x, text: v })); }} className="rounded border border-line px-2 py-1 text-[13px]" />
              <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
                <button type="button" onClick={() => seek(page.a + a.s)} className="font-mono">{mmss(page.a + a.s)}–{mmss(page.a + a.e)}</button>
                <button type="button" title={L("أبكر")} onClick={() => setAdd(j, (x) => { const d = Math.min(0.5, x.s); return { ...x, s: +(x.s - d).toFixed(2), e: +(x.e - d).toFixed(2) }; })} className="rounded border border-line px-1.5">⏪</button>
                <button type="button" title={L("أتأخر")} onClick={() => setAdd(j, (x) => { const d = Math.min(0.5, page.b - page.a - x.e); return { ...x, s: +(x.s + d).toFixed(2), e: +(x.e + d).toFixed(2) }; })} className="rounded border border-line px-1.5">⏩</button>
                <button type="button" title={L("أقصر")} onClick={() => setAdd(j, (x) => ({ ...x, e: +Math.max(x.s + 0.5, x.e - 0.5).toFixed(2) }))} className="rounded border border-line px-1.5">➖</button>
                <button type="button" title={L("أطول")} onClick={() => setAdd(j, (x) => ({ ...x, e: +Math.min(page.b - page.a, x.e + 0.5).toFixed(2) }))} className="rounded border border-line px-1.5">➕</button>
                <button type="button" title={L("لفوق")} onClick={() => setAdd(j, (x) => ({ ...x, y: Math.max(5, x.y - 5) }))} className="rounded border border-line px-1.5">⬆</button>
                <button type="button" title={L("لتحت")} onClick={() => setAdd(j, (x) => ({ ...x, y: Math.min(90, x.y + 5) }))} className="rounded border border-line px-1.5">⬇</button>
                <button type="button" title={L("امسح")} onClick={() => setAdd(j, () => null)} className="rounded px-1.5 text-red-700">🗑</button>
              </div>
            </div>)}
          </div>}
        </div>}

        {tab === "logo" && <div className="flex flex-col gap-3">
          <p className="text-[12px] text-subtle">{L("الشعار يطلع على الفيديو كله. اسحبه بالمعاينة لمكانه، واسحب الدائرة الصفرا لتكبيره.")}</p>
          {logo && <img src={logo.url} alt={L("الشعار")} className="h-14 max-w-[140px] self-start rounded-lg bg-white object-contain p-1" />}
          <label className={`btn btn-outline cursor-pointer self-start px-4 py-2 text-[14px] ${logoBusy ? "opacity-60" : ""}`}>{logoBusy ? L("يرفع…") : logo ? L("تغيير الشعار") : `⬆️ ${L("ارفع شعارك")}`}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={logoBusy} onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {data.brandLogo && data.brandLogo.path !== logo?.path && <button type="button" className="btn btn-outline self-start px-4 py-2 text-[14px]" onClick={() => { setLogo({ path: data.brandLogo!.path, url: data.brandLogo!.url, box: logo?.box ?? DEFAULT_LOGO_BOX }); setDirty(true); }}>🏷️ {L("استعمل شعار هويتي")}</button>}
          {logo && <LogoSize box={logo.box} onChange={(b) => { setLogo({ ...logo, box: b }); setDirty(true); }} />}
          {logo && <div className="flex flex-wrap gap-1.5 text-[12px]">{([[0.85, 0.09, "فوق يمين"], [0.15, 0.09, "فوق يسار"], [0.85, 0.91, "تحت يمين"], [0.15, 0.91, "تحت يسار"]] as const).map(([x, y, n]) => <button key={n} type="button" onClick={() => { setLogo({ ...logo, box: { ...logo.box, x, y } }); setDirty(true); }} className="rounded-lg border border-line px-2.5 py-1">{L(n)}</button>)}</div>}
          {logo && <button type="button" className="self-start text-[14px] text-red-700 underline" onClick={() => { setLogo(null); setDirty(true); }}>{L("إزالة الشعار")}</button>}
          <p className="text-[11px] text-subtle">{L("الأفضل صورة PNG بخلفية شفافة.")}</p>
        </div>}

        {tab === "texts" && <div className="flex flex-col gap-2.5">
          {fields.length === 0 && <p className="text-[14px] text-subtle">{L("ما في نصوص بهذا المقطع.")}</p>}
          {fields.map((f) => <label key={f.key} className="flex flex-col gap-1"><input className="field" value={texts[idx]?.[f.key] ?? f.value} maxLength={300} onChange={(e) => { const v = e.target.value; setTexts((p) => ({ ...p, [idx]: { ...(p[idx] ?? {}), [f.key]: v } })); setDirty(true); }} /></label>)}
          {fields.length > 0 && <p className="text-[12px] text-subtle">{L("هذي نصوص الغرافيكس بالمقطع الظاهر. كلام الترجمة يتعدّل من تبويب «الترجمة».")}</p>}
        </div>}

        {tab === "colors" && <div className="flex flex-col gap-3">
          <LookRow pageColors={colors} onApply={(m) => { setHex((p) => ({ ...p, ...m })); setDirty(true); }} />
          <div className="grid grid-cols-2 gap-2.5">{colors.map((c) => <label key={c} className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-[13px]"><span className="font-semibold">{L("لون")}</span><span className="relative flex h-10 items-center justify-center rounded-xl border border-line text-[11px] font-bold" dir="ltr" style={{ background: hex[c] ?? c, color: "#fff", textShadow: "0 1px 2px rgba(0,0,0,.6)" }}>{(hex[c] ?? c).toUpperCase()}<input type="color" value={hex[c] ?? c} onChange={(e) => { const v = e.target.value; setHex((p) => ({ ...p, [c]: v })); setDirty(true); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={L("لون")} /></span><HexBox value={hex[c] ?? c} onChange={(v) => { setHex((p) => ({ ...p, [c]: v })); setDirty(true); }} /></label>)}</div>
          <p className="text-[12px] text-subtle">{L("تغيير اللون يطبّق على كل مقاطع الفيديو.")}</p>
          {Object.keys(hex).length > 0 && <button type="button" className="btn btn-outline self-start px-3 py-1.5 text-[14px]" onClick={() => setHex({})}>↩️ {L("رجّع الألوان الأصلية")}</button>}
        </div>}

        {tab === "caps" && <div className="flex flex-col gap-3">
          <label className="flex items-center gap-3"><input type="checkbox" checked={captions} onChange={(e) => { setCaptions(e.target.checked); setDirty(true); }} className="h-5 w-5" /><span className="text-[15px]">{L("ترجمة كلمة كلمة")}</span></label>
          {captions && <>
            <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">{L("شكل الترجمة")}</span><select value={capSkin} onChange={(e) => { setCapSkin(e.target.value); setDirty(true); }} className="rounded-lg border border-line bg-white px-2 py-1.5 text-[#111]">{!capSkin && <option value="">{L("مثل ما طلع")}</option>}{CAP_SKINS.map(([k, n]) => <option key={k} value={k}>{L(n)}</option>)}</select></label>
            <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">{L("خط الترجمة")}</span><select value={capFont} onChange={(e) => { setCapFont(e.target.value); setDirty(true); }} className="rounded-lg border border-line bg-white px-2 py-1.5 text-[#111]"><option value="">{L("خط المونتاج نفسه")}</option>{FONT_LIBRARY.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
            <p className="text-[12px] text-subtle">{L("الشكل والخط الجديد يطلعوا بالفيديو بعد التصدير (المعاينة هنا بالشكل البسيط).")}</p>
            <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">{L("ثبّت آخر لقطة ⏸️")}</span><select value={hold ?? data.hold ?? 0} onChange={(e) => { setHold(Number(e.target.value)); setDirty(true); }} className="rounded-lg border border-line bg-white px-2 py-1.5 text-[#111]"><option value={0}>{L("لا")}</option><option value={2}>{L("ثانيتين")}</option><option value={3}>{L("3 ثواني")}</option><option value={5}>{L("5 ثواني")}</option></select><span className="text-[11px] text-subtle">{L("آخر صورة (بطاقة الختام ورقمك) تبقى على الشاشة بعد ما تخلص كلامك.")}</span></label>
            <p className="text-[13px] text-subtle">{L("صحّح أي كلمة غلط فيها التفريغ (اسم، آية، مصطلح). امسح الكلمة عشان ما تطلع. التوقيت ما يتغير.")}</p>
            <div className="flex flex-wrap gap-1.5" dir="rtl">{capWords.map(({ w: x, i }) => { const v = wordEdits[i] ?? x.t; return <input key={i} value={v} maxLength={40} onFocus={() => seek(Math.max(0, x.s - 0.2))} onChange={(e) => { const nv = e.target.value; setWordEdits((p) => ({ ...p, [i]: nv })); setDirty(true); }} className={`rounded-lg border px-2 py-1 text-center text-[14px] ${FX_FILLER.test(v.trim()) || !v.trim() ? "border-dashed border-line text-subtle line-through" : "border-line bg-white"}`} style={{ width: `${Math.max(3, v.length + 2)}ch` }} />; })}</div>
          </>}
        </div>}

        {tab === "sound" && <div className="flex flex-col gap-4">
          {!data.sound ? <p className="text-[13px] text-subtle">{L("هذا المونتاج ما فيه مؤثرات صوتية ولا موسيقى تتعدّل.")}</p> : <>
            {data.sound.sfx && <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("المؤثرات الصوتية")}: {gSfx === 0 ? L("مطفية") : `${Math.round(gSfx * 100)}%`}</span><input type="range" min={0} max={2} step={0.1} value={gSfx} onChange={(e) => { setGSfx(Number(e.target.value)); setDirty(true); }} /></label>}
            {data.sound.music && <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("الموسيقى")}: {gMusic === 0 ? L("مطفية") : `${Math.round(gMusic * 100)}%`}</span><input type="range" min={0} max={2} step={0.1} value={gMusic} onChange={(e) => { setGMusic(Number(e.target.value)); setDirty(true); }} /></label>}
            <p className="text-[12px] text-subtle">{L("100% هو المستوى اللي طلع به المونتاج. صوتك ما يتغير. التغيير تسمعه بعد التصدير (المعاينة هنا بالمستوى القديم).")}</p>
          </>}
          {data.sound && sfx && <div className="flex flex-col gap-2 border-t border-line pt-3">
            <span className="text-[14px] font-semibold">{L("كل المؤثرات الصوتية")} ({sfx.length})</span>
            <p className="text-[12px] text-subtle">{L("اسمع أي صوت ▶، امسحه 🗑، أو انقل الفيديو للحظة اللي بدك وأضف صوت من المكتبة. التغيير يطلع بالتصدير.")}</p>
            <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto">
              {[...sfx].map((x, i) => ({ x, i })).sort((p, q2) => p.x.t - q2.x.t).map(({ x, i }) => <div key={`${i}-${x.t}`} className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1.5 text-[13px]">
                <button type="button" onClick={() => seek(Math.max(0, x.t - 0.5))} className="font-mono text-[12px] text-subtle" title={L("روح لهاللحظة")}>{mmss(x.t)}</button>
                <span className="min-w-0 flex-1 truncate">{(x.f && names.get(x.f)) || x.f?.replace(/^.*\//, "").replace(/\.mp3$/, "") || x.k}</span>
                <button type="button" onClick={() => play1(sfxUrl(x))} className="rounded px-1.5 hover:bg-surface" title={L("اسمع")}>▶</button>
                <button type="button" onClick={() => { setSfx((p) => (p ?? []).filter((_, j) => j !== i)); setDirty(true); }} className="rounded px-1.5 text-red-700 hover:bg-red-50" title={L("امسح")}>🗑</button>
              </div>)}
              {!sfx.length && <p className="text-[12px] text-subtle">{L("ما في مؤثرات. أضف من تحت.")}</p>}
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-line p-2.5">
              <span className="text-[13px] font-semibold">{L("➕ أضف صوت عند")} {mmss(t)}</span>
              {!cat ? <button type="button" className="btn btn-outline self-start px-3 py-1.5 text-[13px]" onClick={() => fetch("/sfx/catalog.json").then((r) => r.json()).then((j) => setCat(j as Cat)).catch(() => {})}>{L("افتح مكتبة الأصوات (5000+)")}</button> : <>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ابحث بالإنجليزي: whoosh، pop، click، impact، paper، rise…")} className="rounded-lg border border-line px-2 py-1.5 text-[13px]" dir="ltr" />
                <label className="flex items-center gap-2 text-[12px]">{L("نمط أصوات الواجهة:")}<select value={pack} onChange={(e) => setPack(e.target.value)} className="rounded border border-line bg-white px-1.5 py-1">{cat.ui.packs.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
                <div className="flex max-h-[200px] flex-col gap-1 overflow-y-auto">
                  {[...cat.kit.map((x) => ({ f: x.f, n: x.n, c: x.c })), ...cat.ui.cues.map((c) => ({ f: `ui/${pack}/${c.cue}.mp3`, n: `${c.n} (${pack})`, c: c.c }))].filter((x) => !q.trim() || `${x.n} ${x.c} ${x.f}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 80).map((x) => <div key={x.f} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[13px] ${pickF === x.f ? "bg-navy-50 ring-1 ring-navy-300" : "hover:bg-surface"}`}>
                    <button type="button" onClick={() => { setPickF(x.f); play1(`/sfx/${x.f}`); }} className="min-w-0 flex-1 truncate text-start" dir="ltr">{x.n}</button>
                    <button type="button" onClick={() => play1(`/sfx/${x.f}`)} className="px-1">▶</button>
                  </div>)}
                </div>
                <button type="button" disabled={!pickF} className="btn btn-primary self-start px-4 py-1.5 text-[13px] disabled:opacity-50" onClick={() => { if (!pickF) return; setSfx((p) => [...(p ?? []), { t: Math.round(t * 100) / 100, f: pickF, v: 0.3 }].slice(0, 60)); setDirty(true); }}>{L("أضف عند")} {mmss(t)}</button>
              </>}
            </div>
          </div>}
        </div>}

        {tab === "ask" && <div className="flex flex-col gap-2">
          <span className="text-[14px] font-semibold">{L("اطلب تعديل على المقطع الظاهر")} ({L("مقطع")} {idx + 1})</span>
          <textarea value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={3000} rows={4} className="field" placeholder={L("مثال: ضيف سهم ذهبي يأشّر على الرقم، وخل بطاقة الاقتباس أكبر وتدخل من اليمين.")} />
          <p className="text-[12px] text-subtle">{L("المصمم يعيد كتابة هذا المقطع حسب طلبك، فتحريكك للعناصر فيه يرجع لمكانه الأصلي. التكلفة")}: {data.editCost} {L("ريشة")}. {L("لا صور أو وجوه أشخاص حقيقيين ولا شعارات حقيقية.")}</p>
          {hasAsk && balance < data.editCost && <p className="text-[13px] text-red-700">{L("رصيدك ما يكفي.")}</p>}
        </div>}

        {err && <p className="text-[14px] text-red-400">{err}</p>}
        <p className="text-[11px] text-[var(--st-muted)]">{L("التصدير يطلع فيديو جديد بـ«أعمالي»، والمونتاج الأصلي يبقى كما هو.")}</p>
      </div>
      <aside className={`order-4 flex min-w-0 flex-col gap-3 border-[var(--st-line)] bg-[var(--st-panel)] p-3.5 text-[var(--st-text)] lg:min-h-0 lg:overflow-y-auto lg:border-r ${mSheet(ms === "props")}`}>
        <SheetHead title={L("خصائص العنصر المحدد")} onClose={() => setMS(null)} />
        <h3 className="text-[14px] font-black text-[var(--st-gold)] max-lg:hidden">{L("خصائص العنصر المحدد")}</h3>
        {picked?.row === "mine" && (() => { const m0 = data.mine?.find((x) => x.id === picked.id); if (!m0) return null; const m = mineNow(m0); const B = (on: boolean) => `rounded-lg border px-2 py-1 text-[12px] ${on ? "border-gold-500 bg-gold-500/10 font-bold" : "border-[var(--st-line)]"}`; return (
          <div className="flex flex-col gap-2 rounded-xl border border-[var(--st-line)] bg-[var(--st-card)] p-3 text-[var(--st-text)]">
            <p className="truncate text-[13px] font-semibold">🎞️ {m.note || L("مقطعك")}</p>
            <div className="flex flex-wrap gap-1">{([["side", "نافذة"], ["full", "ملء الشاشة"]] as const).map(([k, n]) => <button key={k} type="button" className={B(m.mode === k)} onClick={() => setMine1(m.id, { mode: k })}>{L(n)}</button>)}</div>
            {m.mode !== "full" && <>
              <span className="text-[11px] text-[var(--st-muted)]">{L("المكان")}</span>
              <div className="grid grid-cols-3 gap-1" dir="ltr">{["tl", "top", "tr", "left", "center", "right", "bl", "bottom", "br"].map((k) => <button key={k} type="button" className={B((m.pos || "right") === k)} onClick={() => setMine1(m.id, { pos: k })}>{({ tl: "↖", top: "↑", tr: "↗", left: "←", center: "●", right: "→", bl: "↙", bottom: "↓", br: "↘" } as Record<string, string>)[k]}</button>)}</div>
              <span className="text-[11px] text-[var(--st-muted)]">{L("الحجم")}</span>
              <div className="flex gap-1">{([["s", "صغير"], ["m", "وسط"], ["l", "كبير"]] as const).map(([k, n]) => <button key={k} type="button" className={B((m.size || "m") === k)} onClick={() => setMine1(m.id, { size: k })}>{L(n)}</button>)}</div>
              <span className="text-[11px] text-[var(--st-muted)]">{L("الحركة")}</span>
              <div className="flex flex-wrap gap-1">{([["slide", "تدخل وتثبت"], ["float", "تطفو"], ["orbit", "تدور حولك"]] as const).map(([k, n]) => <button key={k} type="button" className={B((m.motion || "slide") === k)} onClick={() => setMine1(m.id, { motion: k })}>{L(n)}</button>)}</div>
            </>}
            <button type="button" className="self-start text-[12px] text-red-400 underline" onClick={() => tlDelete("mine", m.id)}>{mineOff.includes(m.id) ? L("↩️ رجّعه") : L("🗑 شيله")}</button>
            <p className="text-[11px] text-[var(--st-muted)]">{L("التغيير يطلع بالفيديو بعد التصدير (ببلاش).")}</p>
          </div>); })()}
        {selEl ? (
          <div className="rounded-xl border border-[var(--st-line)] bg-[var(--st-card)] p-3">
            <p className="truncate text-[14px] font-semibold text-[var(--st-text)]">{selEl.text || L("عنصر مرسوم")}</p>
            {(selEl.keys ?? []).length > 0 && <div className="mt-2 flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-[var(--st-muted)]">✏️ {L("النص المكتوب")}</span>
              {fields.filter((f) => selEl.keys!.includes(f.key)).map((f) => <input key={f.key} className="field !py-1.5 text-[14px]" value={texts[idx]?.[f.key] ?? f.value} maxLength={300} onChange={(e) => { const v = e.target.value; setTexts((p) => ({ ...p, [idx]: { ...(p[idx] ?? {}), [f.key]: v } })); setDirty(true); }} />)}
            </div>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline px-3 py-1.5 text-[14px]" onClick={() => setEl((e) => ({ ...e, hide: false, s: Math.min(3, Math.round((e.s + 0.1) * 100) / 100) }))}>➕ {L("كبّر")}</button>
              <button type="button" className="btn btn-outline px-3 py-1.5 text-[14px]" onClick={() => setEl((e) => ({ ...e, hide: false, s: Math.max(0.3, Math.round((e.s - 0.1) * 100) / 100) }))}>➖ {L("صغّر")}</button>
              <button type="button" className="btn btn-outline px-3 py-1.5 text-[14px] text-red-700" onClick={() => setEl((e) => ({ ...e, hide: true }))}>🗑️ {L("احذف")}</button>
              <button type="button" className="btn btn-outline px-3 py-1.5 text-[14px]" onClick={() => setEl(() => null)}>↩️ {L("رجّعه مثل ما كان")}</button>
            </div>
            {cur && !cur.hide && <p className="mt-2 text-[12px] text-subtle" dir="ltr">{Math.round(cur.s * 100)}%</p>}
          </div>
        ) : <p className="text-[12px] leading-6 text-[var(--st-muted)]">{L("من تبويب «العناصر» فعّل التحريك، ثم اضغط أي عنصر بالمعاينة لتكبّره أو تصغّره أو تحذفه.")}</p>}
        {pages.length > 1 && <div className="mt-1 flex flex-col gap-1.5 border-t border-[var(--st-line)] pt-3"><span className="text-[12px] font-bold text-[var(--st-muted)]">{L("المقاطع")}</span><div className="flex flex-wrap gap-1.5">{pages.map((p, i) => <button key={i} type="button" onClick={() => seek(p.a + 0.05)} className={`rounded-lg border px-2.5 py-1 text-[12px] ${i === idx ? "border-[var(--st-on-b)] bg-[var(--st-on-bg)] font-semibold text-[var(--st-gold)]" : "border-[var(--st-line)] text-[var(--st-muted)]"}`}>{L("مقطع")} {i + 1} · <span dir="ltr">{mmss(p.a)}</span></button>)}</div></div>}
        <details className="mt-auto rounded-xl border border-[var(--st-line)] p-2"><summary className="cursor-pointer text-[12.5px] font-bold">📐 {L("صدّر بمقاس أو جودة ثانية (ببلاش)")}</summary><div className="mt-2"><ExportPanel jobId={jobId} seconds={data.seconds ?? 0} /></div></details><div className="mt-2"><IgPublish jobId={jobId} /></div>
      </aside>
    </div>
    <TimelineCard open={mTl} onOpen={() => setMTl(true)} onClose={() => setMTl(false)} t={t} total={seconds} onSeek={seek}><FxTimeline total={seconds} t={t} playing={playing} onToggle={toggle} onSeek={seek} rows={tlRows} picked={picked} onPick={tlPick} onMove={tlMove} onDelete={tlDelete} onPlayItem={(_, id) => { const x = sfx?.[Number(id)]; if (x) play1(sfxUrl(x)); }} /></TimelineCard>
    <MSpacer /></div></EditorFrame>
  );
}
