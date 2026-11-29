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
  tools: S(<>
    <rect x="5" y="5" width="16" height="16" rx="4" fill="#60A5FA" />
    <rect x="27" y="5" width="16" height="16" rx="4" fill="#F472B6" />
    <rect x="5" y="27" width="16" height="16" rx="4" fill="#34D399" />
    <rect x="27" y="27" width="16" height="16" rx="4" fill="#FBBF24" />
  </>),
  plan: S(<>
    <rect x="5" y="9" width="38" height="33" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.500" />
    <path d="M5 15a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v5H5z" fill="#F87171" />
    <rect x="13" y="4" width="4" height="10" rx="2" fill="#475569" /><rect x="31" y="4" width="4" height="10" rx="2" fill="#475569" />
    <circle cx="14" cy="28" r="2.600" fill="#60A5FA" /><circle cx="24" cy="28" r="2.600" fill="#34D399" /><circle cx="34" cy="28" r="2.600" fill="#FBBF24" /><circle cx="14" cy="36" r="2.600" fill="#C084FC" /><circle cx="24" cy="36" r="2.600" fill="#F87171" />
  </>),
  brain: S(<>
    <path fillRule="evenodd" fill="#F472B6" d="M22.9 33.7 L22.9 33.9 L24.6 35.5 L26.2 37.6 L27.2 39.3 L28.5 42.6 L29.0 43.0 L29.4 43.1 L30.1 43.1 L30.9 42.8 L31.2 42.1 L31.3 41.4 L31.5 40.9 L31.7 37.9 L31.6 37.5 L29.6 36.8 L27.8 35.8 L26.7 34.9 L25.0 33.2 L24.2 33.6Z M41.8 30.4 L39.8 30.4 L38.2 29.9 L37.1 29.3 L36.8 29.2 L35.3 30.6 L34.4 31.2 L33.3 31.5 L32.2 31.6 L30.2 31.5 L29.0 31.2 L27.8 30.5 L27.0 31.7 L26.2 32.5 L26.2 32.8 L26.9 33.6 L28.1 34.6 L29.5 35.5 L30.6 36.0 L32.2 36.4 L33.7 36.7 L35.5 36.7 L37.6 36.2 L38.4 35.8 L39.3 35.2 L40.2 34.3 L40.9 33.3 L41.6 31.4Z M2.0 18.4 L2.4 20.9 L4.8 22.9 L5.1 26.0 L6.8 27.2 L8.9 27.5 L10.0 27.1 L10.3 25.8 L8.2 23.5 L7.9 20.9 L9.7 18.3 L9.6 15.4 L11.2 13.6 L13.7 13.2 L15.0 11.4 L16.7 10.7 L19.9 11.7 L19.5 12.4 L16.3 12.0 L14.3 14.5 L12.1 14.5 L10.9 15.4 L10.5 16.8 L11.2 18.6 L9.0 21.1 L9.3 23.0 L10.7 24.6 L12.9 23.1 L13.1 19.7 L15.3 17.4 L16.9 16.8 L20.0 17.3 L21.2 15.4 L24.0 14.1 L26.3 14.1 L28.7 15.1 L29.9 16.5 L29.5 17.2 L27.0 15.5 L24.8 15.2 L22.0 16.1 L20.7 18.8 L18.1 17.9 L15.7 18.4 L14.1 20.3 L14.1 23.7 L11.4 25.9 L11.4 28.7 L12.9 30.6 L15.0 31.4 L18.3 30.8 L19.4 31.9 L21.7 32.6 L24.9 32.1 L27.6 28.9 L30.3 30.4 L34.4 29.9 L35.9 28.4 L36.8 25.4 L34.6 25.1 L34.2 24.4 L38.7 23.8 L39.6 22.8 L40.4 20.3 L41.2 20.8 L41.1 22.4 L39.6 24.5 L38.1 25.2 L37.4 28.1 L40.0 29.2 L43.2 28.7 L44.5 27.1 L44.4 24.5 L46.0 21.2 L45.7 18.7 L43.6 16.7 L43.1 14.3 L41.8 12.5 L39.6 11.3 L37.2 11.1 L36.2 9.0 L34.4 7.6 L30.5 6.9 L28.4 7.7 L26.5 5.7 L23.9 4.9 L21.1 5.2 L18.7 7.1 L15.6 6.5 L13.0 6.9 L11.4 7.8 L9.8 9.8 L7.1 10.4 L4.6 12.5 L4.6 15.7 L2.7 17.0Z M36.6 13.5 L37.2 15.0 L37.2 16.8 L36.9 17.9 L35.5 19.5 L34.5 20.0 L33.7 20.1 L32.8 21.8 L31.5 22.9 L30.1 23.4 L28.8 23.5 L26.3 22.6 L25.8 23.8 L24.7 25.1 L23.6 25.7 L22.3 26.0 L21.0 26.0 L19.7 25.6 L18.0 24.4 L18.0 23.8 L18.6 23.5 L19.6 24.3 L20.8 24.8 L22.1 24.9 L23.5 24.5 L24.6 23.5 L25.5 21.3 L26.0 21.0 L28.1 22.2 L29.9 22.2 L31.1 21.9 L32.1 20.9 L32.4 19.6 L32.9 19.0 L34.0 19.0 L34.8 18.6 L35.8 17.5 L36.1 16.4 L36.0 14.9 L35.5 13.9 L34.6 13.0 L32.8 12.5 L31.7 11.1 L29.6 10.5 L27.6 10.6 L26.4 11.2 L25.6 12.0 L25.1 11.9 L24.8 11.5 L24.9 11.1 L26.1 10.0 L27.2 9.5 L28.5 9.3 L30.9 9.5 L32.4 10.2 L33.6 11.4 L34.6 11.7 L35.4 12.2Z" />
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
    ["tools", "/app/tools", T("الأدوات", "Tools"), T("كل أدوات الإنشاء", "All the creation tools")],
    ["plan", "/app/brand/plan", T("خطة المحتوى", "Content plan"), T("منشوراتك الشهرية", "Your monthly posts")],
    ["brand", "/app/brand", T("هويتي", "Brand kit"), T("شعارك وألوانك", "Your logo and colors")],
    ["brain", "/app/brand/mine", T("تعليماتي", "My instructions"), T("تفضيلاتك بلهجتك", "Your preferences")],
    ["showcase", "/app/showcase", T("أعمال صُنعت بشاهين", "Made with Shaheen"), T("نماذج من المنصة", "Samples from the platform")],
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
      {items.map(([icon, href, label, desc]) => (
        <li key={href} className="flex max-lg:last:col-span-2">
          <Link href={href} className="card flex lg:transition lg:hover:-translate-y-0.5 lg:hover:border-gold-500 min-h-[clamp(156px,calc((100dvh_-_350px)_/_2),240px)] lg:min-h-[190px] w-full flex-col items-center justify-center gap-3 rounded-2xl p-3 text-center active:scale-[0.99]">
            <span className="block h-[18px] w-[18px] shrink-0 lg:h-9 lg:w-9">{ICONS[icon]}</span>
            <span className="min-w-0"><b className="block text-[16px] leading-snug text-navy-900 lg:text-[18px]">{label}</b><span className="mt-0.5 block text-[12px] leading-snug text-subtle lg:text-[13.5px]">{desc}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
