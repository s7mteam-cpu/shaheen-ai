"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/components/LangProvider";

// small colourful illustrated icons (flat, drawn for the platform), 48x48
const S = (c: ReactNode) => <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">{c}</svg>;
const ICONS: Record<string, ReactNode> = {
  brand: S(<>
    <path d="M24 5C13 5 5 13.5 5 24c0 10.5 8 19 19 19 3.600 0 4.800-2.400 3.600-4.800-1.200-2.400 0-4.800 3.600-4.800h5.400c4.800 0 8.400-3.600 8.400-8.400C45 12.500 35.500 5 24 5z" fill="#F6C77A" stroke="#D9A441" strokeWidth="1.500" />
    <circle cx="15" cy="21" r="3.800" fill="#EF4444" /><circle cx="24" cy="13.500" r="3.800" fill="#3B82F6" /><circle cx="34" cy="18" r="3.800" fill="#22C55E" /><circle cx="13.500" cy="31" r="3.800" fill="#FFFFFF" /><circle cx="33" cy="33.500" r="3" fill="#FFFFFF" opacity=".9" />
  </>),
  plan: S(<>
    <rect x="5" y="9" width="38" height="33" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.500" />
    <path d="M5 15a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v5H5z" fill="#F87171" />
    <rect x="13" y="4" width="4" height="10" rx="2" fill="#475569" /><rect x="31" y="4" width="4" height="10" rx="2" fill="#475569" />
    <circle cx="14" cy="28" r="2.600" fill="#60A5FA" /><circle cx="24" cy="28" r="2.600" fill="#34D399" /><circle cx="34" cy="28" r="2.600" fill="#FBBF24" /><circle cx="14" cy="36" r="2.600" fill="#C084FC" /><circle cx="24" cy="36" r="2.600" fill="#F87171" />
  </>),
  notes: S(<>
    <rect x="6" y="5" width="28" height="37" rx="5" fill="#EAF4FF" stroke="#8CC4FF" strokeWidth="1.500" />
    <rect x="11" y="13" width="18" height="3" rx="1.500" fill="#8CC4FF" /><rect x="11" y="20" width="18" height="3" rx="1.500" fill="#B7DAFF" /><rect x="11" y="27" width="11" height="3" rx="1.500" fill="#B7DAFF" />
    <g transform="rotate(38 35 28)"><rect x="31.500" y="11" width="7" height="6" rx="1.800" fill="#F87171" /><rect x="31.500" y="17" width="7" height="19" fill="#F59E0B" /><polygon points="31.500,36 38.500,36 35,43" fill="#FDE3B0" /><polygon points="33.800,41 36.200,41 35,43" fill="#374151" /></g>
  </>),
  showcase: S(<>
    <rect x="4" y="9" width="35" height="30" rx="5" fill="#F3E8FF" stroke="#C79BFF" strokeWidth="1.500" />
    <circle cx="14.500" cy="19" r="3.600" fill="#FBBF24" />
    <path d="M5.500 34l12-12 9 10 6-6 5.500 5.500V35a3.500 3.500 0 0 1-3.500 3.500H9A3.500 3.500 0 0 1 5.500 35z" fill="#34D399" />
    <path d="M38 3l2.300 5.300L45.600 10.600 40.300 12.900 38 18.200 35.700 12.900 30.400 10.600 35.700 8.300z" fill="#FBBF24" />
  </>),
  account: S(<>
    <defs><linearGradient id="hs5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1E3A8A" /><stop offset="1" stopColor="#3B82F6" /></linearGradient></defs>
    <rect x="3" y="9" width="42" height="30" rx="6" fill="url(#hs5)" />
    <rect x="3" y="16" width="42" height="6" fill="#0A1E36" opacity=".55" />
    <rect x="9" y="28" width="10" height="7.500" rx="2" fill="#FBBF24" />
    <circle cx="35" cy="31.500" r="4" fill="#F87171" /><circle cx="40" cy="31.500" r="4" fill="#FBBF24" opacity=".9" />
  </>),
};

// phones only: four quick cards under the balance card (the tools and works have their own tabs)
export function HomeShortcuts() {
  const T = useT();
  const items: [string, string, string, string][] = [
    ["brand", "/app/brand", T("هويتي", "Brand kit"), T("شعارك وألوانك", "Your logo and colors")],
    ["plan", "/app/brand/plan", T("خطة المحتوى", "Content plan"), T("منشورات أسبوعك", "Your weekly posts")],
    ["showcase", "/app/showcase", T("أعمال صُنعت بشاهين", "Made with Shaheen"), T("نماذج من المنصة", "Samples from the platform")],
    ["account", "/app/account", T("الحساب والاشتراك", "Account & plan"), T("باقتك وفواتيرك", "Your plan and invoices")],
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 lg:hidden">
      {items.map(([icon, href, label, desc]) => (
        <li key={href} className="flex">
          <Link href={href} className="card flex min-h-[156px] w-full flex-col items-center justify-center gap-3 rounded-2xl p-3 text-center active:scale-[0.99]">
            <span className="block h-[18px] w-[18px] shrink-0">{ICONS[icon]}</span>
            <span className="min-w-0"><b className="block text-[16px] leading-snug text-navy-900">{label}</b><span className="mt-0.5 block text-[12px] leading-snug text-subtle">{desc}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
