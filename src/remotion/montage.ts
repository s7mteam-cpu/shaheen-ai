/** Smart montage = the customer's own footage + an edit plan (data). Player previews it, the worker renders it. */
import { ICONS, dimensions, type Aspect, type IconName } from "./spec";
import { cleanLook, type SiteLook } from "./siteStyles";
import { DOODLES } from "./doodles";
import { CHARS, MOODS, POSES, type CharName, type Mood, type Pose } from "./characters";

export type Word = { t: string; s: number; e: number };          // source seconds
export type Seg = { s: number; e: number };                       // kept source range, in output order
export type TitleStyle = "kinetic" | "pill" | "lower" | "editorial" | "marker" | "typewriter";
export type Title = { text: string; at: number; dur: number; pos: "top" | "center"; style?: TitleStyle; hl?: string; sub?: string }; // output seconds (video part)
export const TITLE_STYLES: [TitleStyle, string][] = [["kinetic", "حركي كبير"], ["editorial", "مجلّة"], ["pill", "شارة ملوّنة"], ["lower", "شريط سفلي"], ["marker", "قلم تظليل"], ["typewriter", "آلة كاتبة"]];
export type Zoom = { at: number; dur: number; scale: number };    // output seconds (video part)
export type CaptionStyle = "karaoke" | "box" | "minimal" | "pop" | "highlight" | "neon" | "outline";
export const CAPTION_STYLES: [CaptionStyle, string][] = [["karaoke", "كلمة كلمة ملوّنة"], ["pop", "كلمتين كبار تنط"], ["highlight", "الكلمة بخلفية ملوّنة"], ["box", "داخل صندوق"], ["neon", "نيون مضيء"], ["outline", "إطار عريض"], ["minimal", "بسيطة"]];
export type CaptionPos = "bottom" | "lower" | "middle" | "top";
/** Height of the caption line (0..1 from the top) for each preset; bottom keeps its own padding. */
export const CAPTION_Y: Record<Exclude<CaptionPos, "bottom">, number> = { top: 0.2, middle: 0.55, lower: 0.68 };
export type Transition = "none" | "flash" | "zoom" | "whip" | "blur" | "slide" | "spin" | "glitch" | "shake" | "dip";
export const TRANSITIONS: [Transition, string][] = [["none", "بدون"], ["whip", "سحبة سريعة"], ["slide", "انزلاق"], ["zoom", "زووم سريع"], ["spin", "دوران"], ["glitch", "تشويش رقمي"], ["shake", "هزّة"], ["blur", "تمويه ناعم"], ["flash", "وميض أبيض"], ["dip", "تعتيم أسود"]];
export type Corner = "tl" | "tr" | "bl" | "br";
export type Emoji = { e: string; at: number; dur: number }; // output seconds (video part)

export type MontageSpec = {
  src: string;          // signed URL (refreshed on every load / render)
  srcPath: string;      // storage path in "uploads"
  srcW: number;
  srcH: number;
  aspect: Aspect;
  font: string;
  colors: { text: string; accent: string; bg: string };
  captions: { on: boolean; style: CaptionStyle; shadow?: boolean; pos?: CaptionPos; x?: number | null; y?: number | null }; // x/y: free placement (centre, 0..1) dragged in the studio
  segments: Seg[];
  words: Word[];
  titles: Title[];
  zooms: Zoom[];
  intro: { on: boolean; title: string; subtitle: string };
  outro: { on: boolean; title: string; subtitle: string };
  music?: Music | null;
  // Pro touches (optional so older drafts keep working)
  transition?: Transition;                                       // at every cut / clip change
  opus?: string;                                                 // (310) a real Opus transition at every cut ("mix" = a different one each cut); old «transition» is then off
  logo?: { path: string; url: string; on: boolean; pos: Corner; box?: { x: number; y: number; w: number } | null } | null;
  emojis?: Emoji[];
  sfx?: boolean;                                                  // whoosh on titles/cuts, pop on emojis
  progress?: boolean;                                             // thin progress bar on top
  broll?: BRoll[];                                                // extra shots shown over the speech
  els?: import("./spec").ElEdit[];                                    // elements moved / resized / hidden by clicking them in the studio
  grain?: number;                                                 // film grain 0 (off) .. 1 (strong)
  stickers?: Sticker[];                                           // animated stickers (arrows, badges, highlight circles…)
  beats?: number[];                                               // music beats, seconds on the whole timeline
  beatFx?: BeatFx;                                                // what happens on every beat
  subs2?: { lang: string; on: boolean; lines: { s: number; e: number; t: string }[] } | null; // second-language subtitles
  face?: { t: number; x: number; y: number }[];                  // face track (source seconds, 0..1) for auto-reframe
  track?: boolean;                                                // follow the face when cropping
  titleY?: number;                                                // all titles: vertical place 0..1 (default: each style's own)
  grade?: Grade;                                                  // colour look
  autoBright?: number;                                            // brightness fix measured on the footage (1 = none)
  videoVolume?: number;                                           // original sound level 0..1
  vo?: { path: string; url: string; on: boolean; words: Word[]; text?: string; voice?: string } | null; // voice-over (words in output seconds of the video part)
  drift?: boolean;                                                // slow cinematic push-in on every shot
  vignette?: boolean;                                             // soft dark edges
  layout?: Layout;                                                // full screen, or graphics panel + speaker (split)
  panel?: "light" | "dark";                                       // look of the graphics panel in split layout
  board?: BoardStyle;                                             // background pattern of the panel
  dstyle?: DStyle;
  /** text above the drawing in every scene, and its size, for the whole video (one setting, not per scene) */
  tpos?: "top";
  tscale?: number;                                                // look of the hand-drawn pictures
  cstyle?: DStyle;                                                // look of the cartoon character (separate from the pictures and the board)
  graphics?: Graphic[];                                           // animated scenes synced to the speech
  quality?: "1080" | "4k";                                         // export size
  domain?: string;                                                // field from the playbook (education, restaurant…)
  illus?: string;                                                 // default illustration style for AI-drawn scenes
  mapBase?: string;                                               // base URL of the map tile proxy (set by the server)
  borrowed?: string[];                                            // scenes the AI borrowed from other fields' packs (for the library report)
};

/** Split = animated graphics on top (or the side) and the speaker below — the "explainer reel" look. */
/** Look of the hand-drawn pictures (doodles). */
export type DStyle = "marker" | "neon" | "chalk" | "shadow" | "blueprint" | "glass" | "clay";
export const DSTYLES: [DStyle, string][] = [["marker", "ماركر ملوّن"], ["neon", "نيون مضيء"], ["chalk", "سبورة طباشير"], ["shadow", "ظل أسود (سيلويت)"], ["blueprint", "مخطط هندسي"], ["glass", "زجاج ثلاثي الأبعاد"], ["clay", "صلصال (كلاي ميشن)"]];
/** The board each look sits best on. */
export const DSTYLE_BOARD: Partial<Record<DStyle, BoardStyle>> = { neon: "night", chalk: "chalk", blueprint: "blueprint", shadow: "paper", glass: "night", clay: "pastel" };
export type Layout = "full" | "split" | "circle" | "corner" | "card" | "dynamic" | "board"; // board = no footage (animated lesson)
export const LAYOUTS: [Layout, string][] = [["full", "ملء الشاشة"], ["split", "مقسومة: رسوم فوق وأنت تحت"], ["dynamic", "ذكي: تصغر لدائرة لما يطلع مشهد"], ["circle", "أنت داخل دائرة"], ["corner", "أنت بمربع صغير بالزاوية"], ["card", "أنت ببطاقة بحواف ناعمة"]];
export type GraphicKind = "headline" | "timer" | "counter" | "steps" | "compare" | "icon" | "flow" | "checklist" | "bars" | "donut" | "line" | "quote" | "arrow"
  | "definition" | "quiz" | "truefalse" | "timeline" | "cycle" | "mindmap" | "proscons" | "equation" | "fraction" | "vocab" | "pyramid" | "table" | "fillblank"
  | "scene" | "cube" | "globe" | "text3d" | "plot" | "geometry" | "burst" | "confetti" | "dotgrid" | "sketchbars"
  | "price" | "offer" | "menu" | "rating" | "testimonial" | "contact" | "specs" | "appointment" | "beforeafter" | "countdown" | "delivery" | "hours"
  | "doodle" | "character"
  | "dish" | "shine" | "mist" | "ecg" | "flight" | "scales" | "shutter" | "giftbox" | "house" | "ring" | "map" | "route" | "terrain" | "clip" | "site" | "opus";
export type Graphic = {
  kind: GraphicKind;
  at: number; dur: number;                 // output seconds (video part)
  text?: string;                           // main line / label
  hl?: string;                             // word(s) of text in the accent colour
  sub?: string;                            // small badge under the text
  value?: number;                          // timer seconds / counter target
  suffix?: string;                         // counter suffix (٪, ألف, +…)
  icon?: IconName;                         // icon / emoji graphic
  emoji?: string;
  items?: { label: string; icon?: IconName; value?: number; doodle?: string }[]; // steps, flow, checklist, bars (doodle row: one drawing per item)
  char2?: CharName; // second character that listens (two-person dialogue)
  char?: CharName; mood?: Mood; pose?: Pose; side?: "l" | "r"; tpos?: "top"; // character: who talks, how they feel, the gesture, which side
  place?: string;                          // terrain: place name (resolved to lat/lon on the server)
  lat?: number; lon?: number; zoom?: number; // terrain: centre and zoom of the real map
  mapmode?: "sat" | "relief";              // terrain: satellite photo or relief map
  doodle?: string;                         // doodle: name of the hand-drawn picture (doodles.ts)
  values?: number[];                       // line chart
  fx?: "marker" | "circle" | "underline" | "typewriter"; // headline effect on the hl word
  ty?: number;                             // scene text: vertical place 0..1 (default: top)
  shade?: boolean;                         // scene text: dark shade behind it (default on)
  ts?: number;                             // scene text: size multiplier
  prompt?: string;                         // scene: what to draw (English)
  q?: string;                              // clip: what to search for in the stock footage library (English keywords)
  credit?: string;                         // clip: who filmed it (shown small on the clip)
  cdur?: number;                           // clip: length of the stock clip in seconds (it loops if the scene is longer)
  photo?: number;                          // scene made from the customer's own photo: its number (1-6), swapped for `img` on the server
  page?: number;                           // site: the customer's own screenshot of an inner page (1-20) this sentence is about (the server fills `site`)
  sec?: number;                            // site: which section of the page the sentence is about (the writer picks it; the server fills `site`)
  site?: { y: number; y0: number; y2: number; w: number; h: number; dev: "phone" | "desktop"; host: string; look: SiteLook; b?: { y: number; w: number; h: number } }; // `b`: the same section in the second picture (`img2`: computer picture for tall videos, phone picture for wide ones) // site: where to scroll in the page picture (`img`), and how the scene looks
  img?: string;                            // scene: storage path in "results"
  oid?: string;                            // (311) opus: which Opus motion (id from the Opus catalog)
  otexts?: string[];                       // (311) opus: its texts, in the order of the motion's text props
  url?: string;                            // scene: signed URL (filled on load / render)
  img2?: string;                           // site: the other device's page picture (for the two-screens look)
  url2?: string;                           // site: its signed URL
  style?: string;                          // scene: illustration style
  shape?: "triangle" | "square" | "circle" | "hexagon"; // geometry
  bad?: string; good?: string;             // compare
};
export const GRAPHIC_KINDS: [GraphicKind, string][] = [
  ["headline", "عنوان متحرك كبير"], ["timer", "ساعة / مؤقّت"], ["counter", "رقم يعدّ"], ["steps", "خطوات مرقّمة"],
  ["compare", "خطأ ✗ / صح ✓"], ["icon", "أيقونة مع جملة"], ["flow", "سلسلة أيقونات بأسهم"], ["checklist", "قائمة صح"],
  ["bars", "رسم بياني أعمدة"], ["donut", "دائرة نسبة"], ["line", "خط صاعد"], ["quote", "اقتباس"], ["arrow", "سهم يأشّر"],
  ["definition", "تعريف مصطلح"], ["quiz", "سؤال اختيارات"], ["truefalse", "صح أو خطأ"], ["timeline", "خط زمني"], ["cycle", "دورة متكررة"],
  ["mindmap", "خريطة ذهنية"], ["proscons", "مزايا وعيوب"], ["equation", "معادلة / حساب"], ["fraction", "كسر بالدائرة"], ["vocab", "كلمة ومعناها"],
  ["pyramid", "هرم"], ["table", "جدول"], ["fillblank", "املأ الفراغ"],
  ["scene", "مشهد مرسوم بالذكاء الاصطناعي"], ["cube", "مكعب ثلاثي الأبعاد"], ["globe", "كرة أرضية تدور"], ["text3d", "نص ثلاثي الأبعاد"],
  ["plot", "رسم دالة رياضية"], ["geometry", "شكل هندسي"], ["burst", "ختم وانفجار «تم»"], ["confetti", "احتفال كونفيتي"], ["dotgrid", "شبكة نقاط متحركة"], ["sketchbars", "رسم بياني مرسوم باليد"], ["doodle", "رسمة متحركة تنرسم باليد"], ["character", "شخصية كرتون تتكلم"],
  ["price", "سعر قبل وبعد"], ["offer", "شارة خصم"], ["menu", "منيو بالأسعار"], ["rating", "تقييم بالنجوم"], ["testimonial", "رأي عميل"], ["contact", "بطاقة تواصل"],
  ["specs", "مواصفات بأيقونات"], ["appointment", "حجز موعد"], ["beforeafter", "قبل وبعد"], ["countdown", "العرض ينتهي بعد"], ["delivery", "توصيل"], ["hours", "ساعات العمل"],
  ["dish", "طبق ساخن بالبخار"], ["shine", "لمعة وبريق"], ["mist", "عطر ورذاذ"], ["ecg", "نبض القلب"], ["flight", "رحلة طيران"], ["scales", "ميزان العدالة"],
  ["shutter", "فلاش الكاميرا"], ["giftbox", "هدية تنفتح"], ["house", "بيت ينرسم ومفتاح"], ["ring", "حلقة تقدّم"],
  ["map", "خريطة ودبوس الموقع"], ["route", "طريق على الخريطة"], ["terrain", "خريطة حقيقية: أقمار صناعية / تضاريس"],
];
/** Board backgrounds — each lesson can look different. */
export type BoardStyle = "neon" | "soft" | "paper" | "grid" | "dots" | "notebook" | "chalk" | "blueprint" | "night" | "pastel" | "sunrise" | "sketch";
export const BOARD_STYLES: [BoardStyle, string][] = [["soft", "ناعم"], ["paper", "ورق"], ["grid", "مربعات"], ["dots", "نقاط"], ["notebook", "دفتر مسطّر"], ["chalk", "سبورة طباشير"], ["blueprint", "مخطط أزرق"], ["night", "ليلي"], ["neon", "نيون داكن"], ["pastel", "باستيل للأطفال"], ["sunrise", "شروق دافئ"], ["sketch", "مرسوم باليد"]];
export const DARK_BOARDS: BoardStyle[] = ["chalk", "blueprint", "night", "neon"];
export { ICONS };

/** Clean up graphics coming from the AI or the editor. */
/** The page-scroll data of a website scene, checked (it comes from stored videos, never trusted). */
function cleanSite(v: unknown): Graphic["site"] {
  const o = (v ?? null) as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return undefined;
  const n = (x: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number(x) || 0));
  const w = n(o.w, 100, 4000), h = n(o.h, 100, 40000);
  const bo = (o.b ?? null) as Record<string, unknown> | null;
  const b = bo && typeof bo === "object" ? { w: n(bo.w, 100, 4000), h: n(bo.h, 100, 40000), y: n(bo.y, 0, 40000) } : undefined;
  return { y: n(o.y, 0, h), y0: n(o.y0, 0, h), y2: n(o.y2, 0, h), w, h, ...(b ? { b } : {}), dev: o.dev === "desktop" ? "desktop" : "phone", host: String(o.host ?? "").replace(/[^\w.\-]/g, "").slice(0, 80), look: cleanLook(o.look) };
}
export function cleanGraphics(arr: unknown, len: number): Graphic[] {
  const kinds: string[] = [...GRAPHIC_KINDS.map((k) => k[0]), "clip", "site", "opus"];
  const icon = (v: unknown) => (ICONS as readonly string[]).includes(String(v)) ? (v as IconName) : undefined;
  const str = (v: unknown, n: number) => (v === undefined || v === null || v === "" ? undefined : String(v).slice(0, n));
  const c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const doodleName = (v: unknown) => (typeof v === "string" && v in DOODLES ? v : undefined);
  return (Array.isArray(arr) ? arr : []).slice(0, 24).map((x: Record<string, unknown>) => {
    const kind = kinds.includes(x?.kind as GraphicKind) ? (x.kind as GraphicKind) : "headline";
    const items = Array.isArray(x?.items) ? (x.items as unknown[]).slice(0, kind === "flow" ? 3 : kind === "mindmap" || kind === "table" || kind === "proscons" || kind === "menu" || kind === "specs" || kind === "hours" ? 6 : kind === "bars" || kind === "timeline" || kind === "cycle" || kind === "pyramid" ? 5 : 4).map((i) => typeof i === "string" ? { label: i.slice(0, 40) } : { label: String((i as { label?: unknown })?.label ?? "").slice(0, 40), icon: icon((i as { icon?: unknown })?.icon), value: Number.isFinite(Number((i as { value?: unknown })?.value)) ? Number((i as { value?: unknown }).value) : undefined, doodle: doodleName((i as { doodle?: unknown })?.doodle) }).filter((i) => i.label || i.icon || i.doodle).map((i) => { if (i.icon === undefined) delete i.icon; if (i.value === undefined) delete i.value; if (i.doodle === undefined) delete i.doodle; return i; }) : undefined;
    const g: Graphic = {
      kind, at: +c(Number(x?.at) || 0, 0, Math.max(0, len - 0.5)).toFixed(2), dur: +c(Number(x?.dur) || 2.5, 1, 8).toFixed(2),
      text: str(x?.text, 70), hl: str(x?.hl, 30), sub: str(x?.sub, 40),
      value: Number.isFinite(Number(x?.value)) && x?.value !== undefined && x?.value !== null && x?.value !== "" ? c(Number(x.value), 0, 1e9) : undefined,
      place: str(x?.place, 60), lat: Number.isFinite(Number(x?.lat)) && x?.lat !== undefined && x?.lat !== null && x?.lat !== "" ? c(Number(x.lat), -85, 85) : undefined, lon: Number.isFinite(Number(x?.lon)) && x?.lon !== undefined && x?.lon !== null && x?.lon !== "" ? c(Number(x.lon), -180, 180) : undefined, zoom: Number.isFinite(Number(x?.zoom)) && x?.zoom ? c(Math.round(Number(x.zoom)), 3, 15) : undefined, mapmode: x?.mapmode === "relief" ? "relief" : x?.mapmode === "sat" ? "sat" : undefined,
      doodle: doodleName(x?.doodle), char: (Object.keys(CHARS) as CharName[]).find((k) => k === x?.char), char2: (Object.keys(CHARS) as CharName[]).find((k) => k === x?.char2), mood: MOODS.find((k) => k === x?.mood), pose: POSES.find((k) => k === x?.pose), side: x?.side === "l" ? "l" : x?.side === "r" ? "r" : undefined, tpos: x?.tpos === "top" ? "top" : undefined, suffix: str(x?.suffix, 12), icon: icon(x?.icon), emoji: str(x?.emoji, 4), items,
      bad: str(x?.bad, 50), good: str(x?.good, 50),
      values: Array.isArray(x?.values) ? (x.values as unknown[]).slice(0, 12).map(Number).filter(Number.isFinite) : undefined,
      fx: (["marker", "circle", "underline", "typewriter"] as const).find((f) => f === x?.fx),
      q: str(x?.q, 400), credit: str(x?.credit, 80), cdur: Number.isFinite(Number(x?.cdur)) && x?.cdur !== undefined && x?.cdur !== null && x?.cdur !== "" ? c(Number(x.cdur), 0.5, 600) : undefined,
      photo: Number.isFinite(Number(x?.photo)) && x?.photo !== undefined && x?.photo !== null && x?.photo !== "" ? c(Math.round(Number(x.photo)), 1, 6) : undefined,
      prompt: str(x?.prompt, 400), img: typeof x?.img === "string" && /^[\w-]+\/[\w./-]+$/.test(x.img as string) ? (x.img as string) : undefined,
      url: typeof x?.url === "string" ? (x.url as string) : undefined, style: str(x?.style, 20),
      img2: typeof x?.img2 === "string" && /^[\w-]+\/[\w./-]+$/.test(x.img2 as string) ? (x.img2 as string) : undefined, url2: typeof x?.url2 === "string" ? (x.url2 as string) : undefined,
      shape: (["triangle", "square", "circle", "hexagon"] as const).find((v) => v === x?.shape),
      ty: x?.ty === undefined || x?.ty === null ? undefined : +c(Number(x.ty) || 0, 0, 1).toFixed(3),
      ts: x?.ts === undefined || x?.ts === null ? undefined : +c(Number(x.ts) || 1, 0.4, 2).toFixed(2),
      shade: x?.shade === false ? false : undefined,
      sec: Number.isFinite(Number(x?.sec)) && x?.sec !== undefined && x?.sec !== null && x?.sec !== "" ? c(Math.round(Number(x.sec)), 0, 40) : undefined,
      page: Number.isFinite(Number(x?.page)) && x?.page !== undefined && x?.page !== null && x?.page !== "" ? c(Math.round(Number(x.page)), 1, 20) : undefined,
      site: cleanSite(x?.site),
      oid: kind === "opus" && typeof x?.oid === "string" && /^[a-z0-9-]{2,60}$/.test(x.oid) ? x.oid : undefined,
      otexts: kind === "opus" && Array.isArray(x?.otexts) ? (x.otexts as unknown[]).slice(0, 8).map((v) => String(v ?? "").slice(0, 80)) : undefined,
    };
    for (const k of Object.keys(g) as (keyof Graphic)[]) if (g[k] === undefined) delete g[k];
    return g;
  }).filter((g) => g.kind === "opus" ? !!g.oid : g.kind === "site" ? !!(g.site || g.sec !== undefined || g.page !== undefined) : g.kind === "clip" ? !!(g.img || g.q) : g.kind === "scene" ? !!(g.img || g.prompt || g.photo) : ["doodle", "character", "confetti", "dotgrid", "globe", "cube", "plot", "geometry", "countdown", "delivery", "dish", "shine", "mist", "ecg", "flight", "scales", "shutter", "giftbox", "house", "ring", "map", "route"].includes(g.kind) || (g.kind === "terrain" && !!(g.place || g.lat !== undefined)) || g.text || g.items?.length || g.values?.length || g.bad || g.good || g.icon || g.emoji || g.value !== undefined).sort((a, b) => a.at - b.at);
}
export type Grade = "none" | "natural" | "vivid" | "warm" | "cinematic" | "pop" | "reels" | "luxury" | "cool" | "sunset" | "bw";
export const GRADES: [Grade, string][] = [["none", "بدون"], ["natural", "طبيعي"], ["vivid", "زاهي"], ["pop", "زاهي جداً"], ["reels", "ريلز قوي"], ["warm", "دافئ"], ["sunset", "غروب ذهبي"], ["cool", "بارد أزرق"], ["luxury", "فخم هادي"], ["cinematic", "سينمائي"], ["bw", "أبيض وأسود"]];

/** CSS filter for a look (+ the measured brightness fix). */
export function gradeFilter(m: MontageSpec) {
  const b = m.autoBright ?? 1;
  switch (m.grade ?? "none") {
    case "natural": return `brightness(${b * 1.02}) contrast(1.06) saturate(1.12)`;
    case "vivid": return `brightness(${b * 1.03}) contrast(1.1) saturate(1.35)`;
    case "warm": return `brightness(${b * 1.03}) contrast(1.05) saturate(1.15) sepia(0.14) hue-rotate(-6deg)`;
    case "cinematic": return `brightness(${b * 0.98}) contrast(1.16) saturate(0.88)`;
    case "pop": return `brightness(${b * 1.05}) contrast(1.14) saturate(1.6)`;
    case "reels": return `brightness(${b * 1.04}) contrast(1.22) saturate(1.28)`;
    case "luxury": return `brightness(${b * 0.97}) contrast(1.1) saturate(0.78) sepia(0.12)`;
    case "cool": return `brightness(${b * 1.02}) contrast(1.08) saturate(1.1) hue-rotate(8deg)`;
    case "sunset": return `brightness(${b * 1.04}) contrast(1.06) saturate(1.25) sepia(0.22) hue-rotate(-12deg)`;
    case "bw": return `brightness(${b * 1.03}) contrast(1.2) grayscale(1)`;
    default: return b !== 1 ? `brightness(${b})` : "none";
  }
}

/** Smoothed face centre at a source time (falls back to the middle). */
export function faceAt(m: MontageSpec, t: number) {
  const f = m.face ?? [];
  if (!m.track || !f.length) return { x: 0.5, y: 0.4 };
  const near = f.filter((p) => Math.abs(p.t - t) <= 1.2);
  if (!near.length) {
    const prev = [...f].reverse().find((p) => p.t <= t) ?? f[0];
    return { x: prev.x, y: prev.y };
  }
  let wx = 0, wy = 0, w = 0;
  for (const p of near) { const k = 1.3 - Math.abs(p.t - t); wx += p.x * k; wy += p.y * k; w += k; }
  return { x: wx / w, y: wy / w };
}
export type BRoll = {
  path: string; url: string; at: number; dur: number;   // image, output seconds (video part)
  bucket?: "uploads" | "results";                        // results = background-removed or stock photo we saved
  cut?: boolean;                                         // transparent cut-out: floats over the video instead of covering it
  credit?: string;                                       // stock photographer (Pexels)
};
export const SUB_LANGS = [{ id: "en", label: "English" }, { id: "fr", label: "Français" }, { id: "ur", label: "اردو" }, { id: "hi", label: "हिन्दी" }, { id: "tl", label: "Filipino" }];

export const EMOJIS = ["🔥", "💡", "✅", "❤️", "👏", "😍", "🤲", "⭐", "💰", "🎯", "⚡", "👇", "📌", "🙏", "😂", "😮"];

/** Output times (video part) where one kept segment ends and the next begins. */
export function cutTimes(m: MontageSpec) {
  const out: number[] = []; let off = 0;
  m.segments.forEach((g, i) => { if (i > 0) out.push(off); off += g.e - g.s; });
  return out;
}

export const MFPS = 30;
export const INTRO_S = 2;
export const OUTRO_S = 2.5;
export { dimensions };

export const videoSeconds = (m: MontageSpec) => m.segments.reduce((a, g) => a + Math.max(0, g.e - g.s), 0);
export const introFrames = (m: MontageSpec) => (m.intro.on ? Math.round(INTRO_S * MFPS) : 0);
export const outroFrames = (m: MontageSpec) => (m.outro.on ? Math.round(OUTRO_S * MFPS) : 0);
export const totalFrames = (m: MontageSpec) => Math.max(1, introFrames(m) + Math.round(videoSeconds(m) * MFPS) + outroFrames(m));

/** Source time → output time (video part), or null if that moment was cut. */
export function toOutput(segments: Seg[], t: number) {
  let off = 0;
  for (const g of segments) {
    if (t >= g.s && t <= g.e) return off + (t - g.s);
    off += g.e - g.s;
  }
  return null;
}

/** Words placed on the output timeline, grouped into short caption lines. */
export function captionLines(m: MontageSpec) {
  const placed: { t: string; s: number; e: number }[] = m.vo?.on ? [...m.vo.words] : [];
  let off = 0;
  if (!m.vo?.on) for (const g of m.segments) {
    for (const w of m.words) if (w.s >= g.s - 0.02 && w.e <= g.e + 0.08) placed.push({ t: w.t, s: off + (w.s - g.s), e: off + (Math.min(w.e, g.e) - g.s) });
    off += g.e - g.s;
  }
  const lines: (typeof placed)[] = [];
  let cur: typeof placed = [];
  for (const w of placed) {
    const gap = cur.length ? w.s - cur[cur.length - 1].e : 0;
    if (cur.length && (cur.length >= 4 || gap > 0.6)) { lines.push(cur); cur = []; }
    cur.push(w);
    if (/[.!؟?]$/.test(w.t)) { lines.push(cur); cur = []; }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

/** Every editable text with a friendly label. */
export function montageTexts(m: MontageSpec) {
  const out: { key: string; label: string; value: string }[] = [];
  if (m.intro.on) { out.push({ key: "intro.title", label: "عنوان البداية", value: m.intro.title }); out.push({ key: "intro.subtitle", label: "سطر تحت عنوان البداية", value: m.intro.subtitle }); }
  m.titles.forEach((t, i) => out.push({ key: `titles.${i}`, label: `عنوان متحرك ${i + 1}`, value: t.text }));
  (m.graphics ?? []).forEach((g, i) => {
    const n = `مشهد متحرك ${i + 1}`;
    if (g.text !== undefined) out.push({ key: `graphics.${i}.text`, label: n, value: g.text });
    if (g.bad !== undefined) out.push({ key: `graphics.${i}.bad`, label: `${n}: الغلط`, value: g.bad });
    if (g.good !== undefined) out.push({ key: `graphics.${i}.good`, label: `${n}: الصح`, value: g.good });
    g.items?.forEach((it, j) => out.push({ key: `graphics.${i}.items.${j}`, label: `${n}: ${j + 1}`, value: it.label }));
  });
  if (m.outro.on) { out.push({ key: "outro.title", label: "عنوان النهاية", value: m.outro.title }); out.push({ key: "outro.subtitle", label: "تواصل / حساب", value: m.outro.subtitle }); }
  return out;
}

export function setMontageText(m: MontageSpec, key: string, value: string): MontageSpec {
  if (key.startsWith("graphics.")) {
    const [, a, field, b] = key.split(".");
    const i = Number(a);
    return { ...m, graphics: (m.graphics ?? []).map((g, j) => (j !== i ? g : field === "items" ? { ...g, items: (g.items ?? []).map((it, k) => (k === Number(b) ? { ...it, label: value } : it)) } : { ...g, [field]: value })) };
  }
  if (key.startsWith("titles.")) { const i = Number(key.split(".")[1]); return { ...m, titles: m.titles.map((t, j) => (j === i ? { ...t, text: value } : t)) }; }
  const [part, field] = key.split(".") as ["intro" | "outro", "title" | "subtitle"];
  return { ...m, [part]: { ...m[part], [field]: value } };
}

/** Background track + how it sits on the timeline (seconds). Older drafts only have url/name/path. */
export type Music = {
  url: string; name: string; path?: string;
  bucket?: "uploads" | "results";   // where `path` lives (phone uploads go to "uploads")
  own?: boolean;                     // uploaded by the customer from their phone
  dur?: number | null;               // length of the source file, when known
  start?: number;                    // trim: skip this much from the file start
  end?: number | null;               // trim: stop at this point of the file (null = to the end)
  at?: number;                       // where it starts in the final video
  volume?: number | null;            // 0..1 (null = automatic ducking under speech)
  fadeIn?: number;
  fadeOut?: number;
};

const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/** Keeps only sane numbers; never trusts url/path here (the server checks ownership). */
export function cleanMusicTiming(m: Partial<Music>): Pick<Music, "dur" | "start" | "end" | "at" | "volume" | "fadeIn" | "fadeOut"> {
  const dur = m.dur == null ? null : num(m.dur, 0, 3600, 0) || null;
  const start = num(m.start, 0, dur ?? 3600, 0);
  const end = m.end == null ? null : num(m.end, start + 0.5, dur ?? 3600, dur ?? start + 30);
  return {
    dur, start, end,
    at: num(m.at, 0, 3600, 0),
    volume: m.volume == null ? null : num(m.volume, 0, 1, 0.3),
    fadeIn: num(m.fadeIn, 0, 10, 0),
    fadeOut: num(m.fadeOut, 0, 10, 0),
  };
}

/** Animated stickers drawn in code (no image files) — placed by centre x/y (0..1). */
export type StickerId = "arrow" | "circle" | "underline" | "new" | "sale" | "hot" | "like" | "follow" | "star" | "check" | "click" | "sparkles";
export type Sticker = { id: StickerId; at: number; dur: number; x: number; y: number; size?: number; text?: string }; // output seconds (video part)
export const STICKER_FX: [StickerId, string][] = [
  ["arrow", "سهم يأشّر"], ["circle", "دائرة تحديد"], ["underline", "خط تحت"], ["new", "شارة «جديد»"], ["sale", "شارة «خصم»"], ["hot", "شارة «الأكثر طلباً»"],
  ["like", "قلب لايك"], ["follow", "زر «تابعنا»"], ["star", "نجمة تلمع"], ["check", "علامة صح"], ["click", "يد تضغط"], ["sparkles", "بريق"],
];
export type BeatFx = "none" | "pulse" | "flash" | "shake";
export const BEAT_FX: [BeatFx, string][] = [["none", "بدون"], ["pulse", "نبضة تكبير"], ["flash", "وميض"], ["shake", "اهتزاز"]];
export const GRAIN_LEVELS: [number, string][] = [[0, "بدون"], [0.5, "خفيف"], [1, "قوي (فيلم قديم)"]];

export function cleanStickers(arr: unknown, len: number): Sticker[] {
  const ids = STICKER_FX.map((x) => x[0]);
  const n = (v: unknown, a: number, b: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
  return (Array.isArray(arr) ? arr : []).slice(0, 16).map((x: Record<string, unknown>) => ({
    id: ids.includes(x?.id as StickerId) ? (x.id as StickerId) : "arrow",
    at: n(x?.at, 0, Math.max(0, len - 0.3), 0), dur: n(x?.dur, 0.6, 6, 2),
    x: n(x?.x, 0.05, 0.95, 0.5), y: n(x?.y, 0.05, 0.95, 0.5), size: n(x?.size, 0.5, 2, 1),
    ...(x?.text ? { text: String(x.text).slice(0, 24) } : {}),
  })).sort((a, b) => a.at - b.at);
}
export function cleanBeats(arr: unknown): number[] {
  return (Array.isArray(arr) ? arr : []).map(Number).filter((v) => Number.isFinite(v) && v >= 0 && v < 3600).sort((a, b) => a - b).slice(0, 600).map((v) => +v.toFixed(3));
}
