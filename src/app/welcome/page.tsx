import Link from "next/link";
import { Icon } from "@/components/Icon";
import { SessionKeeper } from "@/components/app/SessionKeeper";
import { getContent } from "@/lib/data";
import { getLang } from "@/lib/server/lang";
import { localize } from "@/lib/server/translate";
import { tr } from "@/lib/i18n";

export const revalidate = 60;

export async function generateMetadata() { return { title: (await getLang()) === "en" ? "Welcome | Shaheen" : "أهلاً بك | شاهين" }; }

/** The app's front door: the website's opening screen (same words, written in the admin panel), fixed on one screen with no scrolling.
 *  Signed-in visitors never see it (the middleware sends them to /app). */
export default async function Welcome() {
  const lang = await getLang();
  const T = (ar: string, en: string) => tr(lang, ar, en);
  const { hero, gallery } = await getContent();
  const [c] = await localize([{ hero, gallery }] as const, lang);
  return (
    <main className="flex h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-center">
      <SessionKeeper mode="restore" />
      <div className="flex w-full max-w-sm flex-col items-center gap-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#D3DDEA] bg-tint px-3.5 py-2 text-[13px] font-semibold text-navy-700">
          <span className="h-2 w-2 rounded-full bg-gold-500" />{c.hero.badge}
        </span>
        <h1 className="relative isolate text-[32px] font-extrabold leading-[1.35] text-navy-900 [text-wrap:balance]">
          {c.hero.title}{" "}
          <span className="relative whitespace-nowrap text-navy-700">
            {c.hero.highlight}
            <span aria-hidden className="absolute inset-x-0 bottom-1 -z-10 h-3 rounded-md bg-gold-500/35" />
          </span>
        </h1>
        <p className="max-w-xl text-[16px] font-medium leading-7 text-ink/80">{c.hero.subtitle}</p>
        <div className="mt-2 flex w-full flex-col gap-3">
          <Link href="/?home=1#pricing" className="btn btn-gold px-7 py-3.5 text-[16px]">{c.hero.cta_primary}<Icon name="arrow" size={18} /></Link>
          <Link href="/login" className="btn btn-primary px-7 py-3.5 text-[16px]">{T("تسجيل الدخول", "Sign in")}</Link>
          <Link href="/?home=1#showcase" className="btn btn-outline w-full justify-center px-6 py-3 text-center text-[15px] font-semibold leading-6">{c.gallery.button || T("أعمال صُنعت بشاهين", "Made with Shaheen")} ✨</Link>
        </div>
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-muted">
          {c.hero.points.map((p) => (
            <li key={p} className="inline-flex items-center gap-1.5"><Icon name="check" size={16} className="text-navy-700" strokeWidth={2.2} />{p}</li>
          ))}
        </ul>
      </div>
    </main>
  );
}
