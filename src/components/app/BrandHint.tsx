"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/LangProvider";

/** One slim card on the home page for a signed-in customer who has not set up his brand: «ابدأ» opens the brand page, «تجاهل» hides it for good on this device (the brand page stays in «المزيد»). */
export function BrandHint() {
  const T = useT();
  const router = useRouter();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  function dismiss() {
    try { document.cookie = "sh_brand_hint=0; path=/; max-age=31536000; samesite=lax"; } catch { /* cookies blocked */ }
    setGone(true); router.refresh();
  }
  return (
    <div className="card flex items-center justify-between gap-3 rounded-2xl border-gold-500/50 bg-gold-100 px-4 py-2.5">
      <span className="min-w-0"><b className="block text-[16px] text-navy-900">{T("ابدأ بهويتك", "Start with your brand")}</b><span className="block text-[13px] leading-6 text-muted">{T("أضف شعارك وألوانك وخلّي تصاميمك بهويتك.", "Add your logo and colors, and make your designs yours.")}</span></span>
      <span className="flex shrink-0 flex-col items-stretch gap-1 text-center">
        <Link href="/app/brand" className="rounded-full bg-navy-800 px-4 py-1.5 text-[13px] font-bold text-white">{T("ابدأ", "Start")}</Link>
        <button type="button" onClick={dismiss} className="text-[12px] font-semibold text-subtle hover:underline">{T("تجاهل", "Dismiss")}</button>
      </span>
    </div>
  );
}
