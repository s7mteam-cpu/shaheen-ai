"use client";
import { L, LT } from "@/lib/i18n/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyEdits, applyEls, applyFont, applyLogo, applyPhotoPos, applyPostAdds, currentFont, extractColors, extractTexts, injectShots, type PostAdd } from "@/lib/htmlKit";
import { withClock } from "@/lib/gemClock";
import { fontCssFor } from "@/lib/iframeFonts";
import { LogoDrag, LogoSize, type LogoBox } from "@/components/app/LogoDrag";
import { LogoCropper } from "@/components/app/LogoCropper";
import { uploadImage } from "@/components/app/DesignStart";
import { FontPicker } from "./FontPicker";
import { PhotoCropper } from "./PhotoCropper";
import { brandLooks } from "@/design/brandVariants";
import { LookCard } from "./LookCard";
import { lum, mix } from "@/design/spec";
import { RetentionNote } from "@/components/app/RetentionNote";
import { IgPublish } from "@/components/app/Instagram";

type El = { hide?: boolean; s: number; x: number; y: number; f?: string };
export type PostData = {
  status: "done"; title: string; aspect: string; editCost: number; slides: number; htmlUrl: string; pdfUrl?: string; photoUrl?: string; savesLeft: number; bgSlides?: number; photoCost?: number; photoBack?: { photo: boolean; bg: boolean[]; ph?: boolean[] }; slidePics?: ("ph" | "bg" | "")[]; bgUrls?: string[]; phUrls?: string[];
  images: { url: string; download: string }[];
  edits: { texts: Record<string, string>; hex: Record<string, string>; font: string | null; els: ({ sel: string } & El)[]; adds?: PostAdd[]; photoPos?: { x: number; y: number } | null } | null;
  logo: { path: string; url: string; box: LogoBox; per?: Record<string, LogoBox & { off?: boolean }> } | null;
};
/** the page is laid out in these CSS sizes and drawn at full resolution by the video worker (same rule as worker/postflow.mjs → cssSize) */
const CSS_SIZE: Record<string, [number, number]> = { "4:5": [432, 540], "1:1": [540, 540], "9:16": [432, 768], "16:9": [960, 540], card: [960, 548], a4: [794, 1123] };
/** a still post never needs code: scripts and inline handlers are dropped before the page is shown (the worker does the same before drawing) */
const noScripts = (h: string) => h.replace(/<script\b[\s\S]*?<\/script\s*>/gi, "").replace(/<script\b[^>]*>/gi, "").replace(/\son[a-z]{3,20}\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/javascript\s*:/gi, "");
const slideCss = (i: number, W: number, H: number) => `<style>html,body{margin:0!important;padding:0!important;width:${W}px!important;height:${H}px!important;overflow:hidden!important;background:#fff}section.slide:not([data-slide="${i}"]){display:none!important}section.slide[data-slide="${i}"]{position:fixed!important;left:0!important;top:0!important;width:${W}px!important;height:${H}px!important;margin:0!important}*,*::before,*::after{animation:none!important;transition:none!important}</style>`;
/** what a colour is used for, in the customer's words, read from the name the design gave it in :root (--bg, --accent, --text…) */
const COLOR_NAMES: [RegExp, string, string][] = [
  [/shadow/, "الظل", "Shadow"], [/line|border|stroke|divider/, "الخطوط والحدود", "Lines and borders"], [/card|panel|box|bubble/, "لون البطاقات", "Cards"],
  [/(bg|background|surface|base|paper)[-_]?(2|alt|soft|light|dark|deep|sec)/, "الخلفية الثانية", "Second background"], [/bg|background|surface|base|paper/, "الخلفية", "Background"],
  [/(text|ink|fg|title|heading|font)[-_]?(2|soft|muted|light|sub|sec)|muted|subtle/, "لون النص الخفيف", "Soft text"], [/text|ink|fg|title|heading|font/, "لون النص", "Text"],
  [/accent|highlight|cta|pop|gold/, "اللون المميّز", "Accent"], [/primary|main|brand/, "اللون الأساسي", "Main colour"], [/second/, "اللون الثانوي", "Second colour"],
  [/dark|deep|night/, "اللون الغامق", "Dark"], [/light|cream|white|pale/, "اللون الفاتح", "Light"],
];
function colorLabels(html: string, colors: string[]): Record<string, [string, string]> {
  const names = new Map<string, string>();
  for (const m of html.matchAll(/--([a-z0-9_-]{1,30})\s*:\s*(#[0-9a-f]{6})\b/gi)) if (!names.has(m[2].toLowerCase())) names.set(m[2].toLowerCase(), m[1].toLowerCase());
  const used = new Map<string, number>(); const out: Record<string, [string, string]> = {};
  colors.forEach((c, i) => {
    const v = names.get(c) ?? "";
    const hit = v ? COLOR_NAMES.find(([re]) => re.test(v)) : undefined;
    const [ar, en] = hit ? [hit[1], hit[2]] : [`لون ${i + 1}`, `Colour ${i + 1}`];
    const k = (used.get(ar) ?? 0) + 1; used.set(ar, k);
    out[c] = k > 1 ? [`${ar} ${k}`, `${en} ${k}`] : [ar, en];
  });
  return out;
}
const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="text-[15px] font-bold text-navy-900">{children}</h3>;

/** «استوديو البوست المبتكر»: edit the texts, colours and font, put / move the logo, move / resize / hide any element by hand. Saving is free: the same design is drawn again. */
export function PostStudio({ jobId, data, balance, onQueued, onNew, brandColors = [], working = null, flash = "" }: { working?: string | null; flash?: string; brandColors?: string[]; jobId: string; data: PostData; balance: number; onQueued: (job: string, kind?: string) => void; onNew: () => void }) {
  const [PW, PH] = CSS_SIZE[data.aspect] ?? CSS_SIZE["4:5"];
  const iframe = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(0);
  const [raw, setRaw] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [hex, setHex] = useState<Record<string, string>>({});
  const [font, setFont] = useState("Cairo");
  const [els, setEls] = useState<Record<string, El>>({});
  const [adds, setAdds] = useState<PostAdd[]>([]);
  const [photoPos, setPhotoPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [addSel, setAddSel] = useState<string | null>(null);
  const [logo, setLogo] = useState<{ path: string; url: string; box: LogoBox; per?: Record<string, LogoBox & { off?: boolean }> } | null>(data.logo);
  const [logoData, setLogoData] = useState<{ url: string; src: string } | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [slide, setSlide] = useState(1);
  const [pick, setPick] = useState(false);
  const [selEl, setSelEl] = useState<{ sel: string; text: string } | null>(null);
  const [doc, setDoc] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const [front, setFront] = useState(0); // the page on screen; a newer one loads behind it and takes its place when ready
  const [pages, setPages] = useState<{ rev: number; html: string }[]>([]);
  const [fontCss, setFontCss] = useState<Record<string, string>>({});
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoDesc, setPhotoDesc] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const touch = () => { setDirty(true); hist.current.skip = false; };
  // «↶ تراجع / ↷ إعادة»: every change in the studio is kept (up to 60 steps); «رجّع» puts back the last save or the design as it first came
  const hist = useRef<{ list: string[]; at: number; skip: boolean }>({ list: [], at: -1, skip: true });
  const [histRev, setHistRev] = useState(0);

  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setCw(el.clientWidth)); ro.observe(el); setCw(el.clientWidth); return () => ro.disconnect(); }, []);
  useEffect(() => {
    let dead = false;
    if (!data.htmlUrl) { setLoadErr(true); return; }
    fetch(data.htmlUrl).then((r) => (r.ok ? r.text() : Promise.reject())).then((x) => { if (!dead) setRaw(applyLogo(noScripts(x), null)); }).catch(() => { if (!dead) setLoadErr(true); });
    return () => { dead = true; };
  }, [data.htmlUrl]);
  const fields = useMemo(() => (raw ? extractTexts(raw, 200) : []), [raw]);
  // the texts of the slide on screen only (editing a text of another slide would change nothing you can see)
  const slideFields = useMemo(() => {
    if (!raw || data.slides <= 1) return fields;
    const starts = [...raw.matchAll(/<section\b[^>]*\bdata-slide\s*=\s*["']?(\d{1,2})/gi)].map((m) => ({ n: Number(m[1]), at: m.index ?? 0 })).sort((a, b) => a.at - b.at);
    const i = starts.findIndex((x) => x.n === slide);
    if (i < 0) return fields;
    const here = new Set(extractTexts(raw.slice(starts[i].at, starts[i + 1]?.at ?? raw.length), 200).map((f) => f.value));
    return fields.filter((f) => here.has(f.value));
  }, [raw, fields, slide, data.slides]);
  const colors = useMemo(() => (raw ? extractColors(raw) : []), [raw]);
  const colorName = useMemo(() => (raw ? colorLabels(raw, colors) : {}), [raw, colors]);
  // «ألوان هويتك»: 3 looks of the saved identity, mapped onto the colours this design uses (by the name the design gave each one, else by lightness)
  const variants = useMemo(() => brandLooks(brandColors), [brandColors]);
  const [lookOn, setLookOn] = useState<number | null>(null);
  const applyVariant = (v: { bg: string; ink: string; accent: string; soft: string }, idx: number, prim?: string) => {
    // the three looks must differ on the slide itself, and in a design the slide is painted with its MAIN colour:
    // 0 = the identity as saved (main colour is the surface), 1 = light (a pale tint of it is the surface), 2 = deep (a dark shade is the surface)
    const primary = prim ?? (idx === 1 ? mix(v.accent, "#FFFFFF", 0.88) : idx === 2 ? mix(v.bg, "#FFFFFF", 0.1) : v.accent);
    const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const role = (k: string) => colorName[k]?.[0] ?? "";
    // structural roles follow the identity; every other colour (an icon, a clock, a highlight, a tint) is "free": it keeps its own colour
    const structural = (ar: string) => /الظل|الخطوط|الثانية|البطاقات|^الخلفية|النص|الأساسي/.test(ar);
    const origBg = colors.find((k) => /^الخلفية$/.test(role(k)));
    const next: Record<string, string> = {};
    const free: string[] = [];
    for (const c of colors) {
      const ar = role(c);
      if (/الظل/.test(ar)) next[c] = c;
      else if (/الخطوط/.test(ar)) next[c] = mix(v.ink, v.bg, 0.82);
      else if (/الثانية|البطاقات/.test(ar)) next[c] = v.soft;
      else if (/^الخلفية/.test(ar)) next[c] = v.bg;
      else if (/النص الخفيف/.test(ar)) next[c] = mix(v.ink, v.bg, 0.35);
      else if (/النص/.test(ar)) next[c] = v.ink;
      else if (/الأساسي/.test(ar)) next[c] = primary;
      else if (!structural(ar) && origBg && c !== origBg && ratio(c, origBg) < 1.25) next[c] = v.bg; // was part of the background
      else { next[c] = c; free.push(c); }
    }
    // the guarantee: two colours that were told apart in the design (an icon on its card, a yellow number on the main colour, white text on a dark panel)
    // must still be told apart after the change. A free colour that would collide gets the clearest colour available.
    const partners = (f: string) => colors.filter((d) => d !== f && !/الظل|الخطوط/.test(role(d)) && ratio(f, d) >= 2);
    const pool = [...brandColors.filter((x) => /^#[0-9a-f]{6}$/i.test(x)), primary, v.accent, v.ink, v.bg, v.soft, "#FFFFFF", "#14161A"];
    for (let pass = 0; pass < 2; pass++) {
      for (const f of free) {
        const ps = partners(f);
        if (!ps.length) continue;
        const need = (d: string) => Math.min(ratio(f, d), 2.2);
        const worst = (x: string) => Math.min(...ps.map((d) => ratio(x, next[d]) - need(d)));
        if (worst(next[f]) >= -0.15) continue;
        // first keep the colour's own hue and only make it darker or lighter until it shows (a yellow stays yellow, a green stays green);
        // only if that is not enough, take the clearest colour of the identity
        const sameHue = [f, mix(f, "#000000", 0.2), mix(f, "#000000", 0.35), mix(f, "#000000", 0.5), mix(f, "#FFFFFF", 0.3), mix(f, "#FFFFFF", 0.5)];
        const ok = sameHue.find((x) => worst(x) >= -0.15);
        next[f] = ok ?? [...sameHue, ...pool].reduce((best, x) => (worst(x) > worst(best) + 0.05 ? x : best), next[f]);
      }
    }
    setHex(next); touch();
  };
  // start from the design as it was last saved (texts, colours, font, moved elements)
  useEffect(() => {
    if (!raw) return;
    const e = data.edits;
    setVals(Object.fromEntries(fields.map((f) => [f.key, typeof e?.texts?.[f.key] === "string" ? e.texts[f.key] : f.value])));
    setHex(Object.fromEntries(colors.map((c) => [c, /^#[0-9a-f]{6}$/i.test(String(e?.hex?.[c])) ? String(e!.hex[c]) : c])));
    setFont(e?.font || currentFont(raw));
    setEls(Object.fromEntries((e?.els ?? []).map((x) => [x.sel, { hide: x.hide, s: x.s ?? 1, x: x.x ?? 0, y: x.y ?? 0, ...((x as { f?: string }).f ? { f: (x as { f?: string }).f } : {}) }])));
    setAdds(Array.isArray(e?.adds) ? e!.adds! : []);
    setPhotoPos(e?.photoPos ? { x: e.photoPos.x, y: e.photoPos.y } : { x: 50, y: 50 });
    hist.current = { list: [], at: -1, skip: true };
  }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps
  const snapNow = () => JSON.stringify({ vals, hex, font, els, adds, logo, photoPos });
  useEffect(() => {
    if (raw === null) return;
    const h = hist.current, now = snapNow();
    if (h.list[h.at] === now) return;
    if (h.skip) { h.list = [now]; h.at = 0; setHistRev((x) => x + 1); return; } // still loading: this is the starting point
    h.list = [...h.list.slice(0, h.at + 1), now].slice(-60); h.at = h.list.length - 1; setHistRev((x) => x + 1);
  }, [vals, hex, font, els, adds, logo, photoPos]); // eslint-disable-line react-hooks/exhaustive-deps
  const goTo = (i: number) => {
    const h = hist.current; if (i < 0 || i >= h.list.length) return;
    const o = JSON.parse(h.list[i]); h.at = i;
    setVals(o.vals); setHex(o.hex); setFont(o.font); setEls(o.els); setAdds(o.adds); setLogo(o.logo); setPhotoPos(o.photoPos); setSelEl(null); setAddSel(null); touch(); setHistRev((x) => x + 1);
  };
  const canUndo = hist.current.at > 0, canRedo = hist.current.at < hist.current.list.length - 1;
  void histRev;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); goTo(hist.current.at + (e.shiftKey ? 1 : -1)); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); goTo(hist.current.at + 1); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const resetOriginal = () => {
    if (!raw) return;
    setVals(Object.fromEntries(fields.map((f) => [f.key, f.value]))); setHex(Object.fromEntries(colors.map((c) => [c, c]))); setFont(currentFont(raw));
    setEls({}); setAdds([]); setPhotoPos({ x: 50, y: 50 }); setSelEl(null); setAddSel(null); touch();
  };
  const elFonts = useMemo(() => [...new Set([...Object.values(els).map((e) => e.f), ...adds.map((a) => a.font)].filter((f): f is string => !!f && f !== font))], [els, adds, font]);
  useEffect(() => { let dead = false; for (const f of elFonts) if (!fontCss[f]) fontCssFor(f).then((css) => { if (!dead && css) setFontCss((p) => (p[f] === css ? p : { ...p, [f]: css })); }); return () => { dead = true; }; }, [elFonts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let dead = false; fontCssFor(font).then((css) => { if (!dead && css) setFontCss((p) => (p[font] === css ? p : { ...p, [font]: css })); }); return () => { dead = true; }; }, [font]);
  // the sealed preview cannot open a signed link, so it gets the logo picture itself (data:)
  useEffect(() => {
    if (!logo?.url || logo.url.startsWith("data:") || logoData?.url === logo.url) return;
    let dead = false;
    fetch(logo.url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(b); }))
      .then((d) => { if (!dead) setLogoData({ url: logo.url, src: d }); }).catch(() => {});
    return () => { dead = true; };
  }, [logo?.url, logoData?.url]);
  // on a design with several slides / sides the logo has its own place on each one (falls back to the shared place)
  const many = data.slides > 1;
  const lgHere = many ? logo?.per?.[String(slide)] : undefined;
  const logoBox: LogoBox = lgHere ? { x: lgHere.x, y: lgHere.y, w: lgHere.w } : logo?.box ?? { x: 0.14, y: 0.09, w: 0.18 };
  const logoOff = !!lgHere?.off;
  const setLogoBox = (b: LogoBox) => { setLogo((p) => (!p ? p : many ? { ...p, per: { ...(p.per ?? {}), [String(slide)]: { ...b, ...(p.per?.[String(slide)]?.off ? { off: true } : {}) } } } : { ...p, box: b })); touch(); };
  const logoSrc = logo ? (logo.url.startsWith("data:") ? logo.url : logoData?.url === logo.url ? logoData.src : "") : "";
  const elList = useMemo(() => Object.entries(els).filter(([, e]) => e.hide || e.s !== 1 || e.x !== 0 || e.y !== 0 || !!e.f).map(([sel, e]) => ({ sel, ...e })), [els]);

  // live page: every edit rebuilds it after a short pause
  // the design's picture is put into the preview only (the saved page keeps an empty mark)
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [slideShots, setSlideShots] = useState<Record<string, string>>({});
  const shotKey = JSON.stringify([data.bgUrls ?? [], data.phUrls ?? []]);
  useEffect(() => {
    let dead = false;
    const all = [...(data.bgUrls ?? []).map((u, i) => [`bg${i + 1}`, u]), ...(data.phUrls ?? []).map((u, i) => [`ph${i + 1}`, u])].filter(([, u]) => !!u);
    Promise.all(all.map(([k, u]) => fetch(u).then((r) => (r.ok ? r.blob() : Promise.reject())).then((bl) => new Promise<[string, string]>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok([k, String(fr.result)]); fr.onerror = no; fr.readAsDataURL(bl); })).catch(() => null)))
      .then((got) => { if (!dead) setSlideShots(Object.fromEntries(got.filter((x): x is [string, string] => !!x))); });
    return () => { dead = true; };
  }, [shotKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const photoUrl = data.photoUrl;
  useEffect(() => {
    if (!photoUrl) return;
    let dead = false;
    fetch(photoUrl).then((r) => (r.ok ? r.blob() : Promise.reject())).then((bl) => new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(bl); })).then((u) => { if (!dead) setPhotoData(u); }).catch(() => {});
    return () => { dead = true; };
  }, [photoUrl]);
  useEffect(() => {
    if (raw === null) return;
    const id = setTimeout(() => {
      try {
        let p = applyEdits(raw, { texts: vals, hex });
        p = applyFont(p, font);
        p = applyEls(p, elList);
        p = applyPostAdds(p, adds);
        p = applyPhotoPos(p, photoPos);
        p = applyLogo(p, logo && logoSrc && !logoOff ? { src: logoSrc, ...logoBox } : null);
        p = injectShots(p, photoData || Object.keys(slideShots).length ? { ...(photoData ? { photo: photoData } : {}), ...slideShots } : null);
        const extra = [font, ...elFonts].map((f) => (fontCss[f] ? `<style>${fontCss[f]}</style>` : "")).join("") + slideCss(slide, PW, PH);
        setDoc(/<\/head>/i.test(p) ? p.replace(/<\/head>/i, extra + "</head>") : extra + p); setRev((x) => x + 1);
      } catch { setError(L("تعذّر تطبيق التعديل")); }
    }, 180);
    return () => clearTimeout(id);
  }, [raw, vals, hex, font, logo, logoSrc, fontCss, elList, slide, PW, PH, photoData, elFonts, adds, photoPos, slideShots]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (doc) setPages((p) => [...p.filter((x) => x.rev === front), { rev, html: withClock(doc, 0, false, 1) }].slice(-2)); }, [doc, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = (r: number, el: HTMLIFrameElement | null) => { if (r === (front || pages[0]?.rev)) iframe.current = el ?? iframe.current; };
  const ready = (r: number, el: HTMLIFrameElement) => { if (r < front) return; iframe.current = el; setFront(r); setPages((p) => p.filter((x) => x.rev >= r)); setTimeout(() => sendPickRef.current(), 0); };

  // choosing and dragging an element inside the sealed preview
  const pickRef = useRef({ pick, els, sel: selEl?.sel ?? "" }); pickRef.current = { pick, els, sel: selEl?.sel ?? "" };
  const sendPick = useCallback(() => { const p = pickRef.current; iframe.current?.contentWindow?.postMessage({ type: "pick", on: p.pick, sel: p.sel, bases: Object.fromEntries(Object.entries(p.els).map(([k, e]) => [k, { x: e.x, y: e.y }])) }, "*"); }, []);
  const sendPickRef = useRef(sendPick); sendPickRef.current = sendPick;
  useEffect(() => { sendPick(); }, [pick, selEl?.sel, sendPick]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== iframe.current?.contentWindow) return;
      const m = (e.data ?? {}) as { type?: string; sel?: string; text?: string; x?: number; y?: number };
      if (!m || typeof m !== "object") return;
      if (m.type === "ready") { sendPick(); return; }
      if (m.type === "picked" && typeof m.sel === "string") { setSelEl({ sel: m.sel, text: String(m.text ?? "") }); return; }
      if (m.type === "moved" && typeof m.sel === "string") { const k = m.sel, x = Math.round(Number(m.x) || 0), y = Math.round(Number(m.y) || 0); setEls((p) => ({ ...p, [k]: { ...(p[k] ?? { s: 1 }), x, y } })); touch(); }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [sendPick]);
  const editEl = (fn: (e: El) => El) => { if (selEl) { setEls((p) => ({ ...p, [selEl.sel]: fn(p[selEl.sel] ?? { s: 1, x: 0, y: 0 }) })); touch(); } };

  async function uploadLogo(f: File) {
    setBusy(true); setError("");
    try { const u = await uploadImage(f); setLogo({ path: u.path, url: u.preview, box: logo?.box ?? { x: 0.14, y: 0.09, w: 0.18 }, per: logo?.per }); touch(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function post(body: Record<string, unknown>, kind = "save") {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/free-post", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.jobId) throw new Error(d.error || "تعذّر إرسال الطلب.");
      setDirty(false); setInstruction("");
      onQueued(String(d.jobId), kind);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذّر إرسال الطلب."); }
    finally { setBusy(false); }
  }
  const applyNow = () => ({ texts: vals, hex, font, els: elList, adds, photoPos, logo: logo ? { on: true, path: logo.path, box: logo.box, ...(logo.per ? { per: logo.per } : {}) } : { on: false } });
  const save = () => post({ from: jobId, apply: applyNow() }, "save");
  // the picture of the slide on screen: a picture inside the design (ph), a full background (bg), or the design's one photo (posts, and the cover of older carousels)
  const here = data.slidePics?.[slide - 1] ?? "";
  const target: { slot: "ph" | "bg" | "photo"; slide: number } | null = here === "ph" ? { slot: "ph", slide } : here === "bg" ? { slot: "bg", slide } : data.photoUrl && (data.slides === 1 || slide === 1) ? { slot: "photo", slide: 0 } : null;
  const photoSlide = target?.slide ?? 0;
  const canBack = !!target && (target.slot === "photo" ? data.photoBack?.photo : target.slot === "bg" ? data.photoBack?.bg?.[slide - 1] : data.photoBack?.ph?.[slide - 1]);
  const [upBusy, setUpBusy] = useState(false);
  async function ownPhoto(f: File) {
    setUpBusy(true); setError("");
    try { const u = await uploadImage(f); await post({ from: jobId, newPhoto: { upload: u.path, slide: photoSlide, slot: target?.slot }, apply: applyNow() }, "upload"); }
    catch (e) { setError(e instanceof Error ? e.message : "ما نجح رفع الصورة."); }
    finally { setUpBusy(false); }
  }
  const locked = busy || upBusy || !!working;
  const scale = cw ? cw / PW : 0.3;

  return (
    <div className="flex flex-col gap-5">
      {photoFile && <PhotoCropper file={photoFile} onCancel={() => setPhotoFile(null)} onDone={(f) => { setPhotoFile(null); ownPhoto(f); }} />}
      {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); uploadLogo(f); }} />}
      <div className={`grid grid-cols-1 gap-6 lg:items-start ${data.aspect === "16:9" || data.aspect === "card" ? "lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]"}`}>
        <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-20 lg:self-start">
          {data.slides > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={L("الشرائح")}>
              {Array.from({ length: data.slides }, (_, i) => <button key={i} type="button" aria-pressed={slide === i + 1} onClick={() => { setSlide(i + 1); setSelEl(null); }} className="chip">{LT(`شريحة ${i + 1}`, `Slide ${i + 1}`)}</button>)}
            </div>
          )}
          <div ref={box} dir="ltr" className="relative mx-auto w-full overflow-hidden rounded-2xl border border-line bg-white shadow-lg" style={{ aspectRatio: `${PW} / ${PH}` }}>
            {pages.length && !loadErr ? <>
              {pages.map((pg) => <iframe key={pg.rev} ref={(el) => shown(pg.rev, el)} onLoad={(e) => ready(pg.rev, e.currentTarget)} title={L("معاينة مباشرة")} sandbox="allow-scripts" srcDoc={pg.html} className="absolute left-0 top-0 border-0" style={{ width: PW, height: PH, transform: `scale(${scale})`, transformOrigin: "0 0", zIndex: pg.rev === (front || pages[0].rev) ? 2 : 1, visibility: pg.rev === (front || pages[0].rev) || pages.length === 1 ? "visible" : "hidden" }} />)}
              {logo && !logoOff && <div className="pointer-events-none absolute inset-0 z-10"><LogoDrag box={logoBox} onChange={setLogoBox} /></div>}
              {working && <div className="absolute inset-0 z-20 grid place-items-center bg-white/55 backdrop-blur-[2px] dark:bg-black/45"><div className="flex items-center gap-2.5 rounded-full bg-navy-900 px-4 py-2 text-[14px] font-semibold text-white shadow-lg"><span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />{L(working)}</div></div>}
            </> : <div className="grid h-full place-items-center p-6 text-center text-[14px] text-subtle">{loadErr ? L("تعذّر تحميل المعاينة. حدّث الصفحة.") : L("جاري تجهيز المعاينة…")}</div>}
          </div>
          <div className={`rounded-2xl border p-3 ${pick ? "border-gold-500 bg-gold-500/10" : "border-line bg-white"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" aria-pressed={pick} onClick={() => { if (pick) setSelEl(null); setPick(!pick); }} className={`btn px-4 py-2 text-[14px] ${pick ? "btn-gold" : "btn-outline"}`}>{pick ? L("✓ خلصت تحريك العناصر") : L("✋ حرّك أو كبّر أو امسح عنصر")}</button>
              {elList.length > 0 && <button type="button" className="text-[13px] text-red-700 underline" onClick={() => { setEls({}); setSelEl(null); touch(); }}>{L("رجّع كل العناصر لأصلها")} ({elList.length})</button>}
            </div>
            {pick && (
              <div className="mt-3 flex flex-col gap-2">
                {!selEl ? <p className="text-[13px] text-subtle">{L("اضغط على أي نص أو شكل داخل التصميم لتحديده، واسحبه بالماوس أو الإصبع لتغيير مكانه. تبي جزء داخل الشكل (مثل رسمة داخل دائرة)؟ اضغط عليه مرة ثانية بعد تحديد الشكل.")}</p> : (
                  <>
                    <p className="truncate text-[13px] text-navy-900">{L("العنصر المحدد")}: <b>{selEl.text || L("شكل بدون نص")}</b> · {Math.round((els[selEl.sel] ?? { s: 1 }).s * 100)}%</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, s: Math.min(3, +(e.s + 0.1).toFixed(2)) }))}>{L("➕ كبّر")}</button>
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, s: Math.max(0.3, +(e.s - 0.1).toFixed(2)) }))}>{L("➖ صغّر")}</button>
                      <button type="button" className="chip" onClick={() => editEl((e) => ({ ...e, hide: !e.hide }))}>{(els[selEl.sel] ?? { s: 1, x: 0, y: 0 }).hide ? L("👁 رجّعه") : L("🗑 امسحه")}</button>
                      <button type="button" className="chip" disabled={selEl.sel.split(" > ").length <= 2} onClick={() => setSelEl({ sel: selEl.sel.split(" > ").slice(0, -1).join(" > "), text: "" })}>{L("⬆ حدّد المجموعة الأكبر")}</button>
                      <button type="button" className="chip" onClick={() => editEl(() => ({ s: 1, x: 0, y: 0 }))}>{L("↺ أصله")}</button>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-semibold text-navy-900">{L("خط هذا النص")}</span>
                      <FontPicker value={(els[selEl.sel] ?? { s: 1, x: 0, y: 0 }).f ?? font} onChange={(id) => editEl((e) => ({ ...e, f: id === font ? undefined : id }))} />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!canUndo || !!working} onClick={() => goTo(hist.current.at - 1)} className="btn btn-outline px-4 py-2 text-[14px] disabled:opacity-40" title="Ctrl+Z">{L("↶ تراجع")}</button>
            <button type="button" disabled={!canRedo || !!working} onClick={() => goTo(hist.current.at + 1)} className="btn btn-outline px-4 py-2 text-[14px] disabled:opacity-40" title="Ctrl+Y">{L("↷ إعادة")}</button>
            <button type="button" disabled={!!working} onClick={() => { if (window.confirm(L("ترجع التصميم مثل ما طلع أول مرة؟ (النصوص والألوان والخط والعناصر والنصوص المضافة). الصورة تبقى، وترجّعها من «رجّع الصورة الأصلية».")) ) resetOriginal(); }} className="ms-auto text-[13px] font-semibold text-navy-700 underline disabled:opacity-40">{L("↺ رجّع التصميم الأصلي")}</button>
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-800">{L(error)}</p>}
          <button type="button" disabled={locked || !dirty || data.savesLeft <= 0} onClick={save} className="btn btn-gold w-full py-3.5 disabled:opacity-50">{working ? L(working) : busy ? L("جاري الإرسال…") : dirty ? L("💾 احفظ التعديلات وحدّث الصور (مجاناً)") : L("ما في تعديلات جديدة")}</button>
          {flash && !dirty && !working && (flash.startsWith("!")
            ? <p role="alert" className="rounded-xl border border-red-600/30 bg-red-50 px-4 py-2.5 text-center text-[14px] font-semibold text-red-800">{L(flash.slice(1))}</p>
            : <p role="status" className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-2.5 text-center text-[14px] font-semibold text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">✓ {L(flash)}</p>)}
          {!working && !dirty && <div className="flex justify-center"><IgPublish key={flash} jobId={jobId} story={data.aspect === "9:16"} /></div>}
          <p className="text-center text-[12.5px] leading-6 text-subtle">{L("المعاينة فورية. الحفظ يرسم الصور النهائية من جديد بدقة كاملة، وياخذ أقل من دقيقة.")}</p>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section className="card flex flex-col gap-3 p-5">
            <Sub>{L("النصوص")}</Sub>
            {data.slides > 1 && <p className="text-[12.5px] text-subtle">{LT(`نصوص الشريحة ${slide}. بدّل الشريحة من فوق المعاينة لتعديل غيرها.`, `Texts of slide ${slide}. Switch slides above the preview to edit the others.`)}</p>}
            {slideFields.length === 0 && <p className="text-[13px] text-subtle">{L("ما لقينا نصوص قابلة للتعديل.")}</p>}
            {slideFields.map((f) => (
              <div key={f.key} className="flex flex-col gap-1">
                {(vals[f.key] ?? f.value).length > 60
                  ? <textarea data-novoice value={vals[f.key] ?? ""} maxLength={300} rows={2} onChange={(e) => { setVals((p) => ({ ...p, [f.key]: e.target.value })); touch(); }} className="field" aria-label={f.label} />
                  : <input value={vals[f.key] ?? ""} maxLength={300} onChange={(e) => { setVals((p) => ({ ...p, [f.key]: e.target.value })); touch(); }} className="field" aria-label={f.label} />}
              </div>
            ))}
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <Sub>{L("➕ أضف نص")}</Sub>
              <button type="button" disabled={adds.length >= 12} className="btn btn-outline px-4 py-2 text-[14px] disabled:opacity-50" onClick={() => { const id = `a${Date.now().toString(36).slice(-6)}`; setAdds((p) => [...p, { id, slide, text: L("نص جديد"), x: 0.5, y: 0.5, size: 56, color: "#111111", bold: true }]); setAddSel(id); touch(); }}>{L("➕ نص جديد")}</button>
            </div>
            {adds.filter((a) => a.slide === slide).length === 0 && <p className="text-[13px] text-subtle">{data.slides > 1 ? LT(`ما في نصوص مضافة على الشريحة ${slide}.`, `No added text on slide ${slide}.`) : L("اكتب أي نص تبيه وحطّه وين ما تبي على التصميم.")}</p>}
            {adds.filter((a) => a.slide === slide).map((a) => {
              const set = (ch: Partial<PostAdd>) => { setAdds((p) => p.map((x) => (x.id === a.id ? { ...x, ...ch } : x))); touch(); };
              const open = addSel === a.id;
              return (
                <div key={a.id} className={`flex flex-col gap-2.5 rounded-xl border p-3 ${open ? "border-gold-500 bg-gold-500/5" : "border-line"}`}>
                  <div className="flex items-center gap-2">
                    <input value={a.text} maxLength={200} onFocus={() => setAddSel(a.id)} onChange={(e) => set({ text: e.target.value })} className="field flex-1" aria-label={L("النص")} />
                    <button type="button" className="chip" aria-label={L("احذف النص")} onClick={() => { setAdds((p) => p.filter((x) => x.id !== a.id)); touch(); }}>🗑</button>
                  </div>
                  {!open ? <button type="button" className="w-fit text-[13px] font-semibold text-navy-700 underline" onClick={() => setAddSel(a.id)}>{L("مكانه وحجمه وخطه")}</button> : <>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[13px] font-semibold text-navy-900">{L("المكان")}</span>
                      <div dir="ltr" className="grid w-[96px] grid-cols-3 gap-1">{[0.15, 0.5, 0.85].flatMap((yy) => [0.15, 0.5, 0.85].map((xx) => <button key={`${xx}${yy}`} type="button" aria-label={L("ضعه هنا")} onClick={() => set({ x: xx, y: yy })} className={`h-7 rounded border ${Math.abs(a.x - xx) < 0.05 && Math.abs(a.y - yy) < 0.05 ? "border-gold-500 bg-gold-500" : "border-line bg-white dark:bg-transparent"}`} />))}</div>
                      <div className="flex min-w-[160px] flex-1 flex-col gap-1.5 text-[12.5px] text-subtle">
                        <label className="flex items-center gap-2">{L("يمين / يسار")}<input type="range" min={2} max={98} value={Math.round(a.x * 100)} onChange={(e) => set({ x: Number(e.target.value) / 100 })} className="flex-1" /></label>
                        <label className="flex items-center gap-2">{L("فوق / تحت")}<input type="range" min={2} max={98} value={Math.round(a.y * 100)} onChange={(e) => set({ y: Number(e.target.value) / 100 })} className="flex-1" /></label>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-[13px] text-navy-900">{L("الحجم")}<input type="range" min={14} max={200} value={a.size} onChange={(e) => set({ size: Number(e.target.value) })} className="flex-1" /><span className="w-9 text-subtle">{a.size}</span></label>
                    <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-navy-900">
                      <label className="flex items-center gap-2">{L("لون النص")}<input type="color" value={a.color} onChange={(e) => set({ color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
                      <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={!!a.bg} onChange={(e) => set({ bg: e.target.checked ? "#ffffff" : undefined })} />{L("خلفية وراه")}</label>
                      {a.bg && <input type="color" value={a.bg} onChange={(e) => set({ bg: e.target.value })} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={L("لون الخلفية")} />}
                      <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={a.bold} onChange={(e) => set({ bold: e.target.checked })} />{L("عريض")}</label>
                    </div>
                    <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-navy-900">{L("خط النص")}</span><FontPicker value={a.font ?? font} onChange={(id) => set({ font: id === font ? undefined : id })} /></div>
                    <button type="button" className="w-fit text-[13px] font-semibold text-navy-700 underline" onClick={() => setAddSel(null)}>{L("تم")}</button>
                  </>}
                </div>
              );
            })}
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <Sub>{L("الألوان")}</Sub>
            {variants.length > 0 && <>
              <p className="text-[12.5px] text-subtle">{L("الأولى ألوان هويتك، والباقي تغييرات من نفس الهوية. وتحت تقدر تغيّر كل لون لحاله.")}</p>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {variants.map((p, vi) => <LookCard key={p.name} name={vi === 0 ? "ألوان هويتك" : p.name} colors={p.colors} on={lookOn === vi} onClick={() => { applyVariant(p.colors, vi, p.primary); setLookOn(vi); }} />)}
              </div>
            </>}
            <div className="flex flex-wrap gap-3">
              {colors.map((c) => (
                <label key={c} className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-1.5 text-[13px] font-semibold text-navy-900">
                  <input type="color" value={hex[c] ?? c} onChange={(e) => { setHex((p) => ({ ...p, [c]: e.target.value })); setLookOn(null); touch(); }} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={LT(colorName[c]?.[0] ?? "لون", colorName[c]?.[1] ?? "Colour")} />
                  <span className="flex flex-col gap-0.5">{LT(colorName[c]?.[0] ?? "لون", colorName[c]?.[1] ?? "Colour")}
                    <HexBox value={hex[c] ?? c} onChange={(v) => { setHex((p) => ({ ...p, [c]: v })); setLookOn(null); touch(); }} /></span>
                </label>
              ))}
            </div>
            {colors.some((c) => (hex[c] ?? c).toLowerCase() !== c) && <button type="button" className="w-fit text-[13px] font-semibold text-navy-700 underline" onClick={() => { setHex(Object.fromEntries(colors.map((c) => [c, c]))); touch(); }}>{L("رجّع الألوان الأصلية")}</button>}
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <Sub>{L("الخط")}</Sub>
            <FontPicker value={font} onChange={(id) => { setFont(id); touch(); }} />
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <Sub>{L("الشعار")}</Sub>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn btn-outline cursor-pointer px-4 py-2 text-[14px]">{logo ? L("غيّر الشعار") : L("ارفع شعارك")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setCropFile(f); }} /></label>
              {logo && <button type="button" className="btn btn-outline px-4 py-2 text-[14px] text-red-700" onClick={() => { setLogo(null); touch(); }}>{L("شيل الشعار")}</button>}
            </div>
            {logo ? <>
              {many && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" className="size-4" checked={!logoOff} onChange={(e) => { const on = e.target.checked; setLogo((p) => (!p ? p : { ...p, per: { ...(p.per ?? {}), [String(slide)]: { ...logoBox, ...(on ? {} : { off: true }) } } })); touch(); }} />{data.aspect === "card" ? (slide === 1 ? L("الشعار ظاهر على الوجه الأمامي") : L("الشعار ظاهر على الوجه الخلفي")) : LT(`الشعار ظاهر على الشريحة ${slide}`, `Logo shown on slide ${slide}`)}</label>}
              {many && <p className="text-[12.5px] leading-6 text-subtle">{data.aspect === "card" ? L("لكل وجه مكانه وحجمه: حرّك الشعار على هذا الوجه، ثم انتقل للوجه الثاني وحطه وين ما تبي.") : L("لكل شريحة مكانها وحجمها: اللي تغيّره هنا ينطبق على الشريحة المفتوحة بس.")}</p>}
              <LogoSize box={logoBox} onChange={setLogoBox} />
              <p className="text-[12.5px] leading-6 text-subtle">{L("اسحب الإطار الذهبي المنقّط اللي حول الشعار داخل المعاينة لتغيير مكانه، واسحب زاويته لتكبيره. يشتغل دائماً، حتى وزر تحريك العناصر شغال. الشعار يظهر بنفس المكان بكل الشرائح.")}</p>
            </> : <p className="text-[12.5px] text-subtle">{L("PNG بخلفية شفافة يطلع أحلى.")}</p>}
          </section>
          {target && <section className="card flex flex-col gap-3 p-5">
            {/* «🔄 غيّر الصورة» (278): a new AI picture by his description; the design is drawn again with it and with his current edits */}
            <Sub>{L("🖼️ صورة الذكاء الاصطناعي")}</Sub>
            <p className="text-[13px] leading-6 text-subtle">{target.slot === "bg" ? L(data.slides === 1 ? "ما عجبتك الخلفية؟ اوصف شو تبي وتنرسم من جديد بنفس التصميم." : `ما عجبتك خلفية الشريحة ${slide}؟ اوصف شو تبي وتنرسم من جديد بنفس التصميم.`) : L("ما عجبتك الصورة؟ اوصف شو تبي فيها (أو اتركها فاضية لنسخة ثانية) وتنرسم من جديد بنفس التصميم.")}</p>
            <textarea value={photoDesc} onChange={(e) => setPhotoDesc(e.target.value)} maxLength={3000} rows={3} className="field" placeholder={L("مثال: صورة قريبة لفنجان قهوة عربية على طاولة خشب بإضاءة دافئة")} />
            <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={locked || balance < (data.photoCost ?? 14)} onClick={() => post({ from: jobId, newPhoto: { desc: photoDesc, slide: photoSlide, slot: target.slot }, apply: applyNow() }, "photo")} className="btn btn-gold self-start px-5 py-2.5 disabled:opacity-50">{LT(`🔄 غيّر الصورة (${data.photoCost ?? 14} ريشة)`, `🔄 Change the picture (${data.photoCost ?? 14} credits)`)}</button>
              <label className={`btn btn-outline px-5 py-2.5 ${locked ? "pointer-events-none opacity-50" : "cursor-pointer"}`}>{upBusy ? L("جاري الرفع…") : L("📷 ارفع صورتك (مجاناً)")}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={locked} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setPhotoFile(f); }} /></label>
              {canBack && <button type="button" disabled={locked} className="btn btn-outline px-5 py-2.5 disabled:opacity-50" onClick={() => post({ from: jobId, newPhoto: { restore: true, slide: photoSlide, slot: target.slot }, apply: applyNow() }, "restore")}>{L("↩️ رجّع الصورة الأصلية")}</button>}</div>
            {target.slot === "photo" && <div className="flex flex-col gap-1.5 rounded-xl border border-line p-3">
              <span className="text-[13px] font-semibold text-navy-900">{L("أي جزء من الصورة يبين")}</span>
              <label className="flex items-center gap-2 text-[12.5px] text-subtle">{L("يمين / يسار")}<input type="range" min={0} max={100} value={photoPos.x} onChange={(e) => { setPhotoPos((p) => ({ ...p, x: Number(e.target.value) })); touch(); }} className="flex-1" /></label>
              <label className="flex items-center gap-2 text-[12.5px] text-subtle">{L("فوق / تحت")}<input type="range" min={0} max={100} value={photoPos.y} onChange={(e) => { setPhotoPos((p) => ({ ...p, y: Number(e.target.value) })); touch(); }} className="flex-1" /></label>
              <p className="text-[12px] text-subtle">{L("يحرّك الصورة داخل إطارها. وإذا تبي تقص جزء معيّن، ارفع صورتك وقصّها قبل ما تنحط.")}</p>
            </div>}
            {balance < (data.photoCost ?? 14) && <p className="text-[12.5px] text-subtle">{L("رصيدك ما يكفي.")}</p>}
          </section>}
          <section className="card flex flex-col gap-3 p-5">
            <Sub>{L("عدّل بالكلام (بالذكاء الاصطناعي)")}</Sub>
            <p className="text-[13px] leading-6 text-subtle">{L("للتغييرات الكبيرة اللي ما تنعمل باليد (غيّر التكوين، أضف رسمة، خل الأسلوب أفخم). يطلع تصميم جديد والأصلي يبقى.")}</p>
            <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} maxLength={3000} rows={3} className="field" placeholder={L("اكتب التعديل هنا…")} />
            {dirty && <p className="text-[12.5px] text-red-700">{L("عندك تعديلات يدوية ما انحفظت. احفظها أول عشان تدخل في التصميم الجديد.")}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={locked || instruction.trim().length < 3 || balance < data.editCost} onClick={() => post({ from: jobId, instruction }, "edit")} className="btn btn-primary px-5 py-2.5 disabled:opacity-50">{LT(`✨ عدّل بالذكاء الاصطناعي (${data.editCost} ريشة)`, `✨ AI edit (${data.editCost} credits)`)}</button>
              <button type="button" onClick={onNew} className="btn btn-outline px-5 py-2.5">{L("تصميم جديد")}</button>
            </div>
            {balance < data.editCost && <p className="text-[12.5px] text-subtle">{L("رصيدك ما يكفي للتعديل.")}</p>}
          </section>
        </div>
      </div>

      <section className="card flex flex-col gap-3 p-5">
        <Sub>{L("الصور الجاهزة للتحميل")}</Sub>
        {dirty && <p className="text-[13px] text-red-700">{L("هذي الصور قبل تعديلاتك الأخيرة. اضغط «احفظ التعديلات» لتحديثها.")}</p>}
        {data.pdfUrl && <a href={data.pdfUrl} download className="btn btn-gold mb-4 inline-flex w-fit gap-2 px-6 py-3">⬇️ {L("تحميل ملف PDF (نص حقيقي)")}</a>}
        <div className={`grid gap-4 ${data.images.length > 1 ? "grid-cols-2 md:grid-cols-4" : "max-w-xs"}`}>
          {data.images.map((im, i) => (
            <figure key={i} className="overflow-hidden rounded-xl border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt="" className="w-full" />
              <a href={im.download} download className="btn btn-primary m-2 block py-2 text-center text-[13px]">⬇️ {data.images.length > 1 ? LT(`الشريحة ${i + 1}`, `Slide ${i + 1}`) : L("تحميل")}</a>
            </figure>
          ))}
        </div>
        <RetentionNote />
      </section>
    </div>
  );
}

/** a colour by its code: type #1A2B3C (or without #); it applies once the code is complete */
function HexBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [t, setT] = useState(value.toUpperCase());
  useEffect(() => { setT(value.toUpperCase()); }, [value]);
  return <input dir="ltr" value={t} maxLength={7} spellCheck={false} aria-label="HEX" className="w-[78px] rounded-md border border-line bg-transparent px-1.5 py-0.5 font-mono text-[12px] font-normal"
    onChange={(e) => { const v = e.target.value.trim(); setT(v); const h = v.startsWith("#") ? v : `#${v}`; if (/^#[0-9a-f]{6}$/i.test(h)) onChange(h.toLowerCase()); }}
    onBlur={() => setT(value.toUpperCase())} />;
}
