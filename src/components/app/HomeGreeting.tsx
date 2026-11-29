"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useT } from "@/components/LangProvider";

/** Greeting shown at the very top of the home page (above the menu on phones).
 *  A navy card with the balance, on phones and on computers (on computers the balance sits at the side). */
export function HomeGreeting({ name, credits }: { name?: string; credits?: number }) {
  const T = useT();
  if (usePathname() !== "/app") return null;
  return (
    <header className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="relative flex flex-col gap-1.5 overflow-hidden rounded-3xl border border-gold-500/40 bg-gradient-to-br from-navy-900 to-navy-700 p-5 shadow-[0_14px_30px_-18px_rgba(10,30,54,0.7)] lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-8 lg:py-6">
        <div className="flex flex-col gap-1.5"><h1 className="text-[22px] font-bold text-white sm:text-[26px]">{name ? T(`هلا ${name} 👋`, `Hi ${name} 👋`) : T("هلا فيك 👋", "Welcome 👋")}</h1>
        <p className="text-[15px] text-white/75 sm:text-[16px]">{T("شنو تبي تسوّي اليوم؟ اختر أداة وابدأ.", "What would you like to create today? Pick a tool to get started.")}</p></div>
        {credits !== undefined && (
          <Link href="/app/account?tab=spend" className="mt-3 flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-4 py-3 transition hover:bg-white/15 lg:mt-0 lg:min-w-[380px] lg:gap-8">
            <span className="flex items-center gap-2.5 text-gold-500"><Icon name="feather" size={22} /><b className="text-[26px] leading-none">{credits.toLocaleString("en")}</b><span className="text-[14px] font-semibold text-white/80">{T("ريشة", "credits")}</span></span>
            <span className="flex items-center gap-1 text-[13px] font-semibold text-gold-500">{T("مصاريف الريش", "Credit usage")}<Icon name="arrow" size={14} className="rtl:rotate-0 ltr:rotate-180" /></span>
          </Link>
        )}
      </div>
    </header>
  );
}
