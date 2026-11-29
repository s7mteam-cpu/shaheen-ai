import type { Industry } from "./industries";
import { MORE_FIELDS, type MoreField } from "./moreFields";

/** Arabic search that forgives how people type: no accents, أ/إ/آ = ا, ى = ي, ة = ه, and the leading «ال». */
export const norm = (s: string) =>
  s.toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .split(/[\s/،,\-_]+/).filter(Boolean).map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w)).join(" ");

/** The words people really type for each field («اسناني», «طبيب أسنان», «كوفي», «ميكانيكي»…), besides its own name. */
const WORDS: Record<string, string> = {
  dental: "أسنان اسناني طبيب أسنان دكتور أسنان عيادة أسنان تقويم زراعة أسنان",
  clinic: "طبيب دكتور عيادة طب مستشفى جلدية عيون أطفال نساء وولادة مجمع طبي",
  pharmacy: "صيدلاني دوا أدوية صيدلية",
  tires: "بنشر بنشرجي إطارات كفرات تواير بنشرية",
  garage: "ميكانيكي ورشة كراج سمكري صيانة سيارات",
  carwash: "غسيل سيارات تلميع مغسلة سيارات",
  restaurant: "مطعم أكل وجبات شاورما برجر مندي مشاوي",
  cafe: "كوفي قهوة مقهى كافيه قهوة مختصة",
  sweets: "حلويات مخبز كيك كعك معجنات توزيعات",
  salon: "صالون تجميل مكياج كوافير شعر أظافر نيل",
  barber: "حلاق صالون رجالي بربر قص شعر",
  gym: "جيم نادي لياقة مدرب شخصي رياضة",
  realestate: "عقار عقارات شقق وسيط عقاري أراضي",
  contracting: "مقاول بناء تشطيب مقاولات ترميم",
  interior: "ديكور مصمم داخلي أثاث مفروشات",
  abaya: "عباية عبايات أزياء فساتين ملابس نسائية",
  perfume: "عطر عطور بخور دهن عود عود",
  jewelry: "مجوهرات ذهب ساعات الماس",
  law: "محامي محاماة قانوني استشارات",
  accounting: "محاسب محاسبة مدقق ضرائب مالية",
  photography: "مصور تصوير استوديو",
  flowers: "ورد زهور هدايا بوكيه",
  tech: "برمجة مبرمج تطبيقات تصميم مواقع شركة تقنية",
  store: "متجر متجر الكتروني بيع اونلاين سلة زد",
  agency: "تسويق اعلان وكالة سوشال ميديا",
  teacher: "معلم معلمة مدرس دروس تقوية",
  education: "مدرسة أكاديمية معهد تدريب جامعة",
  coach: "كوتش مدرب تطوير ذات حياة",
  kids: "حضانة أطفال روضة",
  travel: "سفر سياحة تذاكر حجوزات",
  hotel: "فندق شاليه منتجع نزل",
  vet: "بيطري حيوانات قطط كلاب أليفة",
  spa: "سبا مساج تدليك استرخاء",
  tailor: "خياط تفصيل خياطة",
  dates: "تمور تمر عسل",
  catering: "طبخ بيتي ولائم بوفيه ضيافة",
  driving: "قيادة تعليم سواقة رخصة",
  moving: "نقل عفش شحن",
  ac: "تكييف مكيفات سباك كهربائي صيانة منزلية",
  carrental: "تأجير سيارات بيع سيارات معرض سيارات",
  printing: "مطبعة طباعة لوحات",
  charity: "جمعية خيري تبرعات",
  laundry: "مغسلة مكوى غسيل ملابس دراي كلين",
  freelancer: "مستقل مصمم فريلانسر صانع محتوى مؤثر",
  grocery: "بقالة سوبرماركت جمعية تعاونية",
  juice: "عصير مثلجات ايس كريم ايسكريم",
  fashion: "ملابس أحذية شنط بوتيك",
  kidsstore: "ملابس أطفال ألعاب أطفال",
  trips: "رحلات كشته مخيم بر",
  gaming: "ألعاب ترفيه بلايستيشن",
  bookstore: "مكتبة قرطاسية",
  plants: "مشتل نباتات زراعة حدائق",
  homebiz: "مشروع منزلي حرف يدوي أسر منتجة انستغرام",
  insurance: "تأمين وساطة",
  delivery: "توصيل طلبات مندوب",
  security: "كاميرات أمن أنظمة إنذار",
  trading: "تجارة استيراد تصدير",
  cleaning: "تنظيف خدمات منزلية عاملة شركة تنظيف",
  events: "مناسبات حفلات تنسيق أعراس أفراح",
  nutrition: "تغذية دايت وجبات صحية أخصائي تغذية",
  electronics: "إلكترونيات جوالات موبايل لابتوبات",
};

const cache = new Map<string, string>();
const hay = (i: Industry) => {
  let h = cache.get(i.id);
  if (h === undefined) { h = ` ${norm(i.label)} ${norm(WORDS[i.id] ?? "")} `; cache.set(i.id, h); }
  return h;
};

/** True when what the customer typed (any of its words, or the whole of it) is part of the field's name or of the words people use for it. */
export function industryMatches(i: Industry, q: string): boolean {
  const n = norm(q);
  if (!n) return true;
  const h = hay(i);
  return h.includes(n) || n.split(" ").every((w) => h.includes(w));
}

const moreCache = new Map<string, string>();
/** The extra fields (beyond the main 62) that fit what the customer typed. */
export function moreMatches(q: string): MoreField[] {
  const n = norm(q);
  if (!n) return [];
  return MORE_FIELDS.filter((f) => {
    let h = moreCache.get(f.label);
    if (h === undefined) { h = ` ${norm(f.label)} ${norm(f.words)} `; moreCache.set(f.label, h); }
    return h.includes(n) || n.split(" ").every((w) => h!.includes(w));
  }).slice(0, 60);
}

/** every separate field with an official name, to browse when nothing is typed */
export const allFields = (): MoreField[] => MORE_FIELDS;

/** The main field closest to a field the customer picked by name from the extra list (exact name only; null when he typed his own words). */
export function parentOfLabel(text?: string | null): string | undefined {
  const n = norm(text ?? "");
  return n ? MORE_FIELDS.find((f) => norm(f.label) === n)?.parent : undefined;
}
