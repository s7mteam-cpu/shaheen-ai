import Image from "next/image";
import Link from "next/link";
import { Circuit } from "@/components/Circuit";
import { getLang } from "@/lib/server/lang";
import { tr } from "@/lib/i18n";

export async function generateMetadata() { return { title: (await getLang()) === "en" ? "Welcome | Shaheen" : "أهلاً بك | شاهين" }; }

/** The app's front door: a short welcome before sign-in. Signed-in visitors never see it (the middleware sends them to /app). */
export default async function Welcome() {
  const lang = await getLang();
  const T = (ar: string, en: string) => tr(lang, ar, en);
  const points = [
    T("تصاميم وفيديوهات جاهزة بدقائق", "Designs and videos ready in minutes"),
    T("بلهجتك وهويتك التجارية", "In your dialect, with your brand identity"),
    T("خطة منشوراتك الشهرية", "Your monthly posting plan"),
  ];
  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-between overflow-hidden bg-navy-800 px-6 pb-10 pt-16 text-center">
      <Circuit className="absolute inset-0 h-full w-full opacity-20" />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-5">
        <Image src="/brand/eagle.png" alt="" width={150} height={150} priority />
        <h1 className="text-[40px] font-bold leading-none text-gold-500">{T("شاهين", "Shaheen")}</h1>
        <p className="max-w-[300px] text-[18px] leading-8 text-white/85">{T("منصتك لصناعة المحتوى بالذكاء الاصطناعي", "Your AI content-making platform")}</p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {points.map((t) => (
            <li key={t} className="rounded-full border border-gold-500/45 px-4 py-2 text-[14px] text-gold-500">{t}</li>
          ))}
        </ul>
      </div>
      <div className="relative flex w-full max-w-[360px] flex-col gap-3">
        <Link href="/login" className="btn btn-gold w-full py-3.5 text-[17px] font-bold">{T("دخول", "Sign in")}</Link>
        <Link href="/signup" className="w-full rounded-full border border-white/30 py-3.5 text-[17px] font-bold text-white transition hover:bg-white/10">{T("إنشاء حساب", "Create account")}</Link>
      </div>
    </main>
  );
}
