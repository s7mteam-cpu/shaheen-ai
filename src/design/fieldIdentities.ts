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

/** a library of a field: each identity takes 22 of the 224 new designs (a different set per identity) and dresses 22 kinds of post in them, plus a calendar post and a chat post that have their own layouts.
 *  kinds[1] is the calendar post and kinds[29] the chat post; the other 28 kinds rotate between the identities. */
const SPECIAL = [1, 29];
const fieldPosts = (kinds: [string, string][], n: number, layouts: LayoutId[], off = 0, base = 201, size = 224): IdentityPost[] => {
  const plain = kinds.map((_, i) => i).filter((i) => !SPECIAL.includes(i)); // 28 kinds
  const out: IdentityPost[] = [];
  for (let j = 0; j < 22; j++) {
    const [name, brief] = kinds[plain[(j + 3 * n) % plain.length]];
    out.push({ name, brief, layout: layouts[(j + n) % layouts.length], r: `d${base + ((off + n * 22 + j) % size)}` });
  }
  for (const ki of SPECIAL) { const [name, brief] = kinds[ki]; out.push({ name, brief, layout: ki === 1 ? "calendar" : "chat", r: "" }); }
  return out;
};
const dentalPosts = (n: number, layouts: LayoutId[]) => fieldPosts(DENTAL_KINDS, n, layouts);

/** the 30 kinds of post a coach / trainer needs */
const COACH_KINDS: [string, string][] = [
  ["احجز جلسة مجانية", "دعوة لحجز جلسة تعارف مجانية مع رقم التواصل"],
  ["جلسات متاحة هذا الشهر", "تقويم شهري يبيّن الأيام المتاحة للجلسات"],
  ["من أنا", "تعريف بالمدرب وخبرته وما يقدمه"],
  ["رأي عميل", "كلمة من عميل عن تجربته ونتيجته"],
  ["اقتباس تحفيزي", "جملة تحفيزية قصيرة وقوية"],
  ["3 خطوات للنجاح", "ثلاث خطوات عملية مرقّمة لتحقيق هدف"],
  ["أخطاء شائعة", "أخطاء يقع فيها الناس وكيف يتجنبونها"],
  ["دورة قادمة", "إعلان دورة مع التاريخ والمكان وزر التسجيل"],
  ["ورشة عمل", "ورشة قصيرة بموعد وعدد مقاعد محدود"],
  ["باقة تدريب", "باقة جلسات بسعر وميزات"],
  ["خصم لفترة محدودة", "عرض على الجلسات أو الدورة مع مدة العرض"],
  ["ماذا ستتعلم", "قائمة بما سيتعلمه المشارك في الدورة"],
  ["نصيحة اليوم", "نصيحة وحدة قصيرة"],
  ["خرافة وحقيقة", "خرافة شائعة وتصحيحها"],
  ["سؤال وجواب", "سؤال يتكرر من العملاء وجوابه"],
  ["أرقام ونتائج", "عدد العملاء والجلسات ونسب النجاح"],
  ["قصة نجاح", "رحلة عميل من البداية للنتيجة"],
  ["تحدي 7 أيام", "تحدي قصير يدعو الناس للمشاركة"],
  ["كيف تبدأ", "كيف تبدأ رحلتك مع المدرب خطوة خطوة"],
  ["لمن هذه الدورة", "من يناسبه البرنامج"],
  ["لا تفوّت الفرصة", "تنبيه بقرب انتهاء التسجيل"],
  ["شكراً لثقتكم", "إنجاز أو عدد عملاء مع شكر"],
  ["عرض رمضان", "برنامج أو عرض الشهر الكريم"],
  ["بداية سنة جديدة", "أهداف السنة الجديدة وبرنامج البداية"],
  ["جلسة أونلاين", "جلسات عن بعد وكيف تتم"],
  ["كتاب أو مصدر", "توصية بكتاب أو أداة تفيد المتابع"],
  ["قبل وبعد", "تغيّر العميل قبل التدريب وبعده"],
  ["فريق العمل", "تعريف بفريق المدربين"],
  ["تواصل معنا", "طرق التواصل والحجز"],
  ["سؤال من عميل", "رد سريع على سؤال عميل بشكل محادثة"],
];

/** the 30 kinds of post a gym / personal trainer needs */
const GYM_KINDS: [string, string][] = [
  ["اشتراك جديد", "دعوة للاشتراك مع السعر ورقم التواصل"],
  ["مواعيد الحصص", "جدول حصص الأسبوع أو الشهر"],
  ["عرض الاشتراك", "خصم على الاشتراك مع مدة العرض"],
  ["تحدي 30 يوم", "تحدي لياقة شهري"],
  ["تعريف بالمدرب", "المدرب وشهاداته وتخصصه"],
  ["تمرين اليوم", "تمرين واحد مع عدد التكرارات"],
  ["نصيحة تغذية", "نصيحة غذائية قصيرة"],
  ["قبل وبعد", "تحول عضو قبل وبعد"],
  ["رأي عضو", "كلمة من عضو عن تجربته"],
  ["مرافق النادي", "ما يتوفر في النادي من أجهزة وخدمات"],
  ["باقات التدريب الشخصي", "باقات جلسات مع مدرب"],
  ["حصة تجريبية مجانية", "دعوة لتجربة حصة بدون التزام"],
  ["اقتباس تحفيزي", "جملة تحفز على التمرين"],
  ["أخطاء التمرين", "أخطاء شائعة وكيف تتجنبها"],
  ["خرافة وحقيقة", "خرافة لياقة شائعة وتصحيحها"],
  ["سؤال وجواب", "سؤال يتكرر من الأعضاء"],
  ["أرقام ونتائج", "عدد الأعضاء والنتائج"],
  ["حصص النساء", "حصص خاصة للنساء وأوقاتها"],
  ["حصص الأطفال", "نادي الأطفال وأوقاته"],
  ["بدون ربط حزام", "ابدأ اليوم بدون رسوم تسجيل"],
  ["عرض رمضان", "أوقات النادي وعروض الشهر الكريم"],
  ["إجازة العيد", "أوقات الدوام خلال العيد"],
  ["افتتاح فرع جديد", "إعلان فرع جديد وعنوانه"],
  ["نتائج التحدي", "الفائزون بالتحدي"],
  ["مكملات وتغذية", "نصيحة عن المكملات"],
  ["الإحماء والتمدد", "أهمية الإحماء وطريقته"],
  ["فريق المدربين", "تعريف بفريق المدربين"],
  ["الدوام والموقع", "العنوان وأوقات الدوام وزر الاشتراك"],
  ["الاشتراك السنوي", "باقة سنوية بسعر مخفض"],
  ["سؤال من عضو", "رد سريع على سؤال عضو بشكل محادثة"],
];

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
  { id: "coach-1", field: "coach", name: "ليموني وأسود", mood: "جريء وواضح",
    colors: { bg: "#0F0F10", ink: "#FFFFFF", accent: "#C6F432", soft: "#1B1B1D" }, deco: "sparkle", frame: "none", font: "Changa",
    photo: "confident coach, bold lime and black look, studio light", posts: fieldPosts(COACH_KINDS, 0, LAYOUT_A, 0, 425, 220) },
  { id: "coach-2", field: "coach", name: "كحلي وليموني", mood: "قوي وحديث",
    colors: { bg: "#0E3B4A", ink: "#FFFFFF", accent: "#C8F03C", soft: "#155168" }, deco: "geo", frame: "none", font: "Tajawal",
    photo: "calm professional coach, deep teal and lime, clean studio", posts: fieldPosts(COACH_KINDS, 1, LAYOUT_B, 0, 425, 220) },
  { id: "coach-3", field: "coach", name: "كريمي وأخضر", mood: "دافئ وصادق",
    colors: { bg: "#F2EEE4", ink: "#1B2E1B", accent: "#5BA53A", soft: "#FFFFFF" }, deco: "blob", frame: "rounded", font: "Cairo",
    photo: "warm friendly coach, cream and green, natural light", posts: fieldPosts(COACH_KINDS, 2, LAYOUT_A, 0, 425, 220) },
  { id: "coach-4", field: "coach", name: "أزرق كهربائي", mood: "طاقة وحماس",
    colors: { bg: "#1D3BE8", ink: "#FFFFFF", accent: "#FFE45C", soft: "#2F4DF0" }, deco: "circles", frame: "none", font: "Almarai",
    photo: "energetic coach, electric blue and yellow, bright light", posts: fieldPosts(COACH_KINDS, 3, LAYOUT_B, 0, 425, 220) },
  { id: "coach-5", field: "coach", name: "أصفر وبنفسجي", mood: "مرح وعصري",
    colors: { bg: "#FFF35C", ink: "#1A1030", accent: "#7C5CF0", soft: "#FFFFFF" }, deco: "confetti", frame: "none", font: "Changa",
    photo: "playful modern coach, yellow and purple, bright", posts: fieldPosts(COACH_KINDS, 4, LAYOUT_A, 0, 425, 220) },
  { id: "coach-6", field: "coach", name: "وردي ترابي", mood: "هادئ وأنيق",
    colors: { bg: "#E9DDD9", ink: "#3F3B3B", accent: "#A97B73", soft: "#F7F1EE" }, deco: "lines", frame: "corners", font: "Almarai",
    photo: "calm life coach, dusty rose and taupe, soft light", posts: fieldPosts(COACH_KINDS, 5, LAYOUT_B, 0, 425, 220) },
  { id: "coach-7", field: "coach", name: "فحمي ونحاسي", mood: "رزين وفاخر",
    colors: { bg: "#2F2F31", ink: "#F1EDE8", accent: "#C28A57", soft: "#3A3A3D" }, deco: "lines", frame: "double", font: "Cairo",
    photo: "premium coach, charcoal and copper, warm light", posts: fieldPosts(COACH_KINDS, 6, LAYOUT_A, 0, 425, 220) },
  { id: "coach-8", field: "coach", name: "بنفسجي ملكي", mood: "مميز وجريء",
    colors: { bg: "#6D4AF2", ink: "#FFFFFF", accent: "#D9F34A", soft: "#5B3BDB" }, deco: "sparkle", frame: "none", font: "Tajawal",
    photo: "bold coach, royal purple and lime, studio", posts: fieldPosts(COACH_KINDS, 7, LAYOUT_B, 0, 425, 220) },
  { id: "coach-9", field: "coach", name: "أسود وأزرق", mood: "احترافي وحاد",
    colors: { bg: "#0A0A0F", ink: "#FFFFFF", accent: "#2F6BFF", soft: "#16161D" }, deco: "grid", frame: "none", font: "Changa",
    photo: "sharp business coach, black and blue, dark studio", posts: fieldPosts(COACH_KINDS, 8, LAYOUT_A, 0, 425, 220) },
  { id: "coach-10", field: "coach", name: "عاجي وبني", mood: "كلاسيكي هادئ",
    colors: { bg: "#F4EFE6", ink: "#2A211A", accent: "#A8672F", soft: "#FFFFFF" }, deco: "arc", frame: "none", font: "Almarai",
    photo: "classic mentor, ivory and brown, soft daylight", posts: fieldPosts(COACH_KINDS, 9, LAYOUT_B, 0, 425, 220) },
  { id: "gym-1", field: "gym", name: "أسود ونيون", mood: "قوي وحماسي",
    colors: { bg: "#0B0B0B", ink: "#FFFFFF", accent: "#B6F32D", soft: "#161616" }, deco: "geo", frame: "none", font: "Changa",
    photo: "gym training scene, black and neon green, dramatic light", posts: fieldPosts(GYM_KINDS, 0, LAYOUT_B, 0, 645, 220) },
  { id: "gym-2", field: "gym", name: "أخضر داكن وليموني", mood: "رياضي وحديث",
    colors: { bg: "#06362F", ink: "#FFFFFF", accent: "#C8F03C", soft: "#0C4A41" }, deco: "lines", frame: "none", font: "Tajawal",
    photo: "modern gym, deep green and lime, clean light", posts: fieldPosts(GYM_KINDS, 1, LAYOUT_A, 0, 645, 220) },
  { id: "gym-3", field: "gym", name: "أزرق وأبيض", mood: "نظيف وواضح",
    colors: { bg: "#FFFFFF", ink: "#0A2A6B", accent: "#1D6BFF", soft: "#EAF1FF" }, deco: "circles", frame: "none", font: "Almarai",
    photo: "bright gym, white and blue, daylight", posts: fieldPosts(GYM_KINDS, 2, LAYOUT_B, 0, 645, 220) },
  { id: "gym-4", field: "gym", name: "برتقالي وأسود", mood: "طاقة عالية",
    colors: { bg: "#141414", ink: "#FFFFFF", accent: "#FF6A1A", soft: "#1F1F1F" }, deco: "sparkle", frame: "none", font: "Changa",
    photo: "intense gym workout, black and orange", posts: fieldPosts(GYM_KINDS, 3, LAYOUT_A, 0, 645, 220) },
  { id: "gym-5", field: "gym", name: "ليموني وفحمي", mood: "جريء وعصري",
    colors: { bg: "#C6F432", ink: "#101010", accent: "#101010", soft: "#E4FF8A" }, deco: "geo", frame: "none", font: "Tajawal",
    photo: "bold gym, lime and charcoal, studio", posts: fieldPosts(GYM_KINDS, 4, LAYOUT_B, 0, 645, 220) },
  { id: "gym-6", field: "gym", name: "أحمر وأسود", mood: "قوة وتحدي",
    colors: { bg: "#0F0F0F", ink: "#FFFFFF", accent: "#E5213A", soft: "#1C1C1C" }, deco: "lines", frame: "none", font: "Cairo",
    photo: "powerful gym, black and red", posts: fieldPosts(GYM_KINDS, 5, LAYOUT_A, 0, 645, 220) },
  { id: "gym-7", field: "gym", name: "رملي ونعناعي", mood: "هادئ ولياقة صحية",
    colors: { bg: "#EFE9DD", ink: "#1F3A34", accent: "#2E8B74", soft: "#FFFFFF" }, deco: "blob", frame: "rounded", font: "Almarai",
    photo: "calm wellness studio, sand and mint, natural light", posts: fieldPosts(GYM_KINDS, 6, LAYOUT_B, 0, 645, 220) },
  { id: "gym-8", field: "gym", name: "كحلي وأصفر", mood: "رياضي كلاسيكي",
    colors: { bg: "#0B1F4B", ink: "#FFFFFF", accent: "#FFC21A", soft: "#12306F" }, deco: "circles", frame: "none", font: "Tajawal",
    photo: "sports club, navy and yellow", posts: fieldPosts(GYM_KINDS, 7, LAYOUT_A, 0, 645, 220) },
  { id: "gym-9", field: "gym", name: "بنفسجي وليموني", mood: "عصري ومميز",
    colors: { bg: "#2A1458", ink: "#FFFFFF", accent: "#D2F24A", soft: "#3A2078" }, deco: "sparkle", frame: "none", font: "Changa",
    photo: "modern fitness studio, purple and lime", posts: fieldPosts(GYM_KINDS, 8, LAYOUT_B, 0, 645, 220) },
  { id: "gym-10", field: "gym", name: "رمادي وتركوازي", mood: "نظيف واحترافي",
    colors: { bg: "#ECEFF1", ink: "#12232B", accent: "#0FA3B1", soft: "#FFFFFF" }, deco: "grid", frame: "none", font: "Cairo",
    photo: "clean professional fitness center, grey and teal", posts: fieldPosts(GYM_KINDS, 9, LAYOUT_A, 0, 645, 220) },
];

export const identitiesOf = (field: string) => FIELD_IDENTITIES.filter((x) => x.field === field);

/** Umbrella: a field with no library of its own borrows the library of the closest field that has one. */
export const UMBRELLA: Record<string, string> = { education: "coach", teacher: "coach", driving: "coach", nutrition: "gym" };
/** The library a field really uses: its own, else its umbrella's, else none. */
export const libraryOf = (field: string) => { const own = identitiesOf(field); if (own.length) return own; const up = UMBRELLA[field]; return up ? identitiesOf(up) : []; };
export const identityById = (id?: string | null) => FIELD_IDENTITIES.find((x) => x.id === id);
