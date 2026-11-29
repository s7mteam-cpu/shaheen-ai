// «هويات المجال»: each field has several identities. An identity is one complete look (colours, decoration, frame, font)
// with its own set of posts. A customer takes ONE identity of his field, so two customers of the same field look different.
import type { Deco, Frame, LayoutId } from "./spec";

export type IdentityPost = { name: string; layout: LayoutId; brief: string };
export type FieldIdentity = {
  id: string; field: string; name: string; mood: string;
  colors: { bg: string; ink: string; accent: string; soft: string };
  deco: Deco; frame: Frame; font: string; photo: string;
  posts: IdentityPost[];
};

/** the 20 kinds of post a dental clinic needs (each identity dresses all of them in its own look) */
const DENTAL_KINDS: [string, string][] = [
  ["حجز موعد", "دعوة لحجز موعد مع رقم التواصل"],
  ["متاح هذا الشهر", "المواعيد المتاحة هذا الشهر"],
  ["طوارئ الأسنان", "خدمة الطوارئ وأوقاتها"],
  ["عرض تبييض الأسنان", "خصم على التبييض مع مدة العرض"],
  ["عرض زراعة الأسنان", "باقة زراعة بسعر مميز"],
  ["فحص الأطفال", "فحص أسنان الأطفال ولطف التعامل"],
  ["قبل وبعد", "ابتسامة قبل وبعد العلاج"],
  ["قائمة الخدمات", "خدمات العيادة في قائمة قصيرة"],
  ["نصيحة اليوم", "نصيحة وحدة للعناية بالأسنان"],
  ["خرافة وحقيقة", "خرافة شائعة وتصحيحها"],
  ["سؤال وجواب", "سؤال يتكرر من المرضى وجوابه"],
  ["تعريف بالطبيب", "الطبيب وتخصصه وخبرته"],
  ["رأي مريض", "كلمة من مريض عن تجربته"],
  ["الدوام والموقع", "أوقات الدوام والعنوان"],
  ["تقويم الأسنان", "التقويم وأنواعه ومدته"],
  ["تنظيف وتلميع", "تنظيف الجير وتلميع الأسنان"],
  ["العناية بعد العلاج", "تعليمات بعد العلاج"],
  ["كم مرة تزور الطبيب", "الفحص الدوري كل ستة أشهر"],
  ["أسباب التسوس", "ما الذي يسبب التسوس وكيف نتجنبه"],
  ["شكراً لثقتكم", "إنجاز أو عدد مرضى مع شكر"],
];

const LAYOUT_A: LayoutId[] = ["cta", "classic", "bold", "offer", "offer", "photo", "split", "bento", "point", "quote", "classic", "cover", "quote", "cta", "bento", "split", "point", "minimal", "point", "cover"];
const LAYOUT_B: LayoutId[] = ["minimal", "bento", "cta", "bold", "photo", "split", "split", "point", "classic", "quote", "minimal", "photo", "quote", "bento", "cover", "offer", "classic", "point", "bold", "classic"];

const posts = (layouts: LayoutId[]): IdentityPost[] => DENTAL_KINDS.map(([name, brief], i) => ({ name, brief, layout: layouts[i] }));

export const FIELD_IDENTITIES: FieldIdentity[] = [
  { id: "dental-1", field: "dental", name: "ابتسامة سماوية", mood: "نظيف وهادئ",
    colors: { bg: "#F0F9FF", ink: "#0B2A3F", accent: "#0EA5E9", soft: "#FFFFFF" }, deco: "waves", frame: "rounded", font: "Cairo",
    photo: "bright modern dental clinic, friendly dentist, calm light", posts: posts(LAYOUT_A) },
  { id: "dental-2", field: "dental", name: "عيادة فاخرة", mood: "راقٍ ومميز",
    colors: { bg: "#0B2A4A", ink: "#FFFFFF", accent: "#C9A45C", soft: "#12385F" }, deco: "lines", frame: "gold", font: "Almarai",
    photo: "premium dental clinic interior, warm gold light, confident patient smile", posts: posts(LAYOUT_B) },
];

export const identitiesOf = (field: string) => FIELD_IDENTITIES.filter((x) => x.field === field);
export const identityById = (id?: string | null) => FIELD_IDENTITIES.find((x) => x.id === id);
