"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useT } from "@/components/LangProvider";

const SKIP = "sh_guest_gate_skip";

/** The first screen for a visitor with no account: he can close it and look around; «اشترك» and «تسجيل الدخول» take him to the pages that need an account. Once per visit. */
export function GuestGate() {
  const T = useT();
  const [open, setOpen] = useState(false);
  useEffect(() => { try { setOpen(sessionStorage.getItem(SKIP) !== "1"); } catch { setOpen(true); } }, []);
  useEffect(() => { if (!open) return; const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, [open]);
  const skip = () => { try { sessionStorage.setItem(SKIP, "1"); } catch { /* storage blocked */ } setOpen(false); };
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="guest-title" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm sm:p-6">
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl bg-white px-6 pb-7 pt-7 text-center shadow-2xl">
        <Image src="/brand/eagle.png" alt="" width={64} height={64} className="h-16 w-16" />
        <h2 id="guest-title" className="text-[22px] font-bold leading-9 text-navy-900">{T("حياكم الله في شاهين 👋", "Welcome to Shaheen 👋")}</h2>
        <p className="leading-8 text-muted">{T("اختر باقتك وابدأ صمّم وسوّي فيديوهاتك ومحتواك من الحين.", "Choose a plan and start designing and making your videos and content right now.")}</p>
        <Link href="/?home=1#pricing" className="btn btn-primary w-full py-3.5 text-base font-bold">{T("اشترك وكمّل بلا حدود", "Subscribe and keep going")}</Link>
        <Link href="/login" className="btn btn-outline w-full py-3.5 text-base font-bold">{T("عندي حساب، تسجيل الدخول", "I have an account, sign in")}</Link>
        <button type="button" onClick={skip} className="mt-1 text-sm text-subtle underline-offset-4 hover:underline">{T("تخطّى واستكشف الأدوات بدون اشتراك", "Skip and explore the tools without a plan")}</button>
      </div>
    </div>
  );
}
