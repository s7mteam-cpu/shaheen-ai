import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SideNav } from "@/components/app/SideNav";
import { MobileNav } from "@/components/app/MobileNav";
import { BackBar } from "@/components/app/BackBar";
import { HomeGreeting } from "@/components/app/HomeGreeting";
import { LangToggle } from "@/components/LangToggle";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { WelcomeGate } from "./trial/WelcomeGate";
import { ShaheenChat } from "@/components/ShaheenChat";
import { getContent, templatesHidden } from "@/lib/data";
import { getChosenLang, getLang } from "@/lib/server/lang";
import { tr } from "@/lib/i18n";
import { Suspense } from "react";

/** The app for a visitor with no account: the same frame as a customer's, without the balance, the bell, the chat and the account pages.
 *  He can look at the home page, the tools and the showcase; anything else sends him to sign in (the middleware does that). */
export async function GuestShell({ children }: { children: React.ReactNode }) {
  const [lang, chosen, content, tplHidden] = await Promise.all([getLang(), getChosenLang(), getContent(), templatesHidden()]);
  const T = (ar: string, en: string) => tr(lang, ar, en);
  const wa = content.footer.whatsapp ? `https://wa.me/${content.footer.whatsapp.replace(/\D/g, "")}` : undefined;
  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 bg-navy-800 shadow-[0_1px_0_rgba(201,164,92,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 px-2.5 py-2.5 max-[339px]:px-2 sm:gap-4 sm:px-6 sm:py-3">
          <Logo href="/app" size={36} />
          <div className="flex min-w-0 items-center gap-1 max-[339px]:gap-0.5 sm:gap-2">
            <span className="flex items-center rounded-full bg-white/[0.06] sm:bg-transparent"><LangToggle lang={chosen} /><ThemeSwitch /></span>
            <Link href="/login" className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-gold-500/45 bg-gold-500/15 px-3.5 py-1.5 text-[13px] font-bold text-gold-500 sm:py-2">{T("تسجيل الدخول", "Sign in")}</Link>
          </div>
        </div>
      </header>
      <p className="bg-gold-100 px-6 py-3 text-center text-sm text-navy-900">{T("ما عندك باقة فعّالة. ", "You don't have an active plan. ")}<Link href="/?home=1#pricing" className="font-bold underline">{T("اختر باقتك", "Choose a plan")}</Link>{T(" لتبدأ.", " to get started.")}</p>
      <HomeGreeting />
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 p-4 max-lg:pb-28 sm:p-6 lg:flex-row">
        <div className="max-lg:hidden lg:w-[250px] lg:shrink-0"><Suspense><SideNav guest libHidden={tplHidden} isAdmin={false} support={wa} tools={[]} /></Suspense></div>
        <main className="min-w-0 flex-1"><BackBar />{children}</main>
      </div>
      <MobileNav guest isAdmin={false} libHidden={tplHidden} support={wa} email={content.footer.email || "s7m.team@gmail.com"} />
      <ShaheenChat voice lang={lang} />
      <WelcomeGate offer={false} credits={0} hours={0} />
    </div>
  );
}
