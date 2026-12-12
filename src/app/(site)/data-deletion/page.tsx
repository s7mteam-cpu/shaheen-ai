import { getContent } from "@/lib/data";
import { LegalDoc } from "@/components/site/LegalDoc";
import { getLang } from "@/lib/server/lang";
import { DELETION_AR, DELETION_EN } from "@/lib/legalTexts";

export const metadata = { title: "حذف البيانات | Data deletion" };
export const revalidate = 60;

/** (349) «حذف البيانات»: the page Meta's «Data deletion instructions URL» and the other platforms point to */
export default async function Page() {
  const [c, lang] = await Promise.all([getContent(), getLang()]);
  return <LegalDoc c={c} ar={DELETION_AR} en={DELETION_EN} titleAr="حذف البيانات" titleEn="Data deletion" lang={lang} />;
}
