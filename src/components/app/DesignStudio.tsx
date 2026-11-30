"use client";
import { L, LT } from "@/lib/i18n/ui";
import { DESIGN_IMG_STYLES, DEFAULT_IMG_STYLE } from "@/design/imgStyles";
/* eslint-disable @next/next/no-img-element */
import "@fontsource/tajawal/arabic-500.css";
import "@fontsource/tajawal/arabic-800.css";
import "@fontsource/almarai/arabic-400.css";
import "@fontsource/almarai/arabic-800.css";
import "@fontsource/changa/arabic-500.css";
import "@fontsource/changa/arabic-700.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/aref-ruqaa/arabic-400.css";
import "@fontsource/aref-ruqaa/arabic-700.css";
import "@fontsource/aref-ruqaa-ink/arabic-400.css";
import "@fontsource/aref-ruqaa-ink/arabic-700.css";
import "@fontsource/katibeh/arabic-400.css";
import "@fontsource/reem-kufi/arabic-400.css";
import "@fontsource/reem-kufi/arabic-700.css";
import "@fontsource/el-messiri/arabic-400.css";
import "@fontsource/el-messiri/arabic-700.css";
import "@fontsource/mirza/arabic-400.css";
import "@fontsource/mirza/arabic-700.css";
import Link from "next/link";
import { Card, More } from "@/components/app/Collapse";
import { useEffect, useRef, useState } from "react";
import { DesignView } from "@/components/app/DesignView";
import { uploadImage } from "@/components/app/DesignStart";
import { Progress } from "@/components/app/Progress";
import { DEFAULT_LOGO_BOX, LogoDrag, LogoSize } from "@/components/app/LogoDrag";
import { LogoCropper } from "@/components/app/LogoCropper";
import { DIcon, ICONS, ICON_STYLES, iconLabel } from "@/design/icons";
import { ICON_GROUPS } from "@/design/iconData";
import { designPack, styleSuitsField } from "@/design/packs";
import { INDUSTRIES, industryById } from "@/design/industries";
import { industryMatches } from "@/design/industrySearch";
import { saveToDevice } from "@/lib/native";
import { identityById, libraryOf } from "@/design/fieldIdentities";
import { identityStyles } from "@/design/identityStyles";
import { stylesFor, applyStyle, roomFor } from "@/design/styles";
import { brandVariants } from "@/design/brandVariants";
import { RECIPES } from "@/design/recipes";
import { FontPicker } from "./FontPicker";
import { EL_LABELS } from "@/design/Design";
import {
  usedIcons, DECO_IDS, DECO_LABELS, FRAME_IDS, FRAME_LABELS, STICKER_IDS, STICKER_LABELS, ICON_IDS, LAYOUTS, layoutsFor, PALETTES, lum, DSIZE, RICH_RE, NOTE_ATS, NOTE_LOOKS, NOTE_AT_LABELS, NOTE_LOOK_LABELS,
  type DAspect, type DColors, type DImg, type DItem, type DesignSpec, type LayoutId, type Slide,
} from "@/design/spec";

type Kit = { colors: string[]; font: string | null; handle: string | null; name: string | null; logo: DImg | null } | null;

const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="text-[13px] font-semibold text-subtle">{children}</h3>;
const COLOR_LABELS: Record<keyof DColors, string> = { bg: "الخلفية", ink: "النصوص", accent: "اللون المميز", soft: "البطاقات" };
const ASPECTS: [DAspect, string][] = [["4:5", "طولي 4:5"], ["1:1", "مربع 1:1"], ["9:16", "ستوري 9:16"]];

function IconPick({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [grp, setGrp] = useState<string>("all");
  const ql = q.trim().toLowerCase();
  const list = ICON_IDS.filter((id) => {
    const g = id.startsWith("b-") ? "شعارات" : ICONS[id]?.group;
    if (grp !== "all" && g !== grp) return false;
    return !ql || id.includes(ql) || iconLabel(id).includes(ql);
  });
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-label={L("اختر أيقونة")} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white">
        <DIcon name={value ?? "check"} size={22} color="#0B2A4A" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-20 flex w-[330px] flex-col gap-2 rounded-2xl border border-line bg-white p-2 shadow-xl">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L(`ابحث بين ${ICON_IDS.length} أيقونة (مثال: قهوة، انستغرام)`)} className="field !py-2 text-[13px]" aria-label={L("بحث عن أيقونة")} />
          <div className="flex max-h-16 flex-wrap gap-1 overflow-y-auto">
            {["all", "شعارات", ...ICON_GROUPS].map((g) => <button key={g} type="button" aria-pressed={grp === g} onClick={() => setGrp(g)} className="chip !px-2 !py-1 text-[11px]">{g === "all" ? L("الكل") : L(g)}</button>)}
          </div>
          <div className="grid max-h-56 grid-cols-7 gap-1 overflow-y-auto">
            {list.map((id) => (
              <button key={id} type="button" title={L(iconLabel(id))} onClick={() => { onChange(id); setOpen(false); }}
                className={`grid h-9 w-9 place-items-center rounded-lg hover:bg-tint ${value === id ? "bg-tint ring-2 ring-navy-700" : ""}`}>
                <DIcon name={id} size={19} color="#0B2A4A" />
              </button>
            ))}
            {list.length === 0 && <p className="col-span-7 p-2 text-center text-[12px] text-subtle">{L("ما لقينا أيقونة بهالاسم")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function ListEdit({ list, onChange, max, placeholder, quick }: { list: DItem[]; onChange: (l: DItem[]) => void; max: number; placeholder: string; quick?: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      {list.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <IconPick value={it.icon} onChange={(icon) => onChange(list.map((x, j) => (j === i ? { ...x, icon } : x)))} />
          <input value={it.text} maxLength={90} onChange={(e) => onChange(list.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className="field flex-1 py-2.5" />
          <button type="button" aria-label={L("حذف")} onClick={() => onChange(list.filter((_, j) => j !== i))} className="grid h-10 w-10 place-items-center rounded-xl text-red-700 hover:bg-red-50">✕</button>
        </div>
      ))}
      {list.length < max && (
        <div className="flex flex-wrap gap-2">
          {quick ? quick.map(([icon, label]) => <button key={icon} type="button" onClick={() => onChange([...list, { icon, text: label + ": " }])} className="btn btn-outline px-4 py-2 text-sm">+ {label}</button>) : <button type="button" onClick={() => onChange([...list, { icon: "check", text: "" }])} className="btn btn-outline self-start px-4 py-2 text-sm">+ {placeholder}</button>}
          {quick && <button type="button" onClick={() => onChange([...list, { icon: "check", text: "" }])} className="btn btn-outline px-4 py-2 text-sm">+ {placeholder}</button>}
        </div>
      )}
    </div>
  );
}

export function DesignStudio({ jobId, toolId, initial, editCost, picCost = editCost, kit, demo = false, done, identityId }: {
  identityId?: string;
  jobId: string; toolId: string; initial: DesignSpec; editCost: number; /** price of one AI picture / the 3D icons (admin → أسعار إضافية) */ picCost?: number; kit: Kit; demo?: boolean; done?: { url: string }[];
}) {
  const [spec, setSpec] = useState<DesignSpec>(initial);
  const [cur, setCur] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [imgPrompt, setImgPrompt] = useState(initial.slides[0]?.imagePrompt ?? "");
  const [sent, setSent] = useState(!!done?.length);
  const [render, setRender] = useState<{ status: string; progress: number; files: { url: string }[] }>({ status: done ? "done" : "queued", progress: 0, files: done ?? [] });
  const [copied, setCopied] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [useRef_, setUseRef] = useState(true);
  const [imgStyle, setImgStyle] = useState(DEFAULT_IMG_STYLE);
  const [variants, setVariants] = useState<DImg[]>([]);
  const [free, setFree] = useState(false);
  const lastF = useRef<{ el: HTMLInputElement | HTMLTextAreaElement; key: string } | null>(null);
  const [colHint, setColHint] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; ox: number; oy: number; sc: number } | null>(null);
  const s = spec.slides[cur] ?? spec.slides[0];
  const uses = new Set(LAYOUTS[s.layout].uses);

  // Autosave: on this device right away, on the server shortly after the last change.
  const first = useRef(true);
  useEffect(() => {
    if (demo) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      fetch("/api/design/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, spec }) }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [spec, jobId, demo]);

  useEffect(() => {
    if (!sent || render.status === "done" || render.status === "failed") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/jobs/${jobId}`).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json();
      setRender({ status: d.status, progress: d.progress ?? 0, files: d.files ?? [] });
    }, 2500);
    return () => clearInterval(t);
  }, [sent, render.status, jobId]);

  const designW = DSIZE[spec.aspect].width;
  const setPos = (id: string, x: number, y: number, sc?: number) => setSpec((p) => ({ ...p, slides: p.slides.map((v, i) => (i === cur ? { ...v, pos: { ...(v.pos ?? {}), [id]: { x: Math.round(x), y: Math.round(y), ...(sc && sc !== 1 ? { s: sc } : {}) } } } : v)) }));
  const delEl = (id: string) => { setSpec((p) => ({ ...p, slides: p.slides.map((v, i) => (i === cur ? { ...v, hide: [...new Set([...(v.hide ?? []), id])] } : v)) })); setSel(null); };
  const restoreAll = () => setSpec((p) => ({ ...p, slides: p.slides.map((v, i) => (i === cur ? { ...v, hide: undefined, pos: undefined, col: undefined } : v)) }));
  const onDown = (e: React.PointerEvent) => {
    if (!free) return;
    const el = (e.target as HTMLElement).closest("[data-el]") as HTMLElement | null;
    const id = el?.getAttribute("data-el") ?? null;
    setSel(id);
    if (!id) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const cur0 = spec.slides[cur]?.pos?.[id];
    drag.current = { id, x: e.clientX, y: e.clientY, ox: cur0?.x ?? 0, oy: cur0?.y ?? 0, sc: cur0?.s ?? 1 };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; const w = stageRef.current?.clientWidth;
    if (!d || !w) return;
    const f = designW / w;
    setPos(d.id, d.ox + (e.clientX - d.x) * f, d.oy + (e.clientY - d.y) * f, d.sc);
  };
  const onUp = () => { drag.current = null; };
  useEffect(() => {
    if (!free) return;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || !sel) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); delEl(sel); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
  const COLS = [spec.colors.accent, spec.colors.ink, "#D4A93F", "#E03B3B", "#1E9E5A", "#2F6BFF", "#FFFFFF"];
  const colorSel = (hex: string | null) => {
    const f = lastF.current;
    if (!f || !f.el.isConnected) { setColHint(L("اضغط داخل النص أولاً وحدّد الكلمة.")); return; }
    const a = f.el.selectionStart ?? 0, b = f.el.selectionEnd ?? 0;
    if (a === b) { setColHint(L("حدّد الكلمة بالماوس (أو الإصبع) داخل خانة النص، وبعدين اختر اللون.")); return; }
    setColHint("");
    const v = f.el.value;
    const inner = v.slice(a, b).replace(RICH_RE, "$2").replace(/[{}|]/g, "");
    const nv = v.slice(0, a) + (hex ? `{{${hex}|${inner}}}` : inner) + v.slice(b);
    if (f.key === "note") setSlide({ note: { ...(spec.slides[cur].note ?? { text: "", at: "bl", look: "royal" }), text: nv.slice(0, 200) } });
    else setSlide({ [f.key]: nv } as Partial<Slide>);
  };
  const setSlideRoom = (patch: Partial<Slide>, what: "photo" | "person") => setSpec((p) => ({ ...p, slides: p.slides.map((x, i) => (i === cur ? roomFor(p, { ...x, ...patch }, what) : x)) }));
  const setSlide = (patch: Partial<Slide>) => setSpec((p) => ({ ...p, slides: p.slides.map((x, i) => (i === cur ? { ...x, ...patch } : x)) }));
  const setColor = (k: keyof DColors, v: string) => setSpec((p) => ({ ...p, colors: { ...p.colors, [k]: v } }));

  async function call<T>(path: string, body: object, label: string): Promise<T | null> {
    if (demo) { setError(L("هذي معاينة تجريبية.")); return null; }
    setBusy(label); setError(null);
    try {
      const r = await fetch(`/api/design/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, ...body }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? L("صار خطأ، حاول مرة ثانية."));
      return d as T;
    } catch (e) { setError((e as Error).message); return null; } finally { setBusy(null); }
  }

  async function upload(file: File | undefined, apply: (img: DImg) => void) {
    if (!file) return;
    setBusy("upload"); setError(null);
    try { const u = await uploadImage(file); apply({ path: u.path, bucket: "uploads", url: u.preview }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  function applyBrand() {
    if (!kit) return;
    const cs = kit.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
    let colors = spec.colors;
    if (cs.length) {
      const sat = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };
      const byLum = [...cs].sort((a, b) => lum(a) - lum(b));
      const accent = [...cs].sort((a, b) => sat(b) - sat(a))[0];
      const light = lum(spec.colors.bg) > 0.5;
      const bg = light ? (lum(byLum[byLum.length - 1]) > 0.8 ? byLum[byLum.length - 1] : spec.colors.bg) : byLum[0];
      colors = { ...spec.colors, bg, accent, ink: light ? (lum(byLum[0]) < 0.3 ? byLum[0] : "#14161A") : "#FFFFFF" };
    }
    setSpec({ ...spec, colors, font: kit.font || spec.font, brand: { ...spec.brand, name: kit.name || spec.brand.name, handle: kit.handle || spec.brand.handle, logo: kit.logo ?? spec.brand.logo, showLogo: true } });
  }

  function moveSlide(d: -1 | 1) {
    const j = cur + d;
    if (j < 0 || j >= spec.slides.length) return;
    const slides = [...spec.slides];
    [slides[cur], slides[j]] = [slides[j], slides[cur]];
    setSpec({ ...spec, slides }); setCur(j);
  }
  const [zipping, setZipping] = useState(false);
  const [zipErr, setZipErr] = useState(false);
  const max = spec.kind === "carousel" ? 10 : spec.kind === "ads" ? 4 : spec.kind === "bcard" || spec.kind === "invite" ? 2 : 1;

  async function downloadEach() {
    setZipping(true); setZipErr(false);
    try {
      const files = render.files;
      for (let i = 0; i < files.length; i++) {
        const r = await fetch(files[i].url);
        if (!r.ok) throw new Error("fetch");
        const b = await r.blob();
        const fname = `shaheen-${String(i + 1).padStart(2, "0")}.${b.type.includes("jpeg") ? "jpg" : "png"}`;
        if (await saveToDevice(b, fname)) continue; // inside the app: straight to the phone's gallery
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b); a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        await new Promise((ok) => setTimeout(ok, 450));
      }
    } catch { setZipErr(true); }
    setZipping(false);
  }

  async function downloadAll() {
    setZipping(true); setZipErr(false);
    try {
      const JSZip = (await import("jszip")).default;
      const z = new JSZip();
      const files = render.files;
      for (let i = 0; i < files.length; i++) {
        const r = await fetch(files[i].url);
        if (!r.ok) throw new Error("fetch");
        const ext = (r.headers.get("content-type") ?? "").includes("jpeg") ? "jpg" : "png";
        z.file(`${String(i + 1).padStart(2, "0")}.${ext}`, await r.blob());
      }
      const blob = await z.generateAsync({ type: "blob" });
      if (await saveToDevice(blob, "shaheen-design.zip")) { setZipping(false); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "shaheen-design.zip";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { setZipErr(true); }
    setZipping(false);
  }

  if (sent) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
        {render.status === "done" && render.files.length ? (
          <>
            <h2 className="text-[22px] font-bold text-emerald-900">{L("✓ التصميم جاهز")}</h2>
            <div className={`grid w-full gap-3 ${render.files.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "max-w-sm"}`}>
              {render.files.map((f, i) => (
                <a key={i} href={f.url} download className="group relative overflow-hidden rounded-2xl bg-white shadow">
                  <img src={f.url} alt={LT(`التصميم ${i + 1}`, `Design ${i + 1}`)} className="w-full" />
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-3 py-1 text-[12px] text-white">{L("⬇️ تحميل")}</span>
                </a>
              ))}
            </div>
            {render.files.length > 1 && (
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={downloadEach} disabled={zipping} className="btn btn-primary px-6 py-3 disabled:opacity-60">{zipping ? L("جاري التنزيل…") : L("⬇️ تنزيل كل الصور")}</button>
                <button type="button" onClick={downloadAll} disabled={zipping} className="btn btn-outline px-5 py-3 disabled:opacity-60">{L("ملف واحد (ZIP)")}</button>
              </div>
            )}
            {zipErr && <p className="text-[13px] text-red-800">{L("ما قدرنا نجمعها بملف واحد. اضغط على كل صورة لتحميلها.")}</p>}
            <p className="text-[14px] text-emerald-900/80">{L("اضغط على أي صورة لتحميلها. وتلقاها أيضاً في «أعمالي».")}</p>
          </>
        ) : render.status === "failed" ? (
          <p className="font-semibold text-red-800">{L("ما نجح التصدير. حاول مرة ثانية.")}</p>
        ) : (
          <>
            <h2 className="text-[22px] font-bold text-emerald-900">{L("جاري تجهيز الصور…")}</h2>
            <Progress value={render.progress} label={render.status === "queued" && !render.progress ? L("في الطابور…") : L("جاري التصدير…")} />
          </>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => { setSent(false); setRender({ status: "draft", progress: 0, files: [] }); }} className="btn btn-primary px-6 py-3">{L("✏️ رجوع للتعديل")}</button>
          <Link href="/app/works" className="btn border border-line bg-white px-6 py-3">{L("أعمالي")}</Link>
          <Link href={`/app/tools/${toolId}`} className="btn border border-line bg-white px-6 py-3">{L("تصميم جديد")}</Link>
        </div>
      </div>
    );
  }

  const printed = spec.kind === "bcard" || spec.kind === "invite";
  const caption = spec.kind === "carousel" ? spec.caption ?? "" : s.caption ?? "";
  const text = (k: keyof Slide, label: string, maxLen: number, rows = 0) => uses.has(k) && (
    <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L(label)}</span>
      {rows ? <textarea rows={rows} maxLength={maxLen} onFocus={(e) => { lastF.current = { el: e.currentTarget, key: k as string }; }} value={(s[k] as string) ?? ""} onChange={(e) => setSlide({ [k]: e.target.value } as Partial<Slide>)} className="field" />
        : <input maxLength={maxLen} onFocus={(e) => { lastF.current = { el: e.currentTarget, key: k as string }; }} value={(s[k] as string) ?? ""} onChange={(e) => setSlide({ [k]: e.target.value } as Partial<Slide>)} className="field py-2.5" />}
    </label>
  );

  return (
    <>
    {cropFile && <LogoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); upload(f, (logo) => setSpec((p) => ({ ...p, brand: { ...p.brand, logo, showLogo: true } }))); }} />}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:items-start">
      {/* Live preview */}
      <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pb-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-navy-900">{L("معاينة مباشرة")}</h2>
          {spec.slides.length > 1 && <span className="rounded-full bg-tint px-3 py-1 text-[13px] text-subtle">{cur + 1} / {spec.slides.length}</span>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-[13px]">
          <button type="button" aria-pressed={free} onClick={() => { setFree(!free); setSel(null); }} className="chip">{free ? L("✋ تحريك العناصر: شغّال") : L("✋ تحريك العناصر")}</button>
          {free && sel && (() => { const cp = s.pos?.[sel]; const sc = cp?.s ?? 1; return (
            <>
              <span className="rounded-full bg-tint px-3 py-1">{L(EL_LABELS[sel] ?? sel)}</span>
              <button type="button" onClick={() => setPos(sel, cp?.x ?? 0, cp?.y ?? 0, Math.max(0.3, +(sc - 0.1).toFixed(2)))} className="btn btn-outline px-3 py-1.5" aria-label={L("تصغير")}>−</button>
              <button type="button" onClick={() => setPos(sel, cp?.x ?? 0, cp?.y ?? 0, Math.min(3, +(sc + 0.1).toFixed(2)))} className="btn btn-outline px-3 py-1.5" aria-label={L("تكبير")}>+</button>
              {["title", "kicker", "body", "meta", "handle", "brand", "tagline", "statlabel"].includes(sel) && COLS.map((h) => <button key={h} type="button" onClick={() => setSpec((p) => ({ ...p, slides: p.slides.map((v, i) => (i === cur ? { ...v, col: { ...(v.col ?? {}), [sel]: h } } : v)) }))} aria-label={h} className="h-7 w-7 rounded-full border border-black/20" style={{ background: h }} />)}
              {spec.slides.length > 1 && cp && <button type="button" onClick={() => setSpec((p) => ({ ...p, slides: p.slides.map((v) => ({ ...v, pos: { ...(v.pos ?? {}), [sel]: { ...cp } } })) }))} className="btn btn-outline px-3 py-1.5">{L("⇉ طبّق على كل الشرائح")}</button>}
              <button type="button" onClick={() => delEl(sel)} className="btn btn-outline px-3 py-1.5 text-red-700">{L("🗑 مسح")}</button>
            </>
          ); })()}
          {free && (s.pos || s.hide?.length) && <button type="button" onClick={restoreAll} className="btn btn-outline px-3 py-1.5">{L("↺ رجّع الأصل")}</button>}
        </div>
        {free && !sel && <p className="text-center text-[13px] text-subtle">{L("اضغط أي عنصر بالتصميم واسحبه، أو اختاره وامسحه (زر المسح أو Delete).")}</p>}
        <div className="relative mx-auto w-full shrink-0 overflow-hidden rounded-2xl shadow-lg" style={{ maxWidth: spec.aspect === "card" ? "min(100%, 640px)" : `min(100%, 460px, calc((100vh - 15rem) * ${spec.aspect === "9:16" ? 0.5625 : spec.aspect === "1:1" ? 1 : spec.aspect === "inv" ? 0.714 : 0.8}))` }}>
          <div ref={stageRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} style={{ touchAction: free ? "none" : undefined }}>
            <DesignView spec={spec} index={cur} edit={free ? { sel } : undefined} />
          </div>
          {spec.brand.box && spec.brand.showLogo && spec.brand.logo && <LogoDrag box={spec.brand.box} onChange={(box) => setSpec((p) => ({ ...p, brand: { ...p.brand, box } }))} />}
        </div>
        {spec.slides.length > 1 || max > 1 ? (
          <>
            <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
              {spec.slides.map((_, i) => (
                <button key={i} type="button" onClick={() => { setCur(i); setImgPrompt(spec.slides[i].imagePrompt ?? ""); }} aria-label={LT(`الشريحة ${i + 1}`, `Slide ${i + 1}`)}
                  className={`w-[72px] flex-none overflow-hidden rounded-lg border-2 ${i === cur ? "border-gold-500" : "border-transparent opacity-70"}`}>
                  <div className="pointer-events-none"><DesignView spec={spec} index={i} /></div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-[13px]">
              <button type="button" onClick={() => moveSlide(-1)} disabled={cur === 0} className="btn btn-outline px-3 py-1.5">{L("→ قدّم")}</button>
              <button type="button" onClick={() => moveSlide(1)} disabled={cur === spec.slides.length - 1} className="btn btn-outline px-3 py-1.5">{L("أخّر ←")}</button>
              {spec.slides.length < max && <button type="button" onClick={() => { const slides = [...spec.slides]; slides.splice(cur + 1, 0, { ...s, photo: s.photo }); setSpec({ ...spec, slides }); setCur(cur + 1); }} className="btn btn-outline px-3 py-1.5">{L("⧉ تكرار")}</button>}
              {spec.slides.length > 1 && <button type="button" onClick={() => { setSpec({ ...spec, slides: spec.slides.filter((_, i) => i !== cur) }); setCur(Math.max(0, cur - 1)); }} className="btn btn-outline px-3 py-1.5 text-red-700">{L("🗑 حذف")}</button>}
            </div>
          </>
        ) : null}
        <p className="text-center text-[13px] text-subtle">{L("أي تعديل يبان بالتصميم على طول، ويتحفظ تلقائياً.")}</p>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <StyleGallery spec={spec} identityId={identityId} variants={brandVariants(kit?.colors)} onPick={(st) => setSpec((p) => applyStyle(p, st))} />
        {spec.kind === "carousel" && spec.slides.length > 1 && (
          <Card title={L("ربط الشرائح")} icon="🔗">
            <Sub>{L("مؤشر التقليب")}</Sub>
            <div className="flex flex-wrap gap-2">
              {([["dots", "نقاط"], ["count", "رقم (2 / 5)"], ["none", "بدون"]] as const).map(([v, t]) => (
                <button key={v} type="button" onClick={() => setSpec((p) => ({ ...p, nav: v }))} className={`rounded-full border px-4 py-2 text-[14px] font-semibold ${(spec.nav ?? "dots") === v ? "border-navy-700 bg-navy-700 text-white" : "border-line bg-white text-ink"}`}>{L(t)}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={!!spec.pano} onChange={(e) => setSpec((p) => ({ ...p, pano: e.target.checked }))} className="h-4 w-4 accent-navy-700" />{L("زخرفة متّصلة تمتد عبر كل الشرائح (بانوراما)")}</label>
          </Card>
        )}
        {printed && (
          <Card more title={L("الخطوط واللمسة النهائية")} icon="🔤">
            <Sub>{L("خط النص")}</Sub>
            <FontPicker value={spec.font} onChange={(id) => setSpec({ ...spec, font: id })} />
            <Sub>{L("خط الأسماء والعناوين والتاريخ")}</Sub>
            <FontPicker value={spec.titleFont} onChange={(id) => setSpec({ ...spec, titleFont: id })} none={{ label: L("نفس الخط"), active: !spec.titleFont, onPick: () => setSpec({ ...spec, titleFont: undefined }) }} />
            <Sub>{L("لمعة اللون المميز")}</Sub>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={spec.finish === "foil"} onClick={() => setSpec({ ...spec, finish: "foil" })} className="chip">{L("✨ فويل معدني لامع")}</button>
              <button type="button" aria-pressed={spec.finish !== "foil"} onClick={() => setSpec({ ...spec, finish: "flat" })} className="chip">{L("لون عادي")}</button>
            </div>
          </Card>
        )}
        <Card more title={L("التصميم")} icon="🎨">
          {printed && <>
          <Sub>{L("تخطيط")} {spec.slides.length > 1 ? L("هذي الشريحة") : L("التصميم")}</Sub>
          <div className="flex flex-wrap gap-2">
            {layoutsFor(spec.kind).map((id) => <button key={id} type="button" aria-pressed={s.layout === id} onClick={() => setSlide({ layout: id as LayoutId })} className="chip" title={L(LAYOUTS[id].hint)}>{L(LAYOUTS[id].label)}</button>)}
          </div>
          </>}
          {printed && <>
          <Sub>{L("زخرفة الخلفية")}</Sub>
          <div className="flex flex-wrap gap-2">
            {DECO_IDS.map((id) => <button key={id} type="button" aria-pressed={(spec.deco ?? "circles") === id} onClick={() => setSpec({ ...spec, deco: id })} className="chip">{L(DECO_LABELS[id])}</button>)}
          </div>
          </>}
          <Sub>{L("الإطار")}</Sub>
          <div className="flex flex-wrap gap-2">
            {FRAME_IDS.map((id) => <button key={id} type="button" aria-pressed={(spec.frame ?? "none") === id} onClick={() => setSpec({ ...spec, frame: id })} className="chip">{L(FRAME_LABELS[id])}</button>)}
          </div>
          {!printed && <>
          <Sub>{L("ملصق بالزاوية")}</Sub>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!s.sticker} onClick={() => setSlide({ sticker: null })} className="chip">{L("بدون")}</button>
            {STICKER_IDS.map((id) => <button key={id} type="button" aria-pressed={s.sticker?.kind === id} onClick={() => setSlide({ sticker: { kind: id, text: s.sticker?.text || L("جديد") } })} className="chip">{L(STICKER_LABELS[id])}</button>)}
          </div>
          {s.sticker && <input value={s.sticker.text} maxLength={24} onChange={(e) => setSlide({ sticker: { ...s.sticker!, text: e.target.value } })} className="field py-2.5" aria-label={L("نص الملصق")} />}
          </>}
          {!printed && <>
          <Sub>{L("أسلوب الأيقونات")}</Sub>
          <div className="flex flex-wrap gap-2">
            {ICON_STYLES.map(([id, l]) => <button key={id} type="button" aria-pressed={(spec.icons ?? "line") === id} onClick={() => setSpec({ ...spec, icons: id })} className="chip">{L(l)}</button>)}
          </div>
          {spec.icons === "3d" && (() => {
            const need = usedIcons(spec).filter((id) => !spec.icon3d?.[id]);
            return (
              <div className="flex flex-col gap-2 rounded-2xl bg-tint p-3 text-[14px]">
                {need.length > 0
                  ? <span>{Object.keys(spec.icon3d ?? {}).length ? LT(`فيه ${need.length} أيقونات جديدة ما انرسمت.`, `${need.length} new icons haven't been drawn yet.`) : L("الأيقونات الـ 3D تنرسم بالذكاء الاصطناعي بألوان تصميمك.")}</span>
                  : <span>{L("✓ الأيقونات الـ 3D جاهزة. إذا غيّرت الألوان، ارسمها من جديد.")}</span>}
                <button type="button" disabled={!!busy} onClick={async () => {
                  const d = await call<{ icon3d: Record<string, DImg> }>("icons3d", { spec }, "icons3d");
                  if (d) setSpec((p) => ({ ...p, icon3d: { ...(p.icon3d ?? {}), ...d.icon3d } }));
                }} className="btn btn-primary self-start px-4 py-2 text-sm">{busy === "icons3d" ? L("جاري الرسم… (دقيقة تقريباً)") : LT(`✨ ${need.length ? "ارسم" : "أعد رسم"} الأيقونات 3D (${picCost} ريشة)`, `✨ ${need.length ? "Draw" : "Redraw"} 3D icons (${picCost} credits)`)}</button>
              </div>
            );
          })()}
          <Sub>{L("الخط")}</Sub>
          <FontPicker value={spec.font} onChange={(id) => setSpec({ ...spec, font: id })} />
          </>}
          <Sub>{L("المقاس")}</Sub>
          <div className="flex flex-wrap gap-2">
            {spec.kind !== "bcard" && spec.kind !== "invite" && ASPECTS.map(([a, l]) => <button key={a} type="button" aria-pressed={spec.aspect === a} onClick={() => setSpec({ ...spec, aspect: a })} className="chip">{L(l)}</button>)}
          </div>
        </Card>

        <Card more title={L("الألوان")} icon="🖌️">
          {brandVariants(kit?.colors).length > 0 && <>
            <Sub>{L("ألوان هويتك (3 أشكال من نفس اللون)")}</Sub>
            <div className="flex flex-wrap gap-2">
              {brandVariants(kit?.colors).map((p) => (
                <button key={p.name} type="button" onClick={() => setSpec({ ...spec, colors: p.colors })} className="flex items-center gap-1.5 rounded-full border border-gold-500 bg-white py-1 pe-3 ps-1 text-[13px] font-semibold">
                  <span className="flex overflow-hidden rounded-full">{[p.colors.bg, p.colors.accent, p.colors.ink].map((c, i) => <span key={i} className="h-6 w-4" style={{ background: c }} />)}</span>{L(p.name)}
                </button>
              ))}
            </div>
          </>}
          <Sub>{L("لوحات جاهزة")}</Sub>
          <div className="flex flex-wrap gap-2">
            {[...(designPack(spec.industry)?.palettes ?? []).map((colors, i) => ({ name: `${L("مجالك")} ${i + 1}`, colors })), ...PALETTES].map((p) => (
              <button key={L(p.name)} type="button" onClick={() => setSpec({ ...spec, colors: p.colors })} title={L(p.name)} className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pe-3 ps-1 text-[13px]">
                <span className="flex overflow-hidden rounded-full">{[p.colors.bg, p.colors.accent, p.colors.ink].map((c) => <span key={c} className="h-6 w-4" style={{ background: c }} />)}</span>{L(p.name)}
              </button>
            ))}
          </div>
          {kit && <button type="button" onClick={applyBrand} className="btn btn-outline self-start px-4 py-2 text-sm">{L("✨ طبّق هويتي (ألوان، خط، شعار)")}</button>}
          <Sub>{L("لون كل جزء")}</Sub>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(Object.keys(COLOR_LABELS) as (keyof DColors)[]).map((k) => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-[14px]">
                {L(COLOR_LABELS[k])}
                <input type="color" value={spec.colors[k]} onChange={(e) => setColor(k, e.target.value)} aria-label={L(COLOR_LABELS[k])} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
              </label>
            ))}
          </div>
        </Card>

        <Card more title={L("النصوص")} icon="✏️">
          <div className="flex flex-col gap-2 rounded-2xl bg-tint p-3">
            <Sub>{L("لوّن كلمة: حدّدها داخل أي خانة نص، وبعدين اختر اللون")}</Sub>
            <div className="flex flex-wrap items-center gap-2">
              {COLS.map((h) => <button key={h} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => colorSel(h)} aria-label={h} className="h-8 w-8 rounded-full border border-black/20" style={{ background: h }} />)}
              <label className="flex h-8 cursor-pointer items-center gap-1 rounded-full border border-black/20 bg-white px-2 text-[12px] text-black">{L("لون آخر")}<input type="color" className="h-5 w-6 cursor-pointer border-0 p-0" onChange={(e) => colorSel(e.target.value.toUpperCase())} /></label>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => colorSel(null)} className="chip">{L("بدون لون")}</button>
            </div>
            <p className="text-[12px] text-subtle">{colHint || L("الكلمة الملوّنة تظهر داخل الخانة هيك {{لون|كلمة}}، لا تحذف الأقواس. ولتلوين نص كامل: فعّل «تحريك العناصر» واختر العنصر.")}</p>
          </div>
          {text("kicker", L("سطر صغير فوق العنوان"), 110)}
          {uses.has("title") && text("title", L("العنوان"), 150)}
          {text("highlight", L("الجزء الملوّن من العنوان"), 110)}
          {text("body", s.layout === "quote" ? L("النص أو النصيحة") : L("الوصف"), 520, 3)}
          {uses.has("stat") && (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("الرقم الكبير")}</span><input value={s.stat?.value ?? ""} maxLength={8} onChange={(e) => setSlide({ stat: { ...(s.stat ?? { value: "" }), value: e.target.value } })} className="field py-2.5" placeholder="30%" /></label>
              <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("تحته")}</span><input value={s.stat?.label ?? ""} maxLength={40} onChange={(e) => setSlide({ stat: { ...(s.stat ?? { value: "" }), label: e.target.value } })} className="field py-2.5" /></label>
            </div>
          )}
          {uses.has("items") && <><Sub>{s.layout === "point" ? L("الأيقونة والنقاط") : L("المزايا")}</Sub><ListEdit list={s.items ?? []} onChange={(items) => setSlide({ items })} max={s.layout === "bento" || s.layout === "point" ? 4 : s.layout === "split" ? 5 : 6} placeholder={L("ميزة")} /></>}
          {uses.has("meta") && <><Sub>{L("التفاصيل (تاريخ، وقت، مكان، هاتف)")}</Sub><ListEdit list={s.meta ?? []} onChange={(meta) => setSlide({ meta })} max={spec.kind === "bcard" ? 5 : 4} placeholder={L("تفصيل")} quick={spec.kind !== "bcard" ? [["calendar", L("التاريخ")], ["clock", L("الوقت")], ["map-pin", L("المكان")], ["phone", L("الهاتف")]] : undefined} /></>}
          {uses.has("date") && (
            <div className="grid grid-cols-3 gap-2">
              {(["day", "month", "weekday"] as const).map((k, i) => (
                <label key={k} className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{[L("اليوم"), L("الشهر"), L("اسم اليوم")][i]}</span>
                  <input value={s.date?.[k] ?? ""} maxLength={14} onChange={(e) => { const d = { day: "", month: "", ...(s.date ?? {}), [k]: e.target.value }; setSlide({ date: d.day ? d : { ...d } }); }} className="field py-2.5" /></label>
              ))}
            </div>
          )}
          {uses.has("price") && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["value", "currency", "old", "note"] as const).map((k, i) => (
                <label key={k} className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{[L("السعر"), L("العملة"), L("السعر القديم"), L("ملاحظة")][i]}</span>
                  <input value={s.price?.[k] ?? ""} maxLength={k === "note" ? 60 : 12} onChange={(e) => setSlide({ price: { value: "", ...(s.price ?? {}), [k]: e.target.value } })} className="field py-2.5" /></label>
              ))}
            </div>
          )}
          {text("badge", L("الشارة"), 60)}
          {text("cta", L("الزر"), 60)}
          {uses.has("person") && (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("اسم الشخص")}</span><input value={s.person?.name ?? ""} maxLength={40} onChange={(e) => setSlide({ person: { ...(s.person ?? { name: "" }), name: e.target.value } })} className="field py-2.5" /></label>
              <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("صفته")}</span><input value={s.person?.role ?? ""} maxLength={40} onChange={(e) => setSlide({ person: { ...(s.person ?? { name: "" }), role: e.target.value } })} className="field py-2.5" /></label>
            </div>
          )}
        </Card>

        {!printed && <Card more title={L("صندوق مميّز (شهادة، ضمان، ميزة)")} icon="🏅">
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!s.note} onClick={() => setSlide({ note: null })} className="chip">{L("بدون")}</button>
            <button type="button" aria-pressed={!!s.note} onClick={() => setSlide({ note: s.note ?? { text: L("مع الحصول على شهادة معتمدة"), at: "bl", look: "royal" } })} className="chip">{L("إضافة صندوق")}</button>
          </div>
          {s.note && (
            <>
              <textarea rows={2} maxLength={200} value={s.note.text} onFocus={(e) => { lastF.current = { el: e.currentTarget, key: "note" }; }} onChange={(e) => setSlide({ note: { ...s.note!, text: e.target.value } })} className="field" aria-label={L("نص الصندوق")} />
              <Sub>{L("المكان")}</Sub>
              <div className="flex flex-wrap gap-2">{NOTE_ATS.map((id) => <button key={id} type="button" aria-pressed={s.note!.at === id} onClick={() => setSlide({ note: { ...s.note!, at: id } })} className="chip">{L(NOTE_AT_LABELS[id])}</button>)}</div>
              <Sub>{L("الشكل")}</Sub>
              <div className="flex flex-wrap gap-2">{NOTE_LOOKS.map((id) => <button key={id} type="button" aria-pressed={s.note!.look === id} onClick={() => setSlide({ note: { ...s.note!, look: id } })} className="chip">{L(NOTE_LOOK_LABELS[id])}</button>)}</div>
            </>
          )}
        </Card>}

        <Card more title={L("الصور والشعار")} icon="🖼️">
          {uses.has("photo") && (
            <div className="flex flex-col gap-3">
              <Sub>{L("صورة")} {spec.slides.length > 1 ? L("الشريحة") : L("التصميم")}</Sub>
              <div className="flex flex-wrap items-center gap-3">
                {s.photo?.url && (<img src={s.photo.url} alt="" className="h-20 w-20 rounded-xl object-cover" />)}
                <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{L("⬆️ ارفع صورة")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0], (photo) => setSlideRoom({ photo }, "photo"))} /></label>
                {s.photo && <button type="button" onClick={() => setSlide({ photo: null })} className="text-sm text-red-700 underline">{L("إزالة الصورة")}</button>}
              </div>
              <div className="flex flex-col gap-2 rounded-2xl bg-tint p-3">
                <span className="text-[14px] font-semibold">{L("أو ولّد صورة بالذكاء الاصطناعي")}</span>
                {s.photo && <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={useRef_} onChange={(e) => setUseRef(e.target.checked)} className="h-4 w-4 accent-navy-700" />{L("حط منتجي (الصورة الحالية) بمشهد احترافي جديد")}</label>}
                <textarea rows={2} maxLength={600} value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} className="field" placeholder={L("اوصف الصورة: طبق مشاوي على فحم، إضاءة دافئة، لقطة من فوق")} />
                {!(useRef_ && s.photo) && <label className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold">{L("أسلوب الصورة")}</span>
                  <select value={imgStyle} onChange={(e) => setImgStyle(e.target.value)} className="field py-2 text-sm">{DESIGN_IMG_STYLES.map((x) => <option key={x[0]} value={x[0]}>{L(x[1])}</option>)}</select></label>}
                <div className="flex flex-wrap gap-2">
                  {[1, 3].map((n) => (
                    <button key={n} type="button" disabled={!!busy || imgPrompt.trim().length < 3} onClick={async () => {
                      const d = await call<{ img: DImg; imgs: DImg[] }>("image", { index: cur, prompt: imgPrompt, n, imgStyle, spec: { aspect: spec.aspect }, ref: useRef_ && s.photo ? { path: s.photo.path, bucket: s.photo.bucket } : null }, "image");
                      if (!d) return;
                      if (n === 1 || d.imgs.length < 2) { setVariants([]); setSlide({ photo: d.img, imagePrompt: imgPrompt }); }
                      else { setVariants(d.imgs); setSlide({ photo: d.imgs[0], imagePrompt: imgPrompt }); }
                    }} className={`btn ${n === 1 ? "btn-primary" : "btn-outline"} self-start px-4 py-2 text-sm`}>{busy === "image" ? L("جاري التوليد…") : n === 1 ? LT(`✨ ولّد الصورة (${picCost} ريشة)`, `✨ Generate image (${picCost} credits)`) : LT(`٣ خيارات (${picCost * 3} ريشة)`, `3 options (${picCost * 3} credits)`)}</button>
                  ))}
                </div>
                {variants.length > 1 && <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold">{L("اختر الأنسب:")}</span>
                  <div className="flex flex-wrap gap-2">{variants.map((v, k) => (<button key={k} type="button" onClick={() => setSlide({ photo: v, imagePrompt: imgPrompt })} className={`overflow-hidden rounded-xl border-2 ${s.photo?.path === v.path ? "border-navy-700" : "border-transparent"}`}><img src={v.url} alt="" className="h-24 w-20 object-cover" /></button>))}</div></div>}
              </div>
            </div>
          )}
          {uses.has("person") && s.person && (
            <div className="flex flex-wrap items-center gap-3">
              <Sub>{L("صورة الشخص")}</Sub>
              {s.person.photo?.url && (<img src={s.person.photo.url} alt="" className="h-14 w-14 rounded-full object-cover" />)}
              <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{L("⬆️ ارفع")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0], (photo) => setSlideRoom({ person: { ...s.person!, photo } }, "person"))} /></label>
              {s.person.photo && <button type="button" onClick={() => setSlide({ person: { ...s.person!, photo: null } })} className="text-sm text-red-700 underline">{L("إزالة")}</button>}
            </div>
          )}
          <Sub>{L("الشعار والحساب")}</Sub>
          <div className="flex flex-wrap items-center gap-3">
            {spec.brand.logo?.url && (<img src={spec.brand.logo.url} alt={L("الشعار")} className="h-12 max-w-[120px] rounded-lg bg-tint object-contain p-1" />)}
            <label className="btn btn-outline cursor-pointer px-4 py-2 text-sm">{spec.brand.logo ? L("تغيير الشعار") : L("⬆️ ارفع شعار")}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} /></label>
            {spec.brand.logo && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={spec.brand.showLogo} onChange={(e) => setSpec({ ...spec, brand: { ...spec.brand, showLogo: e.target.checked } })} className="h-4 w-4 accent-navy-700" />{L("اعرض الشعار")}</label>}
            {spec.brand.logo && spec.brand.showLogo && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={!!spec.brand.box} onChange={(e) => setSpec({ ...spec, brand: { ...spec.brand, box: e.target.checked ? DEFAULT_LOGO_BOX : null } })} className="h-4 w-4 accent-navy-700" />{L("تحريك وتكبير حر")}</label>}
          </div>
          {spec.brand.box && spec.brand.logo && spec.brand.showLogo && <LogoSize box={spec.brand.box} onChange={(box) => setSpec({ ...spec, brand: { ...spec.brand, box } })} />}
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("اسم النشاط")}</span><input value={spec.brand.name ?? ""} maxLength={50} onChange={(e) => setSpec({ ...spec, brand: { ...spec.brand, name: e.target.value } })} className="field py-2.5" /></label>
            <label className="flex flex-col gap-1.5"><span className="text-[14px] font-semibold">{L("الحساب أو الرقم")}</span><input dir="auto" value={spec.brand.handle ?? ""} maxLength={60} onChange={(e) => setSpec({ ...spec, brand: { ...spec.brand, handle: e.target.value } })} className="field py-2.5" /></label>
          </div>
          {busy === "upload" && <p className="text-[14px] text-subtle">{L("جاري الرفع…")}</p>}
        </Card>

        <Card more title={L("عدّل بالذكاء الاصطناعي")} icon="🪄">
          <textarea rows={3} maxLength={800} value={instruction} onChange={(e) => setInstruction(e.target.value)} className="field"
            placeholder={L("مثال: خلّ العنوان أقوى وأقصر، وغيّر الألوان لستايل فخم داكن، وأضف شريحة عن التوصيل")} />
          <button type="button" disabled={!!busy || instruction.trim().length < 3} onClick={async () => {
            const d = await call<{ spec: DesignSpec }>("revise", { instruction, spec }, "revise");
            if (d) { setSpec(d.spec); setCur(Math.min(cur, d.spec.slides.length - 1)); setInstruction(""); }
          }} className="btn btn-primary self-start px-5 py-2.5">{busy === "revise" ? L("شاهين يعدّل…") : LT(`طبّق التعديل (${editCost} ريشة)`, `Apply edit (${editCost} credits)`)}</button>
        </Card>

        {!printed && <Card more title={L("الكابشن")} icon="📝">
          <textarea rows={5} maxLength={2200} value={caption} onChange={(e) => spec.kind === "carousel" ? setSpec({ ...spec, caption: e.target.value }) : setSlide({ caption: e.target.value })} className="field" placeholder={L("نص المنشور اللي ينكتب تحت التصميم")} />
          <button type="button" onClick={() => { navigator.clipboard?.writeText(caption).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }} className="btn btn-outline self-start px-4 py-2 text-sm">{copied ? L("✓ انتسخ") : L("📋 نسخ الكابشن")}</button>
        </Card>}

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-800">{L(error)}</p>}
        <button type="button" disabled={!!busy} onClick={async () => {
          const d = await call<{ ok: boolean }>("export", { spec }, "export");
          if (d) { setSent(true); setRender({ status: "queued", progress: 0, files: [] }); }
        }} className="btn btn-gold sticky bottom-3 z-30 py-4 text-[17px] shadow-lg">{busy === "export" ? L("جاري الإرسال…") : LT(`⬇️ صدّر ${spec.slides.length > 1 ? `${spec.slides.length} صور` : "الصورة"} PNG (مجاناً)`, `⬇️ Export ${spec.slides.length > 1 ? `${spec.slides.length} images` : "image"} as PNG (free)`)}</button>
      </div>
    </div>
    </>
  );
}

/** Posts: the customer sees only 3 designs that fit his idea (one per identity of his field), not the whole catalogue. */
function StyleGallery({ spec, onPick, identityId, variants = [] }: { spec: DesignSpec; identityId?: string; variants?: { name: string; colors: DColors }[]; onPick: (st: ReturnType<typeof stylesFor>[number]) => void }) {
  const posts = spec.kind !== "bcard" && spec.kind !== "invite";
  if (!posts) return <StyleGalleryAll spec={spec} identityId={identityId} onPick={onPick} />;
  const field = spec.industry && industryById(spec.industry) && spec.industry !== "other" ? spec.industry : "all";
  const lib = field !== "all" ? libraryOf(field) : [];
  const seed = Array.from(`${spec.slides[0]?.title ?? ""}${spec.slides[0]?.kicker ?? ""}`).reduce((a, c) => a + c.charCodeAt(0), 0);
  const hasPhoto = !!spec.slides[0]?.photo;
  const pool = lib.length ? lib : [];
  const three: ReturnType<typeof stylesFor> = [];
  if (pool.length) {
    for (let k = 0; k < pool.length && three.length < 3; k++) {
      const idn = pool[(seed + k * 3) % pool.length];
      const sts = identityStyles(idn).filter((st) => !hasPhoto || !st.r || RECIPES[st.r]?.ph !== "none");
      if (sts.length) three.push(sts[(seed + k) % sts.length]);
    }
  }
  if (three.length < 3) {
    const extra = stylesFor(spec.kind).filter((x) => field === "all" || styleSuitsField(x, field));
    for (let k = 0; k < extra.length && three.length < 3; k++) three.push(extra[(seed + k * 7) % extra.length]);
  }
  if (!three.length) return null;
  // the customer's own colour: the 3 designs come in 3 looks of his brand colour (colour background, white background, deep shade)
  const shown = three.map((st, i) => (variants.length ? { ...st, colors: variants[i % variants.length].colors } : st));
  return (
    <Card more title={L("اختر تصميمك")} icon="✨">
      <p className="text-[13px] text-subtle">{L("هذي 3 تصاميم مناسبة لفكرتك. اضغط على اللي يعجبك ونصوصك ما تتغير.")}</p>
      <div className={`grid gap-2.5 ${spec.kind === "carousel" && spec.slides.length > 1 ? "grid-cols-1" : "grid-cols-3"}`}>
        {shown.map((st) => {
          const two = spec.kind === "carousel" && spec.slides.length > 1;
          const prevFull = applyStyle(spec, st);
          const prev = { ...prevFull, slides: prevFull.slides.slice(0, two ? 2 : 1) };
          return (
            <button key={st.id} type="button" onClick={() => onPick(st)} className="group flex flex-col gap-1 rounded-xl border border-line bg-white p-1.5 text-start hover:border-gold-500" title={st.name}>
              <div className="pointer-events-none flex gap-1 overflow-hidden rounded-lg">{prev.slides.map((_, k) => <div key={k} className="min-w-0 flex-1"><DesignView spec={prev} index={k} /></div>)}</div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function StyleGalleryAll({ spec, onPick, identityId }: { spec: DesignSpec; identityId?: string; onPick: (st: ReturnType<typeof stylesFor>[number]) => void }) {
  const posts = spec.kind !== "bcard" && spec.kind !== "invite";
  // «هويتك»: the posts of the identity this customer was given in his field (same look, one per kind of post)
  void identityId;
  const all = stylesFor(spec.kind);
  const [n, setN] = useState(12);
  const [group, setGroup] = useState<string>("all");
  const key = (x: (typeof all)[number]) => (posts ? x.cat ?? "" : x.front);
  const groups = Array.from(new Set(all.map(key)));
  const [field, setField] = useState<string>(spec.industry && industryById(spec.industry) && spec.industry !== "other" ? spec.industry : "all");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // the whole library of the picked field (every identity of it) comes first
  const lib: ReturnType<typeof stylesFor> = posts && field !== "all" ? libraryOf(field).flatMap((x) => identityStyles(x)) : [];
  const list = posts ? [...lib, ...all.filter((x) => field === "all" || styleSuitsField(x, field))] : all.filter((x) => group === "all" || key(x) === group);
  if (all.length === 0) return null;
  return (
    <Card more title={LT(`ستايلات جاهزة (${all.length})`, `Ready styles (${all.length})`)} icon="✨">
      <p className="text-[13px] text-subtle">{L("اضغط أي ستايل ويتطبق على نصوصك بالضبط، ونصوصك ما تتغير. تقدر تعدّل كل شي بعدها.")}</p>
      {posts ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" aria-pressed={field === "all"} onClick={() => { setField("all"); setN(12); setOpen(false); }} className="chip">{L("الكل")}</button>
            <button type="button" aria-pressed={field !== "all"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="chip">{field === "all" ? L("المهنة") : L(industryById(field)?.label ?? "")} ▾</button>
          </div>
          {open && (
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-2xl border border-line bg-white p-2.5">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ابحث عن مهنتك…")} className="field py-2" aria-label={L("ابحث عن مهنتك")} />
              {[...new Set(INDUSTRIES.map((i) => i.group))].map((g) => {
                const items = INDUSTRIES.filter((i) => i.group === g && i.id !== "other" && industryMatches(i, q));
                return items.length ? (
                  <div key={g} className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-subtle">{L(g)}</span>
                    <div className="flex flex-wrap gap-1.5">{items.map((i) => <button key={i.id} type="button" aria-pressed={field === i.id} onClick={() => { setField(i.id); setN(12); setOpen(false); setQ(""); }} className="chip">{L(i.label)}</button>)}</div>
                  </div>
                ) : null;
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={group === "all"} onClick={() => { setGroup("all"); setN(12); }} className="chip">{L("الكل")}</button>
        {groups.map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => { setGroup(g); setN(12); }} className="chip">{L(LAYOUTS[g as keyof typeof LAYOUTS].label)}</button>)}
      </div>
      )}
      <div className={`grid gap-2.5 ${spec.kind === "carousel" && spec.slides.length > 1 ? "grid-cols-2" : "grid-cols-3"}`}>
        {list.slice(0, n).map((st) => {
          const two = spec.kind === "carousel" && spec.slides.length > 1;
          const prevFull = applyStyle(spec, st);
          const prev = { ...prevFull, slides: prevFull.slides.slice(0, two ? 2 : 1) };
          return (
            <button key={st.id} type="button" onClick={() => onPick(st)} className="group flex flex-col gap-1 rounded-xl border border-line bg-white p-1.5 text-start hover:border-gold-500" title={st.name}>
              <div className="pointer-events-none flex gap-1 overflow-hidden rounded-lg">{prev.slides.map((_, k) => <div key={k} className="min-w-0 flex-1"><DesignView spec={prev} index={k} /></div>)}</div>
              <span className="truncate px-1 text-[12px] font-semibold">{L(st.name)}</span>
            </button>
          );
        })}
      </div>
      {n < list.length && <button type="button" onClick={() => setN(n + 12)} className="btn btn-outline self-center px-5 py-2 text-sm">{LT(`عرض المزيد (${list.length - n})`, `Show more (${list.length - n})`)}</button>}
    </Card>
  );
}
