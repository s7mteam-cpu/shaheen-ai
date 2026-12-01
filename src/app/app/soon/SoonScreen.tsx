"use client";
import Image from "next/image";
import { useActionState } from "react";
import { notifyWhenReady } from "./actions";

/** «Coming soon» for one account the admin switched off: same look as the site-wide maintenance screen, plus «tell me when it is ready». */
export function SoonScreen({ phone = "", lang = "ar" }: { phone?: string; lang?: string }) {
  const en = lang === "en";
  const [st, act, pending] = useActionState(notifyWhenReady, {});
  return (
    <main dir={en ? "ltr" : "rtl"} className="flex min-h-screen flex-col items-center justify-center gap-5 bg-navy-900 px-6 text-center">
      <Image src="/brand/eagle.png" alt="" width={120} height={120} priority />
      <h1 className="text-[40px] font-bold text-gold-500 sm:text-[52px]">{en ? "Shaheen" : "شاهين"}</h1>
      <p className="mt-1 rounded-full border border-gold-500/60 px-6 py-2 text-[18px] font-bold text-gold-500 sm:text-[20px]">{en ? "Coming soon" : "قريباً"}</p>
      <p className="max-w-md text-[15px] leading-7 text-white/70">{en ? "We are preparing a new experience for you." : "نجهّز لك تجربة جديدة، وبنخبرك أول ما تكون جاهزة."}</p>
      {st.ok ? (
        <p role="status" className="rounded-2xl border border-gold-500/40 bg-gold-500/10 px-6 py-3 text-[15px] font-semibold text-gold-500">{en ? "Done. We will message you the moment it is ready." : "تمام ✓ بنرسل لك رسالة أول ما يجهز."}</p>
      ) : (
        <form action={act} className="flex w-full max-w-sm flex-col gap-3">
          <label className="text-[14px] text-white/80" htmlFor="soon-phone">{en ? "Leave your number and we will message you when it is ready" : "اترك رقمك وبنرسل لك أول ما يشتغل"}</label>
          <input id="soon-phone" name="phone" type="tel" inputMode="tel" dir="ltr" defaultValue={phone} placeholder="+965 5xxxxxxx" className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center text-[16px] text-white placeholder:text-white/30 focus:border-gold-500 focus:outline-none" />
          <button disabled={pending} className="rounded-xl bg-gold-500 px-5 py-3 text-[15px] font-bold text-navy-900 disabled:opacity-60">{pending ? (en ? "Saving…" : "جاري الحفظ…") : en ? "🔔 Notify me" : "🔔 أبلغوني أول ما يشتغل"}</button>
          {st.error && <p role="alert" className="text-[13px] text-red-300">{st.error}</p>}
        </form>
      )}
    </main>
  );
}
