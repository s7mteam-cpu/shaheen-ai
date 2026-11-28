import Image from "next/image";
import Link from "next/link";
import { Circuit } from "@/components/Circuit";
import { getChosenLang, getLang } from "@/lib/server/lang";
import { ThemeToggle, ThemeSwitch } from "@/components/ThemeToggle";
import { tr } from "@/lib/i18n";
import { LangToggle } from "@/components/LangToggle";
import { CurrencyToggle } from "@/components/CurrencyToggle";
import { getMoney } from "@/lib/server/money";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [lang, chosen, { cur }] = await Promise.all([getLang(), getChosenLang(), getMoney()]);
  const T = (ar: string, en: string) => tr(lang, ar, en);
  return (
    <div className="flex min-h-[100dvh] flex-wrap max-lg:bg-navy-800">
      <main className="flex min-w-0 flex-[1_1_480px] items-center justify-center px-6 py-12 max-lg:items-start max-lg:px-4 max-lg:py-6">
        <div className="flex w-full max-w-[420px] flex-col gap-7 max-lg:max-w-none max-lg:gap-5">
          <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-800 max-lg:border max-lg:border-gold-500/50"><Image src="/brand/eagle.png" alt="" width={32} height={32} /></span>
            <span className="text-[22px] font-bold text-navy-900 max-lg:text-gold-500">{T("شاهين", "Shaheen")}</span>
          </Link>
          <span className="flex items-center gap-2 max-lg:hidden"><LangToggle lang={chosen} light /><CurrencyToggle cur={cur} lang={lang} light /><ThemeToggle light /></span>
          <span className="flex items-center gap-1.5 lg:hidden"><LangToggle lang={chosen} /><ThemeSwitch /></span>
          </div>
          <div className="max-lg:rounded-3xl max-lg:border-t-2 max-lg:border-gold-500 max-lg:bg-white max-lg:p-5 max-lg:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)]">{children}</div>
        </div>
      </main>
      <aside className="relative hidden min-w-0 flex-[1_1_520px] items-center justify-center overflow-hidden bg-navy-800 p-12 lg:flex">
        <Circuit className="absolute inset-0 h-full w-full opacity-20" />
        <div className="relative flex max-w-md flex-col items-center gap-6 text-center">
          <Image src="/brand/eagle.png" alt="" width={180} height={180} />
          <h2 className="text-[34px] font-bold leading-snug text-white">{T("محتوى مشروعك، ", "Your brand's content, ")}<span className="text-gold-500">{T("بلمسة شاهين", "the Shaheen way")}</span></h2>
          <p className="text-[17px] leading-8 text-white/80">{T("صور، فيديو، إعلانات وأصوات — من فكرة مكتوبة بالعربي إلى عمل جاهز للنشر.", "Images, videos, ads and voiceovers — from a written idea to work ready to publish.")}</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {(lang === "en" ? ["Arabic & dialects", "Your brand identity", "Clear credit pricing"] : ["بالعربي وباللهجات", "بهويتك التجارية", "تكلفة واضحة بالريشة"]).map((t) => (
              <span key={t} className="rounded-full border border-gold-500/45 px-3.5 py-1.5 text-sm text-gold-500">{t}</span>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
