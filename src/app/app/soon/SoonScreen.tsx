"use client";
import Image from "next/image";
import { useActionState } from "react";
import { notifyWhenReady } from "./actions";

/** «Coming soon» for one account the admin switched off: same look as the site-wide maintenance screen, plus «tell me when it is ready». */
export function SoonScreen({ lang = "ar" }: { phone?: string; lang?: string }) {
  const en = lang === "en";
  const [st, act, pending] = useActionState(notifyWhenReady, {});
  return (
    <main dir={en ? "ltr" : "rtl"} className="flex min-h-screen flex-col items-center justify-center gap-5 bg-navy-900 px-6 text-center">
      <Image src="/brand/eagle.png" alt="" width={120} height={120} priority />
      <h1 className="text-[40px] font-bold text-gold-500 sm:text-[52px]">{en ? "Shaheen" : "شاهين"}</h1>
      <p className="mt-1 rounded-full border border-gold-500/60 px-6 py-2 text-[18px] font-bold text-gold-500 sm:text-[20px]">{en ? "Coming soon" : "قريباً"}</p>
      <p className="max-w-md text-[15px] leading-7 text-white/70">{en ? "We are preparing a new and unique experience for you. Welcome!" : "قاعدين نجهز لك تجربة جديدة وفريدة، حياك الله"}</p>
      {st.ok ? (
        <p role="status" className="rounded-2xl border border-gold-500/40 bg-gold-500/10 px-6 py-3 text-[15px] font-semibold text-gold-500">{en ? "Done. We will message you the moment it is ready." : "تمام ✓ بنرسل لك رسالة أول ما يجهز."}</p>
      ) : (
        <form action={act} className="flex w-full max-w-sm flex-col gap-3">
          <input id="soon-phone" aria-label={en ? "Your phone number" : "رقم جوالك"} name="phone" type="tel" inputMode="tel" dir="ltr" placeholder="+965 5xxxxxxx" className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center text-[16px] text-white placeholder:text-white/30 focus:border-gold-500 focus:outline-none" />
          <button disabled={pending} className="rounded-xl bg-gold-500 px-5 py-3 text-[15px] font-bold text-navy-900 disabled:opacity-60">{pending ? (en ? "Saving…" : "جاري الحفظ…") : en ? "🔔 Notify me" : "🔔 بلغوني أول ما يشتغل"}</button>
          {st.error && <p role="alert" className="text-[13px] text-red-300">{st.error}</p>}
        </form>
      )}
      {/* (349) the legal pages stay reachable while «قريباً» is shown (TikTok and Meta reviewers check them from the home page) */}
      <nav className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-white/60">
        <a href="/terms" className="underline hover:text-gold-500">{en ? "Terms of Service" : "شروط الاستخدام"}</a>
        <a href="/privacy" className="underline hover:text-gold-500">{en ? "Privacy Policy" : "سياسة الخصوصية"}</a>
        <a href="/data-deletion" className="underline hover:text-gold-500">{en ? "Data deletion" : "حذف البيانات"}</a>
      </nav>
    </main>
  );
}
