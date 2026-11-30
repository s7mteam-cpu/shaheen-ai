// 200 real post / carousel designs: where the picture sits, where the text sits and how it is set. Colours, font and decoration come from the style.
// Generated from structural dimensions (not colours), so two designs differ in layout, not only in skin.
export type RPhoto = "person" | "tooth" | "blob" | "bubble" | "none" | "top" | "bot" | "left" | "right" | "full" | "circle" | "arch" | "card" | "strip" | "band" | "inset" | "corner" | "tilt" | "diag" | "hero" | "frame" | "split" | "pill" | "wave";
export type RTitle = "plain" | "huge" | "boxed" | "under" | "bar" | "stack" | "mark" | "quote" | "idx";
export type RItems = "tiles" | "faq" | "list" | "grid" | "chips" | "num" | "steps" | "cards" | "check";
/** designs with the picture on one side and the text beside it */
export const isSide = (ph: RPhoto) => ph === "left" || ph === "right" || ph === "strip" || ph === "split" || ph === "pill" || ph === "blob" || ph === "person";
export type Recipe = {
  id: string; name: string;
  ph: RPhoto; al: "s" | "c" | "e"; po: "t" | "m" | "b";
  tt: RTitle; it: RItems; pn: "none" | "card" | "bar" | "glass" | "brutal"; ct: "pill" | "bar" | "arrow";
  dv: "none" | "corner" | "ring" | "dots" | "line" | "sticker" | "vtext" | "stars"; ts: number;
  /** quiet designs (no picture area): fit the middle and last slides of a carousel */
  calm: boolean;
};

const PH: RPhoto[] = ["none", "top", "bot", "left", "right", "full", "circle", "arch", "card", "strip", "band"];
const PH2: RPhoto[] = [...PH, "inset", "corner", "tilt", "diag", "hero", "frame", "split", "pill", "wave"];
const PHN: Record<RPhoto, string> = { person: "شخص مقصوص", tooth: "صورة بشكل سن", blob: "صورة بشكل بقعة عضوية", bubble: "دائرة صورة كبيرة تخرج من الحافة", none: "نص خالص", top: "صورة علوية", bot: "صورة سفلية", left: "نصف يسار", right: "نصف يمين", full: "صورة كاملة", circle: "دائرة", arch: "قوس", card: "بطاقة صورة", strip: "شريط جانبي", band: "حزام وسط", inset: "صورة مدوّرة بالوسط", corner: "صورة بالزاوية", tilt: "صورة مائلة", diag: "قص مائل", hero: "صورة وبطاقة فوقها", frame: "صورة كاملة وبطاقة", split: "نصف مائل", pill: "كبسولة جانبية", wave: "موجة" };
const TT: RTitle[] = ["plain", "huge", "boxed", "under", "bar", "stack"];
const TT2: RTitle[] = [...TT, "mark", "quote", "idx"];
const TTNEW: RTitle[] = ["mark", "quote", "idx"];
const TTN: Record<RTitle, string> = { plain: "عنوان هادئ", huge: "عنوان ضخم", boxed: "عنوان بصندوق", under: "عنوان بخط", bar: "عنوان بعمود", stack: "عنوان مرتّب", mark: "عنوان بلوحة", quote: "عنوان باقتباس", idx: "رقم كبير" };
const IT: RItems[] = ["list", "grid", "chips", "num"];
const IT2: RItems[] = [...IT, "steps", "cards", "check"];
const AL = ["s", "c", "e"] as const;
const PO = ["t", "m", "b"] as const;
const PN = ["none", "card", "bar", "brutal"] as const;
const CT = ["pill", "bar", "arrow"] as const;
const DV = ["none", "corner", "ring", "dots", "line"] as const;
const TS = [1, 1.12, 0.92, 1.25, 1];

export const RECIPES: Record<string, Recipe> = {};
export const RECIPE_IDS: string[] = [];
for (let i = 0; i < 100; i++) {
  const ph = PH[i % 11];
  const tt = TT[(i * 5 + Math.floor(i / 11)) % 6];
  const side = ph === "left" || ph === "right" || ph === "strip";
  const al = side ? (ph === "left" ? "s" : "e") : AL[(i * 7 + Math.floor(i / 3)) % 3];
  const po = ph === "full" ? (["b", "m", "t"] as const)[i % 3] : ph === "band" ? PO[(i * 2 + Math.floor(i / 5)) % 3] : "m";
  const id = `d${String(i + 1).padStart(3, "0")}`;
  RECIPES[id] = {
    id, name: `${PHN[ph]} · ${TTN[tt]}`, ph, al: al as "s" | "c" | "e", po, tt,
    it: side || ph === "circle" ? (["list", "num", "chips"] as const)[(i * 3 + 1) % 3] : IT[(i * 3 + 1) % 4], pn: ph === "full" ? (i % 2 ? "glass" : "none") : side ? (i % 3 === 0 ? "brutal" : "none") : PN[(i * 2 + Math.floor(i / 4)) % 4], ct: CT[(i * 5 + 2) % 3],
    dv: DV[(i + Math.floor(i / 7)) % 5], ts: TS[(i + Math.floor(i / 11)) % 5], calm: ph === "none" || ph === "band" || side,
  };
  RECIPE_IDS.push(id);
}
// 100 more: new picture shapes (inset, corner, tilt, diagonal, hero, frame, split, pill, wave), new title treatments and new list styles
for (let i = 0; i < 100; i++) {
  const ph = PH2[(i * 7) % 20];
  const side = isSide(ph);
  const textOnly = ph === "none" || ph === "band";
  let tt = ph === "band" || ph === "inset" ? (["mark", "stack", "huge", "boxed", "bar", "under"] as RTitle[])[i % 6] : textOnly ? (["idx", "quote", "mark", "huge", "idx", "stack"] as RTitle[])[i % 6] : TT2[(i * 4 + Math.floor(i / 9)) % 9];
  const it: RItems = textOnly ? (["steps", "cards", "check", "num", "list", "steps"] as RItems[])[(i * 5 + 1) % 6] : side ? (["steps", "check", "cards", "list", "num"] as RItems[])[(i * 3 + 1) % 5] : IT2[(i * 3 + Math.floor(i / 7)) % 7];
  if (PH.includes(ph) && TT.includes(tt) && IT.includes(it)) { tt = TTNEW[i % 3]; }
  const al = ph === "left" || ph === "split" ? "s" : ph === "right" || ph === "pill" ? "e" : ph === "strip" ? "s" : AL[(i * 5 + Math.floor(i / 4)) % 3];
  const id = `d${String(i + 101).padStart(3, "0")}`;
  RECIPES[id] = {
    id, name: `${PHN[ph]} · ${TTN[tt]}`, ph, al: al as "s" | "c" | "e", po: ph === "full" ? (["b", "m", "t"] as const)[i % 3] : ph === "band" || ph === "inset" ? PO[(i * 2 + Math.floor(i / 5)) % 3] : "m", tt, it,
    pn: ph === "full" ? (i % 2 ? "glass" : "none") : ph === "hero" || ph === "frame" ? "card" : side ? (i % 3 === 0 ? "brutal" : "none") : PN[(i * 3 + Math.floor(i / 4)) % 4], ct: CT[(i * 4 + 1) % 3],
    dv: DV[(i * 3 + Math.floor(i / 6)) % 5], ts: TS[(i + Math.floor(i / 9)) % 5], calm: textOnly || side || ph === "inset",
  };
  RECIPE_IDS.push(id);
}
// «حزمة الأسنان»: designs read from real dental post references (structure only: where the picture sits, how the title and list are set). New picture shapes: tooth, blob, bubble.
type PackRow = [Recipe["ph"], Recipe["al"], Recipe["po"], Recipe["tt"], Recipe["it"], Recipe["pn"], Recipe["ct"], Recipe["dv"], number];
const PACK: PackRow[] = [
  ["tooth", "c", "m", "plain", "list", "none", "pill", "ring", 1], ["tooth", "s", "m", "under", "check", "none", "arrow", "dots", 1], ["tooth", "c", "t", "huge", "chips", "none", "pill", "none", 0.92], ["tooth", "e", "m", "mark", "list", "card", "bar", "corner", 1],
  ["blob", "s", "m", "plain", "check", "none", "pill", "dots", 1], ["blob", "e", "m", "bar", "list", "none", "arrow", "ring", 1], ["blob", "s", "m", "huge", "chips", "none", "pill", "none", 0.92], ["blob", "e", "m", "mark", "check", "card", "bar", "line", 1],
  ["bubble", "s", "m", "plain", "list", "none", "pill", "dots", 1], ["bubble", "c", "t", "huge", "chips", "none", "bar", "ring", 1], ["bubble", "e", "m", "under", "check", "none", "arrow", "none", 1], ["bubble", "s", "t", "mark", "num", "none", "pill", "corner", 0.92],
  ["none", "c", "m", "mark", "chips", "none", "bar", "none", 1], ["none", "s", "m", "idx", "num", "none", "pill", "line", 1], ["none", "c", "m", "plain", "cards", "card", "pill", "ring", 1], ["none", "s", "t", "stack", "check", "none", "arrow", "dots", 1],
  ["top", "s", "m", "boxed", "list", "card", "bar", "corner", 1], ["top", "c", "m", "huge", "chips", "none", "pill", "none", 0.92], ["bot", "s", "m", "plain", "check", "none", "pill", "ring", 1], ["bot", "c", "t", "under", "list", "none", "bar", "dots", 1],
  ["arch", "c", "m", "mark", "check", "none", "pill", "none", 1], ["circle", "c", "m", "plain", "chips", "none", "pill", "ring", 1], ["split", "s", "m", "bar", "list", "none", "arrow", "none", 1], ["pill", "e", "m", "huge", "check", "brutal", "pill", "dots", 0.92],
];

const PACK2: PackRow[] = [
  ["none", "s", "m", "huge", "tiles", "none", "pill", "corner", 0.92], ["none", "c", "m", "mark", "tiles", "none", "bar", "none", 1], ["top", "s", "m", "plain", "tiles", "none", "pill", "dots", 0.92], ["bot", "c", "m", "under", "tiles", "none", "pill", "ring", 0.92],
  ["none", "c", "t", "plain", "faq", "none", "pill", "none", 1], ["none", "s", "m", "idx", "faq", "card", "bar", "line", 0.92], ["top", "c", "m", "mark", "faq", "none", "pill", "none", 0.92], ["arch", "c", "m", "plain", "faq", "none", "arrow", "dots", 0.92],
  ["tooth", "c", "t", "plain", "tiles", "none", "pill", "none", 0.92], ["blob", "s", "m", "plain", "tiles", "none", "pill", "none", 0.92], ["bubble", "c", "t", "plain", "faq", "none", "pill", "none", 0.92], ["blob", "e", "m", "huge", "faq", "none", "bar", "dots", 0.92],
  ["left", "s", "m", "boxed", "tiles", "none", "pill", "none", 1], ["right", "e", "m", "bar", "tiles", "card", "arrow", "ring", 1], ["strip", "s", "m", "plain", "faq", "none", "bar", "line", 1], ["split", "e", "m", "huge", "tiles", "none", "pill", "corner", 0.92],
  ["hero", "c", "b", "huge", "tiles", "card", "pill", "none", 0.92], ["frame", "c", "b", "mark", "faq", "card", "bar", "none", 0.92], ["inset", "c", "m", "mark", "tiles", "none", "pill", "dots", 1], ["band", "c", "m", "stack", "faq", "none", "bar", "none", 1],
  ["corner", "s", "m", "idx", "tiles", "none", "pill", "none", 1], ["tilt", "c", "m", "plain", "faq", "none", "pill", "none", 0.92], ["diag", "s", "m", "huge", "tiles", "none", "arrow", "none", 0.92], ["wave", "c", "m", "mark", "tiles", "none", "pill", "none", 0.92],
  ["circle", "c", "m", "plain", "faq", "none", "pill", "ring", 0.92], ["pill", "s", "m", "plain", "tiles", "none", "pill", "none", 0.92], ["full", "c", "b", "huge", "tiles", "glass", "pill", "none", 0.92], ["full", "s", "m", "plain", "faq", "glass", "bar", "none", 0.92],
  ["tooth", "s", "t", "mark", "faq", "none", "arrow", "dots", 0.92], ["tooth", "e", "t", "bar", "tiles", "none", "pill", "none", 0.92], ["bubble", "e", "t", "mark", "tiles", "none", "pill", "ring", 0.92], ["bubble", "s", "t", "idx", "faq", "none", "bar", "none", 0.92],
];
[...PACK, ...PACK2].forEach(([ph, al, po, tt, it, pn, ct, dv, ts], i) => {
  const id = `d${201 + i}`;
  RECIPES[id] = { id, name: `${PHN[ph]} · ${TTN[tt]}`, ph, al, po, tt, it, pn, ct, dv, ts, calm: ph === "none" || isSide(ph) };
  RECIPE_IDS.push(id);
});
// 168 more (d257-d424): every structure the dental references use, each with its own combination of picture shape, alignment, title style, list style, panel, button and decoration
{
  const SHP: RPhoto[] = ["tooth", "blob", "bubble", "pill", "wave", "hero", "frame", "split", "diag", "tilt", "corner", "inset", "circle", "arch", "card", "top", "bot", "left", "right", "full", "strip", "band", "none"];
  const seen = new Set(RECIPE_IDS.map((x) => { const r = RECIPES[x]; return `${r.ph}${r.al}${r.tt}${r.it}${r.pn}`; }));
  let n = 0, i = 0;
  while (n < 168 && i < 20000) {
    const k = i++;
    const ph = SHP[(k * 5 + Math.floor(k / 23)) % SHP.length];
    const side = isSide(ph);
    const textOnly = ph === "none" || ph === "band";
    const al: "s" | "c" | "e" = ph === "left" || ph === "split" || ph === "strip" ? "s" : ph === "right" || ph === "pill" ? "e" : AL[(k * 7 + Math.floor(k / 5)) % 3];
    const tt = TT2[(k * 4 + Math.floor(k / 9) * 2) % 9];
    const it: RItems = side || textOnly ? (["steps", "check", "cards", "tiles", "faq", "list", "num"] as RItems[])[(k * 3 + 1) % 7] : (["tiles", "faq", "chips", "grid", "list", "check", "cards", "num", "steps"] as RItems[])[(k * 2 + Math.floor(k / 7)) % 9];
    const pn0 = (["none", "card", "bar", "brutal", "glass"] as const)[(k * 3 + Math.floor(k / 4)) % 5];
    const pn = pn0 === "glass" && ph !== "full" ? "card" : pn0;
    const key = `${ph}${al}${tt}${it}${pn}`;
    if (seen.has(key) || (ph === "full" && pn === "none" && false)) continue;
    seen.add(key);
    const id = `d${257 + n}`;
    RECIPES[id] = { id, name: `${PHN[ph]} · ${TTN[tt]}`, ph, al, po: ph === "full" ? (["b", "m", "t"] as const)[n % 3] : ph === "band" || ph === "inset" ? PO[(n * 2) % 3] : "m", tt, it, pn, ct: CT[(k * 5 + 2) % 3], dv: DV[(k + Math.floor(k / 7)) % 5], ts: TS[(k + Math.floor(k / 11)) % 5], calm: textOnly || side };
    RECIPE_IDS.push(id);
    n++;
  }
}
// 440 designs for the coaching and gym fields: coach d425-d644 (calm, editorial: arches, circles, quotes, cut-out person, stickers, vertical text) and gym d645-d864 (loud, sporty: diagonals, strips, tilted photos, big cut-out person, bursts)
{
  const SETS = [
    { start: 425, shapes: ["person", "blob", "bubble", "pill", "circle", "arch", "card", "none", "top", "bot", "hero", "frame", "inset", "wave", "band", "tilt", "corner", "split"] as RPhoto[], dvs: ["sticker", "vtext", "stars", "vtext", "none", "corner", "ring", "line", "stars"] as const },
    { start: 645, shapes: ["person", "diag", "tilt", "strip", "split", "hero", "full", "corner", "left", "right", "pill", "frame", "bot", "top", "person", "diag"] as RPhoto[], dvs: ["sticker", "stars", "ring", "dots", "sticker", "vtext", "corner", "none"] as const },
  ];
  for (const S of SETS) {
    const seen = new Set<string>();
    let n = 0, i = 0;
    while (n < 220 && i < 60000) {
      const k = i++;
      const ph = S.shapes[(k * 7 + Math.floor(k / S.shapes.length)) % S.shapes.length];
      const side = isSide(ph);
      const textOnly = ph === "none" || ph === "band";
      const al: "s" | "c" | "e" = ph === "left" || ph === "split" || ph === "strip" ? "s" : ph === "right" || ph === "pill" ? "e" : AL[(k * 5 + Math.floor(k / 4)) % 3];
      const tt = TT2[(k * 5 + Math.floor(k / 7) * 3) % 9];
      const it: RItems = side || textOnly ? (["steps", "check", "cards", "tiles", "faq", "list", "num"] as RItems[])[(k * 3 + 2) % 7] : (["chips", "tiles", "faq", "grid", "check", "cards", "list", "num", "steps"] as RItems[])[(k * 2 + Math.floor(k / 5)) % 9];
      const pn0 = (["none", "card", "bar", "brutal", "glass", "none"] as const)[(k * 3 + Math.floor(k / 6)) % 6];
      const pn = pn0 === "glass" && ph !== "full" ? "card" : pn0;
      const dv = S.dvs[(k + Math.floor(k / 11)) % S.dvs.length];
      const key = `${ph}${al}${tt}${it}${pn}${dv}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = `d${S.start + n}`;
      RECIPES[id] = { id, name: `${PHN[ph]} · ${TTN[tt]}`, ph, al, po: ph === "full" ? (["b", "m", "t"] as const)[n % 3] : ph === "band" || ph === "inset" ? PO[(n * 2) % 3] : "m", tt, it, pn, ct: CT[(k * 5 + 1) % 3], dv, ts: TS[(k + Math.floor(k / 9)) % 5], calm: textOnly || side };
      RECIPE_IDS.push(id);
      n++;
    }
  }
}
export const isRecipe = (id: unknown): id is string => typeof id === "string" && id in RECIPES;

/** minimal slide shape the estimator needs (kept apart from spec.ts so there is no import cycle) */
type EstSlide = { title: string; highlight?: string; kicker?: string; body?: string; items?: unknown[]; meta?: unknown[]; price?: unknown; date?: unknown; stat?: unknown; person?: unknown; cta?: string; badge?: string };
const plain = (t: string) => t.replace(/\{\{#[0-9a-fA-F]{6}\|([^{}]*)\}\}/g, "$1");

export const RCP_PAD = 80;
/** where each picture / text area sits, as fractions of the frame (the renderer uses the text part's width and height) */
export function rcpRegion(ph: RPhoto, W: number, H: number): { w: number; h: number } {
  switch (ph) {
    case "top": return { w: W, h: H * 0.58 };
    case "bot": return { w: W, h: H * 0.58 };
    case "left": case "right": return { w: W * 0.58, h: H };
    case "split": return { w: W * 0.54, h: H };
    case "pill": return { w: W * 0.62, h: H };
    case "blob": return { w: W * 0.52, h: H };
    case "person": return { w: W * 0.52, h: H };
    case "bubble": return { w: W, h: H * 0.56 };
    case "tooth": { const tw = Math.min(W * 0.62, (H * 0.5) / 1.2); return { w: W, h: H - (tw * 1.2 + H * 0.04) }; }
    case "inset": return { w: W, h: H * 0.7 };
    case "corner": return { w: W, h: H * 0.68 };
    case "tilt": return { w: W, h: H * 0.54 };
    case "diag": return { w: W, h: H * 0.6 };
    case "wave": return { w: W, h: H * 0.58 };
    case "hero": return { w: W * 0.9, h: H * 0.5 };
    case "frame": return { w: W * 0.9, h: H * 0.44 };
    case "strip": return { w: W * 0.78, h: H };
    case "circle": { const d = Math.min(W * 0.5, H * 0.36); return { w: W, h: H - (H * 0.08 + d) }; }
    case "arch": return { w: W, h: H - (H * 0.07 + H * 0.38) };
    case "card": return { w: W, h: H - (H * 0.065 + H * 0.34) };
    case "band": return { w: W, h: H };
    default: return { w: W, h: H };
  }
}
/** rough height the text needs (design pixels): used to shrink a little instead of overflowing, and to skip a design that cannot hold the text */
export function rcpNeed(s: EstSlide, r: Recipe, w: number, k: number, hasBrand: boolean): number {
  const lines = (txt: string, size: number, width: number) => Math.max(1, Math.ceil((plain(txt).length * size * 0.5) / width));
  const inner = w - RCP_PAD * 2 * k;
  let h = 0;
  const all = `${s.title} ${s.highlight ?? ""}`.trim();
  const tsz = (r.tt === "huge" ? 168 : 122) * k * r.ts * (isSide(r.ph) ? 0.78 : 1) * Math.max(0.5, Math.min(1, Math.sqrt(16 / Math.max(1, plain(all).length))));
  h += lines(all, tsz, inner) * tsz * 1.16 + (r.tt === "boxed" ? 52 * k : r.tt === "under" ? 30 * k : r.tt === "mark" ? 70 * k : r.tt === "quote" ? 130 * k : r.tt === "idx" ? 190 * k : 0);
  if (s.kicker) h += 62 * k;
  if (s.body) h += lines(s.body, 34 * k, inner) * 34 * k * 1.6 + 26 * k;
  const n = Math.min((s.items ?? []).length, r.it === "chips" ? 6 : 4);
  if (n) h += (r.it === "tiles" ? n * 96 * k : r.it === "faq" ? n * 112 * k : r.it === "grid" ? Math.ceil(n / 2) * 168 * k : r.it === "chips" ? Math.ceil(n / 2) * 78 * k : n * (r.it === "num" ? 96 : r.it === "steps" ? 112 : r.it === "cards" ? 126 : r.it === "check" ? 76 : 80) * k) + 26 * k;
  if (s.meta?.length) h += Math.ceil(s.meta.length / 2) * 54 * k + 26 * k;
  if (s.price) h += 120 * k;
  if (s.date) h += 190 * k;
  if (s.stat) h += 130 * k;
  if (s.person) h += 110 * k;
  if (s.cta && r.ct !== "bar") h += 110 * k;
  if (hasBrand) h += 84 * k;
  const wrap = r.pn === "card" || r.pn === "brutal" || r.pn === "glass" || r.ph === "hero" || r.ph === "frame" ? 96 * k : 0;
  return (h + wrap + (s.badge ? 60 * k : 0) + 26 * k * 3) * (isSide(r.ph) ? 1.18 : 1);
}
/** designs whose text is split in two boxes (title on top, details below the picture band): heights as fractions of the frame */
export function rcpSplit(ph: RPhoto): { head: number; rest: number } | null {
  return ph === "band" ? { head: 0.34, rest: 0.4 } : ph === "inset" ? { head: 0.3, rest: 0.42 } : null;
}
const HEAD_KEYS = ["title", "highlight", "kicker", "badge"] as const;
/** the slide cut in two: what sits in the title box and what sits in the details box */
export function rcpParts(s: EstSlide): { head: EstSlide; rest: EstSlide } {
  const head: Record<string, unknown> = {}, rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) (HEAD_KEYS as readonly string[]).includes(k) ? (head[k] = v) : (rest[k] = v);
  return { head: { title: "", ...head } as EstSlide, rest: { title: "", ...rest } as EstSlide };
}
/** the scale (0.5 to 1) the text needs so every box holds its part */
export function rcpScale(s: EstSlide, r: Recipe, W: number, H: number, k: number, hasBrand: boolean): number {
  const sp = rcpSplit(r.ph);
  if (!sp) {
    const reg = rcpRegion(r.ph, W, H);
    return Math.max(0.78, Math.min(1, (reg.h - RCP_PAD * k * 1.3) / Math.max(1, rcpNeed(s, r, reg.w, k, hasBrand))));
  }
  const { head, rest } = rcpParts(s);
  const qh = (H * sp.head - RCP_PAD * k * 1.2) / Math.max(1, rcpNeed(head, r, W, k, hasBrand));
  const qr = (H * sp.rest - RCP_PAD * k * 1.3) / Math.max(1, rcpNeed(rest, r, W, k, false));
  return Math.max(0.78, Math.min(1, qh, qr));
}
/** true when the design can show this slide's text without crowding (otherwise the style falls back to a roomier design) */
export function rcpHolds(s: EstSlide, r: Recipe, W: number, H: number, k: number, hasBrand: boolean): boolean {
  const sp = rcpSplit(r.ph);
  if (sp) {
    const { head, rest } = rcpParts(s);
    return rcpNeed(head, r, W, k, hasBrand) <= (H * sp.head - RCP_PAD * k * 1.2) / 0.78 && rcpNeed(rest, r, W, k, false) <= (H * sp.rest - RCP_PAD * k * 1.3) / 0.78;
  }
  const reg = rcpRegion(r.ph, W, H);
  return rcpNeed(s, r, reg.w, k, hasBrand) <= (reg.h - RCP_PAD * k * 1.3) / 0.78;
}

const PHD: Record<RPhoto, string> = { person: "صورة شخص مقصوصة تطلع من أسفل التصميم والنص بجانبها", tooth: "صورة بشكل سن كبيرة بالأسفل والنص فوقها", blob: "صورة بشكل بقعة عضوية بجنب والنص بالجهة الثانية", bubble: "دائرة صورة كبيرة تخرج من أسفل الإطار والنص فوقها", none: "بدون منطقة صورة، النص يملأ التصميم", top: "صورة بالثلث العلوي والنص تحتها", bot: "النص فوق والصورة بالثلث السفلي", left: "صورة بنصف التصميم يسار والنص يمين", right: "صورة بنصف التصميم يمين والنص يسار", full: "صورة تملأ التصميم والنص فوقها", circle: "صورة دائرية بالأعلى والنص تحتها", arch: "صورة بشكل قوس بالأعلى والنص تحتها", card: "صورة ببطاقة مدوّرة بالأعلى والنص تحتها", strip: "شريط صورة رفيع جانبي والنص بالباقي", band: "العنوان بالأعلى وحزام صورة بالوسط والتفاصيل تحت", inset: "العنوان بالأعلى وصورة مدوّرة بالوسط والتفاصيل تحت", corner: "صورة بزاوية علوية والنص بجانبها وتحتها", tilt: "صورة مائلة قليلاً بالأعلى والنص تحتها", diag: "صورة بقص مائل بالأعلى والنص تحتها", hero: "صورة بالأعلى وبطاقة نص تطلع فوق طرفها", frame: "صورة تملأ التصميم وبطاقة نص بالأسفل", split: "نصف صورة بحافة مائلة والنص بالباقي", pill: "كبسولة صورة طويلة جانبية والنص بجانبها", wave: "صورة بالأعلى بحافة موجة والنص تحتها" };
const TTD: Record<RTitle, string> = { plain: "هادئ", huge: "ضخم", boxed: "داخل صندوق ملوّن", under: "بخط تحته", bar: "بعمود ملوّن جانبي", stack: "السطر المميّز ضخم ملوّن", mark: "داخل لوحة بحد ملوّن", quote: "بعلامة اقتباس كبيرة", idx: "برقم الشريحة الكبير (للكاروسيل)" };
const ITD: Record<RItems, string> = { tiles: "أزرار خدمات ملوّنة بعرض كامل", faq: "أسطر أسئلة مدورة", list: "قائمة بأيقونات", grid: "مربعات", chips: "حبّات (chips)", num: "قائمة مرقّمة", steps: "خطوات بخط يربطها", cards: "بطاقات عريضة", check: "علامات صح كبيرة" };
const ALD = { s: "يمين", c: "وسط", e: "يسار" } as const;
const PND = { none: "", card: "، النص ببطاقة", bar: "، العنوان الصغير بشريط", glass: "، النص بزجاج شفاف", brutal: "، النص ببطاقة بإطار سميك وظل صلب (نيو-بروتاليزم)" } as const;
/** the 200 designs as text for the designer AI: grouped by where the picture sits */
export function designCatalog(): string {
  return PH2.map((ph) => `# ${PHD[ph]}:\n` + RECIPE_IDS.filter((x) => RECIPES[x].ph === ph).map((x) => { const r = RECIPES[x]; return `${x} (محاذاة ${ALD[r.al]}، عنوان ${TTD[r.tt]}، ${ITD[r.it]}${PND[r.pn]})`; }).join("، ")).join("\n");
}
