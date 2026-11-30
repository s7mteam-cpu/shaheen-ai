// «هويات المجال»: each field has several identities. An identity is one complete look (colours, decoration, frame, font)
// with its own set of posts. A customer takes ONE identity of his field, so two customers of the same field look different.
import type { Deco, Frame, LayoutId } from "./spec";

export type IdentityPost = { name: string; layout: LayoutId; brief: string; r: string /** one of the 200 photo/headline designs (dNNN), a different one for every post */ };
export type FieldIdentity = {
  id: string; field: string; name: string; mood: string;
  colors: { bg: string; ink: string; accent: string; soft: string };
  deco: Deco; frame: Frame; font: string; photo: string;
  posts: IdentityPost[];
  /** top bar + call card around every post (clinic look) */
  chrome?: boolean;
};

/** the 30 kinds of post a dental clinic needs (each identity dresses all of them in its own look) */
const DENTAL_KINDS: [string, string][] = [
  ["حجز موعد", "دعوة لحجز موعد مع رقم التواصل"],
  ["متاح هذا الشهر", "تقويم شهري يبيّن الأيام المتاحة للحجز"],
  ["طوارئ الأسنان", "طوارئ على مدار الساعة مع أسئلة قصيرة (ألم شديد؟ سن مكسور؟ تورم؟) وزر اتصال"],
  ["عرض تبييض الأسنان", "خصم على التبييض مع مدة العرض"],
  ["عرض زراعة الأسنان", "باقة زراعة بسعر وخصم مع قائمة ميزات وختم ضمان"],
  ["فحص الأطفال", "فحص سنوي للأطفال مع ختم هدية بعد الزيارة"],
  ["قبل وبعد", "ابتسامة قبل وبعد العلاج"],
  ["قائمة الخدمات", "خدمات العيادة بعلامات صح مع صورة"],
  ["نصيحة اليوم", "نصيحة وحدة للعناية بالأسنان"],
  ["خرافة وحقيقة", "خرافة شائعة وتصحيحها"],
  ["سؤال وجواب", "سؤال يتكرر من المرضى وجوابه"],
  ["تعريف بالطبيب", "الطبيب وتخصصه وخبرته"],
  ["رأي مريض", "كلمة من مريض عن تجربته"],
  ["الدوام والموقع", "العنوان وأوقات الدوام والبريد وزر الحجز"],
  ["تقويم الأسنان", "التقويم وأنواعه ومدته"],
  ["تنظيف وتلميع", "تنظيف الجير وتلميع الأسنان"],
  ["العناية بعد العلاج", "تعليمات بعد العلاج"],
  ["كم مرة تزور الطبيب", "الفحص الدوري كل ستة أشهر"],
  ["أسباب التسوس", "ما الذي يسبب التسوس وكيف نتجنبه"],
  ["شكراً لثقتكم", "إنجاز أو عدد مرضى مع شكر"],
  ["عرض رمضان", "عروض وأوقات دوام الشهر الكريم"],
  ["إجازة العيد", "أوقات الدوام خلال إجازة العيد"],
  ["افتتاح فرع جديد", "إعلان فرع جديد وعنوانه"],
  ["ابتسامة هوليوود", "تجميل الأسنان بالقشور والتلبيسات"],
  ["علاج العصب بدون خوف", "تطمين المريض قبل علاج العصب"],
  ["أول زيارة للطفل", "كيف نجهز الطفل لأول زيارة"],
  ["فريق العيادة", "تعريف بفريق الأطباء والمساعدين"],
  ["التغذية والأسنان", "أطعمة تحمي الأسنان وأخرى تضرها"],
  ["طرق الدفع والتقسيط", "طرق الدفع المتاحة في العيادة"],
  ["محادثة مع العيادة", "رد سريع على سؤال مريض بشكل محادثة (تحتاج حالة عاجلة؟ تكلم معنا الآن)"],
];

const LAYOUT_A: LayoutId[] = ["cta", "classic", "bold", "offer", "offer", "photo", "split", "bento", "point", "quote", "classic", "cover", "quote", "cta", "bento", "split", "point", "minimal", "point", "cover"];
const LAYOUT_B: LayoutId[] = ["minimal", "bento", "cta", "bold", "photo", "split", "split", "point", "classic", "quote", "minimal", "photo", "quote", "bento", "cover", "offer", "classic", "point", "bold", "classic"];

/** the new dental library: 224 designs (d201-d424) inspired by real dental-clinic post packs. Each identity takes 22 of them (a different set per identity, no design is used twice)
 *  and dresses 22 kinds of post in them, plus a calendar post and a chat post that have their own layouts. */
const SPECIAL = [1, 29]; // calendar, chat
const PLAIN_KINDS = DENTAL_KINDS.map((_, i) => i).filter((i) => !SPECIAL.includes(i)); // 28 kinds
const dentalPosts = (n: number, layouts: LayoutId[]): IdentityPost[] => {
  const out: IdentityPost[] = [];
  for (let j = 0; j < 22; j++) {
    const ki = PLAIN_KINDS[(j + 3 * n) % PLAIN_KINDS.length];
    const [name, brief] = DENTAL_KINDS[ki];
    out.push({ name, brief, layout: layouts[(j + n) % layouts.length], r: `d${201 + n * 22 + j}` });
  }
  for (const ki of SPECIAL) { const [name, brief] = DENTAL_KINDS[ki]; out.push({ name, brief, layout: ki === 1 ? "calendar" : "chat", r: "" }); }
  return out;
};

export const FIELD_IDENTITIES: FieldIdentity[] = [
  { id: "dental-1", field: "dental", name: "ابتسامة سماوية", mood: "نظيف وهادئ",
    colors: { bg: "#F0F9FF", ink: "#0B2A3F", accent: "#0EA5E9", soft: "#FFFFFF" }, deco: "waves", frame: "rounded", font: "Cairo",
    photo: "bright modern dental clinic, friendly dentist, calm light", posts: dentalPosts(0, LAYOUT_A) },
  { id: "dental-2", field: "dental", name: "عيادة فاخرة", mood: "راقٍ ومميز",
    colors: { bg: "#0B2A4A", ink: "#FFFFFF", accent: "#C9A45C", soft: "#12385F" }, deco: "lines", frame: "gold", font: "Almarai",
    photo: "premium dental clinic interior, warm gold light, confident patient smile", posts: dentalPosts(1, LAYOUT_B) },
  { id: "dental-3", field: "dental", name: "بياض ملكي", mood: "قوي وواضح",
    colors: { bg: "#FFFFFF", ink: "#0A2A6B", accent: "#1D4ED8", soft: "#E8F0FF" }, deco: "circles", frame: "none", font: "Tajawal",
    photo: "giant glossy white tooth on clean white background, royal blue accents, studio light", posts: dentalPosts(2, LAYOUT_A) },
  { id: "dental-4", field: "dental", name: "ابتسامة وردية", mood: "لطيف ودافئ",
    colors: { bg: "#FDF0F3", ink: "#4A1D2E", accent: "#E0527A", soft: "#FFFFFF" }, deco: "blob", frame: "rounded", font: "Almarai",
    photo: "soft pink dental clinic, smiling child and mother, gentle warm light", posts: dentalPosts(3, LAYOUT_B) },
  { id: "dental-5", field: "dental", name: "نعناع نظيف", mood: "صحي وحديث",
    colors: { bg: "#ECFDF8", ink: "#073B34", accent: "#0D9488", soft: "#FFFFFF" }, deco: "dots", frame: "corners", font: "Cairo",
    photo: "fresh mint and teal modern dental clinic, clean surfaces, bright natural light", posts: dentalPosts(4, LAYOUT_A) },
  { id: "dental-6", field: "dental", name: "بنفسجي عصري", mood: "عصري ومميز",
    colors: { bg: "#F5F3FF", ink: "#2E1065", accent: "#7C3AED", soft: "#FFFFFF" }, deco: "sparkle", frame: "none", font: "Changa",
    photo: "friendly dentist in white coat smiling, clean cut-out look, soft lavender studio background, modern dental clinic", posts: dentalPosts(5, LAYOUT_B) },
  { id: "dental-7", field: "dental", name: "لافندر الاتصال", mood: "واضح وسريع الحجز", chrome: true,
    colors: { bg: "#E9E6F8", ink: "#1E1B4B", accent: "#5B50C8", soft: "#FFFFFF" }, deco: "lines", frame: "none", font: "Tajawal",
    photo: "friendly dentist and calm clinic scene, soft lavender tones, clean modern look", posts: dentalPosts(6, LAYOUT_A) },
  { id: "dental-8", field: "dental", name: "مرجاني دافئ", mood: "ودود ومشرق",
    colors: { bg: "#FFF4EE", ink: "#4A1D10", accent: "#F26B3A", soft: "#FFFFFF" }, deco: "confetti", frame: "none", font: "Cairo",
    photo: "warm coral and cream dental clinic, smiling family, sunny light", posts: dentalPosts(7, LAYOUT_B) },
  { id: "dental-9", field: "dental", name: "زمردي ليلي", mood: "فخم وهادئ",
    colors: { bg: "#06302C", ink: "#FFFFFF", accent: "#34D399", soft: "#0B4640" }, deco: "geo", frame: "double", font: "Tajawal",
    photo: "deep emerald dental clinic, glowing white smile, elegant dark teal light", posts: dentalPosts(8, LAYOUT_A) },
  { id: "dental-10", field: "dental", name: "رمادي أنيق", mood: "رسمي ونظيف",
    colors: { bg: "#F4F4F5", ink: "#18181B", accent: "#0F766E", soft: "#FFFFFF" }, deco: "grid", frame: "none", font: "Almarai",
    photo: "minimal grey and white dental clinic, professional dentist, soft studio light", posts: dentalPosts(9, LAYOUT_B) },
];

export const identitiesOf = (field: string) => FIELD_IDENTITIES.filter((x) => x.field === field);
export const identityById = (id?: string | null) => FIELD_IDENTITIES.find((x) => x.id === id);
