import { getContent } from "@/lib/data";
import { LegalDoc } from "@/components/site/LegalDoc";
import { getLang } from "@/lib/server/lang";
import { RetentionClause } from "@/components/site/RetentionClause";
import { SOCIAL_TERMS_AR, SOCIAL_TERMS_EN } from "@/lib/legalTexts";

export const metadata = { title: "شروط الاستخدام | Terms of Service" };
export const revalidate = 60;

/** The text lives in «نصوص وصور الموقع ← الصفحات القانونية» — edit it there and this page follows. */
export default async function Page() {
  const [c, lang] = await Promise.all([getContent(), getLang()]);
  // (349) publishing and ads on his own accounts: always added (unless the saved text already carries it)
  const ar = c.legal.terms.includes("/data-deletion") ? c.legal.terms : `${c.legal.terms}\n\n${SOCIAL_TERMS_AR}`;
  const en = !c.legal.terms_en?.trim() || c.legal.terms_en.includes("/data-deletion") ? c.legal.terms_en : `${c.legal.terms_en}\n\n${SOCIAL_TERMS_EN}`;
  return <><LegalDoc c={c} ar={ar} en={en} titleAr="شروط الاستخدام" titleEn="Terms of Service" lang={lang} /><RetentionClause c={c} lang={lang} /></>;
}
