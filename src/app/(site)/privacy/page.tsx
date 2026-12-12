import { getContent } from "@/lib/data";
import { LegalDoc } from "@/components/site/LegalDoc";
import { getLang } from "@/lib/server/lang";
import { RetentionClause } from "@/components/site/RetentionClause";
import { SOCIAL_PRIVACY_AR, SOCIAL_PRIVACY_EN } from "@/lib/legalTexts";

export const metadata = { title: "سياسة الخصوصية | Privacy Policy" };
export const revalidate = 60;

/** The text lives in «نصوص وصور الموقع ← الصفحات القانونية» — edit it there and this page follows. */
export default async function Page() {
  const [c, lang] = await Promise.all([getContent(), getLang()]);
  // (349) the social-accounts part is always added (unless the saved text already carries it)
  const ar = c.legal.privacy.includes("/data-deletion") ? c.legal.privacy : `${c.legal.privacy}\n\n${SOCIAL_PRIVACY_AR}`;
  const en = !c.legal.privacy_en?.trim() || c.legal.privacy_en.includes("/data-deletion") ? c.legal.privacy_en : `${c.legal.privacy_en}\n\n${SOCIAL_PRIVACY_EN}`;
  return <><LegalDoc c={c} ar={ar} en={en} titleAr="سياسة الخصوصية" titleEn="Privacy Policy" lang={lang} /><RetentionClause c={c} lang={lang} /></>;
}
