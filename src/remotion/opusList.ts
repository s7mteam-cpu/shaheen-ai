/** (310) names and Arabic labels of the Opus transitions (no React here: the API routes read it too). The drawing is in ./opusFx.tsx. */
export const OPUS_TRANSITIONS: [string, string, number][] = [
  ["fade", "تلاشي", 15],
  ["slide", "انزلاق", 15],
  ["wipe", "مسح", 15],
  ["clock", "عقارب الساعة", 20],
  ["flip", "قلب البطاقة", 20],
  ["iris", "دائرة تنفتح", 8],
  ["blob", "بقعة حبر", 18],
  ["tear", "ورق ممزّق", 12],
  ["zoom", "زووم عبور", 14],
  ["flash", "فتحة ضوء", 20],
  ["flash:plain", "فتحة ضوء (أبيض)", 12],
  ["glitch", "تشويش رقمي", 15],
  ["ripple", "تموّج", 12],
  ["spiral", "حلزون", 18],
  ["wave", "موجة سائلة", 14],
  ["wave:lines", "موجة سائلة (خطوط)", 36],
  ["bands", "شرائط ناعمة", 10],
  ["bands:center", "شرائط ناعمة (من الوسط)", 12],
  ["diagonal", "مسح مائل", 10],
  ["push-blur", "دفعة سريعة", 12],
  ["page-turn", "قلب الصفحة", 22],
  ["page-turn:roll", "قلب الصفحة (لفّة ورق)", 60],
  ["storm", "عاصفة", 20],
  ["storm:watercolor", "عاصفة (ألوان مائية)", 34],
  ["whiteout", "وهج أبيض", 42],
  ["whiteout:burnout", "وهج أبيض (احتراق ضوئي)", 24],
  ["whiteout:blizzard", "وهج أبيض (عاصفة ثلج)", 36],
  ["bar", "شريط عابر", 8],
  ["bar:black", "شريط عابر (أسود)", 10],
  ["strip", "شريط ينفتح", 24],
  ["dots", "نقاط متطايرة", 16],
  ["dots:bokeh", "نقاط متطايرة (بوكيه)", 20],
  ["xray", "ثقب محبّر", 10],
  ["door", "باب ينفتح", 28],
  ["door:revolve", "باب ينفتح (دوّار)", 26],
  ["door:saloon", "باب ينفتح (صالون)", 34],
  ["curtain", "ستارة", 40],
  ["curtain:velvet", "ستارة (مخمل)", 40],
  ["crt", "تلفزيون قديم", 22],
  ["crt:off", "تلفزيون قديم (إطفاء)", 16],
  ["crt:on", "تلفزيون قديم (تشغيل)", 14],
  ["tracking", "شريط فيديو قديم", 16],
  ["rewrite", "شطب وإعادة كتابة", 32],
  ["erase", "ممحاة", 22],
  ["blinds", "ستائر شرائح", 18],
  ["blinds:vertical", "ستائر شرائح (عمودي)", 18],
  ["blinds:open", "ستائر شرائح (تنفتح)", 14],
  ["tiles", "بلاطات تنقلب", 22],
  ["mosaic", "بكسلة", 24],
  ["mosaic:swirl", "بكسلة (دوّامة)", 40],
  ["overprint", "طباعة فوق بعض", 26],
  ["scan", "مسح ضوئي", 14],
  ["scan:tear", "مسح ضوئي (ضوء)", 10],
  ["portal", "بوابة", 16],
  ["occluder", "عبور خلف حاجز", 16],
  ["occluder:trunks", "عبور خلف حاجز (جذوع)", 24],
  ["occluder:foliage", "عبور خلف حاجز (أوراق شجر)", 22],
  ["occluder:clouds", "عبور خلف حاجز (غيوم)", 22],
  ["occluder:waves", "عبور خلف حاجز (أمواج)", 26],
  ["squeegee", "ممسحة", 18],
  ["lights", "أضواء", 42],
  ["flood", "فيضان ألوان", 36],
  ["stripes", "خطوط ملوّنة", 12],
  ["burn", "احتراق", 32],
  ["brush", "فرشاة", 20],
  ["ball", "كرة", 14],
  ["shockwave", "موجة صدمة", 16],
  ["screen", "شاشة", 36],
  ["layer-swap", "تبديل طبقات", 24],
  ["expand", "تمدد", 14],
  ["expand:collapse", "تمدد (انكماش)", 18],
  ["diagonal:stepped", "مسح مائل (درجات)", 14],
  ["bands:line", "شرائط ناعمة (خط)", 12],
  ["iris:ring", "دائرة تنفتح (حلقة)", 14],
  ["iris:medallion", "دائرة تنفتح (ميدالية)", 26],
  ["iris:marker", "دائرة تنفتح (قلم)", 24],
  ["iris:bloom", "دائرة تنفتح (تفتّح)", 16],
  ["blob:fog", "بقعة حبر (ضباب)", 14],
  ["blob:ink", "بقعة حبر (حبر)", 30],
  ["blob:bubble", "بقعة حبر (فقاعة)", 30],
  ["strip:shutter", "شريط ينفتح (غالق كاميرا)", 22],
  ["page-turn:curl3d", "قلب الصفحة (طيّة ثلاثية الأبعاد)", 34],
  ["dots:halftone", "نقاط متطايرة (نقاط طباعة)", 16],
  ["wipe:brush", "مسح (فرشاة)", 20],
  ["wipe:soft", "مسح (ناعم)", 16],
  ["wipe:mist", "مسح (ضباب)", 60],
  ["wipe:band", "مسح (شريط)", 8],
  ["diagonal:band", "مسح مائل (شريط)", 12],
  ["diagonal:strips", "مسح مائل (شرائط)", 24],
  ["bands:rows", "شرائط ناعمة (صفوف)", 14],
  ["bands:cols", "شرائط ناعمة (أعمدة)", 14],
  ["bands:quarter", "شرائط ناعمة (أرباع)", 14],
  ["slide:scroll", "انزلاق (تمرير)", 34],
  ["tear:peel", "ورق ممزّق (تقشير)", 36],
  ["zoom:snap", "زووم عبور (خاطف)", 10],
  ["push-blur:whip", "دفعة سريعة (سحبة)", 8],
];
const NAMES = new Set(OPUS_TRANSITIONS.map((x) => x[0]));
/** «🎲 منوّع»: short, lively ones that suit a reel (no long or text-drawing ones) */
export const OPUS_MIX = ["push-blur:whip", "iris", "blob", "zoom:snap", "tear", "flash:plain", "glitch", "ripple", "bands", "diagonal", "push-blur", "dots", "xray", "wipe:soft", "zoom", "iris:ring", "diagonal:band", "blinds", "scan:tear", "shockwave", "portal", "expand", "strip:shutter", "dots:halftone", "ball", "stripes", "flip", "wave", "slide", "bar"];
/** (315) Shaheen picks the transitions: the customer only says «with transitions» or not, and the video's feel decides the family */
export const OPUS_MOODS = {
  calm: ["fade", "wipe:soft", "blob:fog", "bands", "iris:bloom", "dots:bokeh", "slide", "bands:line", "flash"],
  energetic: ["push-blur:whip", "zoom:snap", "shockwave", "flash:plain", "diagonal:band", "glitch", "expand", "bar", "push-blur", "scan:tear", "ripple", "stripes"],
  elegant: ["fade", "iris:ring", "wipe:soft", "bands:center", "strip:shutter", "flash", "blinds:open", "slide", "iris:medallion"],
  playful: ["blob", "ball", "dots", "wave", "tear", "flip", "iris:marker", "brush", "blob:bubble", "stripes"],
  tech: ["glitch", "scan", "mosaic", "xray", "crt:on", "dots:halftone", "bands:rows", "scan:tear", "tracking"],
  story: ["page-turn", "wipe:brush", "brush", "blob:ink", "tear:peel", "occluder:clouds", "fade", "iris"],
} as const;
export type OpusMood = keyof typeof OPUS_MOODS;
export const MOOD_IDS = Object.keys(OPUS_MOODS) as OpusMood[];
export const MOOD_AR: Record<OpusMood, string> = { calm: "هادي", energetic: "حماسي", elegant: "فخم", playful: "مرح", tech: "تقني", story: "قصصي" };
const AUTO = /^auto:(calm|energetic|elegant|playful|tech|story)(?::(\d{1,2}))?$/;
export const cleanMood = (v: unknown): OpusMood => (MOOD_IDS.includes(v as OpusMood) ? (v as OpusMood) : "elegant");
/** "auto:<mood>" (Shaheen picks, a different one at each cut), "auto:<mood>:<n>" (another round of the same family), "mix", or one name */
export const cleanOpus = (v: unknown): string | undefined => (v === "mix" || (typeof v === "string" && (NAMES.has(v) || AUTO.test(v))) ? (v as string) : undefined);
export const opusMoodOf = (opus: string | undefined): OpusMood | null => { const m = AUTO.exec(opus ?? ""); return m ? (m[1] as OpusMood) : null; };
/** the next round of the same family («🎲 غيّر») */
export const opusNext = (opus: string | undefined): string => { const m = AUTO.exec(opus ?? ""); return m ? `auto:${m[1]}:${(Number(m[2] ?? 0) + 1) % 50}` : "auto:elegant:1"; };

/** the transition at cut number i (0 = between the first and the second shot), or null */
export function opusAt(opus: string | undefined, i: number, seed = 0): string | null {
  if (!opus) return null;
  const m = AUTO.exec(opus);
  if (m) { const list = OPUS_MOODS[m[1] as OpusMood]; return list[(i * 7 + Number(m[2] ?? 0) * 3) % list.length]; }
  if (opus !== "mix") return NAMES.has(opus) ? opus : null;
  return OPUS_MIX[(i * 7 + seed) % OPUS_MIX.length];
}
