"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/components/LangProvider";

// small colourful illustrated icons (flat, drawn for the platform), 48x48
const S = (c: ReactNode) => <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">{c}</svg>;
const ICONS: Record<string, ReactNode> = {
  brand: S(<>
    <defs><linearGradient id="hs1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE9BF" /><stop offset="1" stopColor="#FFC873" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#hs1)" />
    <path d="M24 8C14 8 7 15 7 24c0 9 7 16 17 16 3 0 4-2 3-4-1-2 0-4 3-4h5c4 0 7-3 7-7C42 14 34 8 24 8z" fill="#fff" stroke="#E5B25D" strokeWidth="1.2" />
    <circle cx="16" cy="21" r="3.2" fill="#EF4444" /><circle cx="24" cy="14.5" r="3.2" fill="#3B82F6" /><circle cx="32.5" cy="18" r="3.2" fill="#22C55E" /><circle cx="14.5" cy="30" r="3.2" fill="#F59E0B" />
  </>),
  notes: S(<>
    <defs><linearGradient id="hs2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D6ECFF" /><stop offset="1" stopColor="#8CC4FF" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#hs2)" />
    <rect x="10" y="9" width="23" height="30" rx="4" fill="#fff" />
    <rect x="14" y="16" width="14" height="2.6" rx="1.3" fill="#8CC4FF" /><rect x="14" y="22" width="14" height="2.6" rx="1.3" fill="#B7DAFF" /><rect x="14" y="28" width="9" height="2.6" rx="1.3" fill="#B7DAFF" />
    <g transform="rotate(38 34 28)"><rect x="31" y="14" width="6" height="5" rx="1.5" fill="#F87171" /><rect x="31" y="19" width="6" height="16" fill="#F59E0B" /><polygon points="31,35 37,35 34,41" fill="#FDE3B0" /><polygon points="33,39 35,39 34,41" fill="#374151" /></g>
  </>),
  showcase: S(<>
    <defs><linearGradient id="hs3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#EEDDFF" /><stop offset="1" stopColor="#C79BFF" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#hs3)" />
    <rect x="8" y="12" width="30" height="25" rx="4" fill="#fff" />
    <circle cx="17" cy="20" r="3" fill="#FBBF24" />
    <path d="M8 33l11-11 8 9 5-5 6 6v1a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="#34D399" />
    <path d="M38 5l1.9 4.5L44.5 11l-4.6 1.9L38 17.5l-1.9-4.6L31.5 11l4.6-1.5z" fill="#FBBF24" />
  </>),
  account: S(<>
    <defs><linearGradient id="hs4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D7F7E1" /><stop offset="1" stopColor="#7BE0A0" /></linearGradient><linearGradient id="hs5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1E3A8A" /><stop offset="1" stopColor="#3B82F6" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#hs4)" />
    <rect x="7" y="12" width="34" height="24" rx="4.5" fill="url(#hs5)" />
    <rect x="7" y="17.5" width="34" height="5" fill="#0A1E36" opacity=".55" />
    <rect x="12" y="27" width="8" height="6" rx="1.6" fill="#FBBF24" />
    <circle cx="32" cy="30" r="3.2" fill="#F87171" /><circle cx="36" cy="30" r="3.2" fill="#FBBF24" opacity=".9" />
  </>),
};

// phones only: four quick cards under the balance card (the tools and works have their own tabs)
export function HomeShortcuts() {
  const T = useT();
  const items: [string, string, string, string][] = [
    ["brand", "/app/brand", T("هويتي التجارية", "Brand kit"), T("شعارك وألوانك", "Your logo and colors")],
    ["notes", "/app/brand/mine", T("تعليماتي", "My instructions"), T("تفضيلاتك بلهجتك", "Your preferences")],
    ["showcase", "/app/showcase", T("أعمال صُنعت بشاهين", "Made with Shaheen"), T("نماذج من المنصة", "Samples from the platform")],
    ["account", "/app/account", T("الحساب والاشتراك", "Account & plan"), T("باقتك وفواتيرك", "Your plan and invoices")],
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 lg:hidden">
      {items.map(([icon, href, label, desc]) => (
        <li key={href} className="flex">
          <Link href={href} className="card flex w-full flex-col gap-3 rounded-2xl p-4 active:scale-[0.99]">
            <span className="block h-12 w-12 shrink-0 overflow-hidden rounded-[13px] shadow-sm">{ICONS[icon]}</span>
            <span className="min-w-0"><b className="block text-[15px] leading-snug text-navy-900">{label}</b><span className="mt-0.5 block text-[12px] leading-snug text-subtle">{desc}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
