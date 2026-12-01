import "@/lib/fontsCss"; // the tools' font library (not loaded on the public pages)
import { mainTools } from "@/lib/toolPairs";
import { after } from "next/server";
import { sheetsTick } from "@/lib/server/sheetsSync";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { SideNav } from "@/components/app/SideNav";
import { MobileNav } from "@/components/app/MobileNav";
import { BackBar } from "@/components/app/BackBar";
import { HideOnPhoneHome } from "@/components/app/HideOnPhoneHome";
import { HomeGreeting } from "@/components/app/HomeGreeting";
import { ShaheenChat } from "@/components/ShaheenChat";
import { getContent, getSessionProfile, getTools, templatesHidden } from "@/lib/data";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { stopImpersonating } from "@/app/admin/customers/actions";
import { latestAccess } from "@/lib/server/supportAccess";
import { NotificationBell, type Note } from "@/components/app/NotificationBell";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { SessionKeeper } from "@/components/app/SessionKeeper";
import { AppDownloads } from "@/components/app/AppDownloads";
import { AppLock } from "@/components/app/AppLock";
import { GuestShell } from "./GuestShell";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CompleteProfile } from "@/components/app/CompleteProfile";
import { normalizePhone } from "@/lib/phone";
import { getChosenLang, getLang } from "@/lib/server/lang";
import { localize } from "@/lib/server/translate";
import { tr } from "@/lib/i18n";
import { LangToggle } from "@/components/LangToggle";
import { CountrySync } from "@/components/CountrySync";
import { DialectSync } from "@/components/DialectSync";
import { DEVICE_COOKIE, endExpiredTrials, trialStatus } from "@/lib/server/trial";
import { TrialBanner } from "./trial/TrialBanner";
import { WelcomeGate } from "./trial/WelcomeGate";
import { trialSettings } from "@/lib/server/trial";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  after(() => sheetsTick().catch(() => null)); // Google Sheets: catch up in the background, the visitor never waits
  const [profile, lang, chosen] = await Promise.all([getSessionProfile(), getLang(), getChosenLang()]);
  const T = (ar: string, en: string) => tr(lang, ar, en);
  const impRaw = (await cookies()).get("shaheen_imp")?.value;
  const imp = impRaw ? decodeURIComponent(impRaw) : null;
  if (!profile) {
    // a visitor with no account may look at the home page, the tools and the showcase; the middleware sends him to sign in for anything else
    const at = ((await headers()).get("x-path") ?? "").replace(/\/$/, "");
    if (["/app", "/app/tools", "/app/showcase"].includes(at)) return <GuestShell>{children}</GuestShell>;
    redirect("/login");
  }
  // Speed: every independent read starts now and runs side by side (instead of one after another), so the page waits for the slowest one, not their sum.
  const isUser = profile.role === "user" && !imp;
  // an account the admin put on «coming soon»: no tools, just this screen (the admin still sees everything when he enters as the customer)
  if (profile.role === "user" && !imp && profile.soon_lock) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-navy-800 px-6 text-center text-white">
        <Logo href="/" size={56} />
        <h1 className="text-[34px] font-black text-[#E5C787]">{T("قريباً", "Coming soon")}</h1>
        <p className="max-w-md text-[16px] leading-8 text-white/80">{T("نجهّز لك تجربة جديدة بشاهين، وبنخبرك أول ما تكون جاهزة.", "We are preparing a new Shaheen experience for you and will let you know as soon as it is ready.")}</p>
      </main>
    );
  }
  const deviceId = (await cookies()).get(DEVICE_COOKIE)?.value ?? "";
  const autoWeeklyP = Promise.resolve(createAdminClient().from("brand_kits").select("auto_weekly").eq("user_id", profile.id).maybeSingle()).then((r) => !!r.data?.auto_weekly, () => false);
  const accessP = imp ? Promise.resolve(null) : latestAccess(profile.id);
  const trialP = (async () => {
    if (isUser) await endExpiredTrials(profile.id).catch(() => null);
    return isUser && !profile.is_suspended ? await trialStatus(profile.id, [deviceId]).catch(() => ({ state: "none" as const })) : { state: "none" as const };
  })();
  const dialectP = Promise.resolve(createAdminClient().from("brand_kits").select("plan_prefs").eq("user_id", profile.id).maybeSingle()).then((r) => String((r.data?.plan_prefs as { dialect?: string } | null)?.dialect ?? ""), () => "");
  const notesP = Promise.resolve(createAdminClient().from("notifications").select("id,kind,title,body,link,read_at,created_at").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(20));
  const contentP = Promise.all([getContent(), getTools()]);
  const tplHiddenP = templatesHidden();
  // WhatsApp number: copy it from sign-up, or ask once.
  let needContact = false;
  // Country (dialect, contact): from sign-up, else Kuwait — set once.
  if (profile.role === "user" && profile.country === null && !imp) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    const meta = String(user?.user_metadata?.country ?? "");
    profile.country = /^[A-Z]{2}$/.test(meta) ? meta : "KW";
    await createAdminClient().from("profiles").update({ country: profile.country }).eq("id", profile.id).then(() => null, () => null);
  }
  if (!profile.phone && !imp) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    const fromSignup = normalizePhone(String(user?.user_metadata?.phone ?? ""), String(user?.user_metadata?.country ?? "") || null);
    if (fromSignup) await createAdminClient().from("profiles").update({ phone: fromSignup }).eq("id", profile.id);
    else needContact = true;
  }
  // «التجربة المجانية»: end it if its time is up, then offer it / show the countdown at the very top (above the menu on phones)
  const dialectPref = await dialectP;
  const [autoWeekly, access, trial, notesRes, [content, tools0], tplHidden] = await Promise.all([autoWeeklyP, accessP, trialP, notesP, contentP, tplHiddenP]);
  // the welcome screen: a customer with no plan (and no running trial), except on the pages where he pays
  const here = (await headers()).get("x-path") ?? "";
  const payPage = /^\/app\/(pay|subscribe|account)/.test(here);
  const gate = profile.role === "user" && !imp && !profile.is_suspended && !profile.plan_id && trial.state !== "active" && !payPage;
  const ts = gate ? await trialSettings() : null;
  const notes = (notesRes.error ? [] : notesRes.data ?? []) as Note[];
  const tools = mainTools(await localize(tools0, lang));
  const wa = content.footer.whatsapp ? `https://wa.me/${content.footer.whatsapp.replace(/\D/g, "")}` : undefined;
  const sideNav = <Suspense><SideNav libHidden={tplHidden} ready={autoWeekly} isAdmin={profile.role === "admin" || profile.role === "staff"} support={wa} tools={tools.map((t) => ({ id: t.id, name: t.name, icon: t.icon, category: t.category }))} /></Suspense>;

  return (
    <div className="min-h-screen bg-canvas">
      {!imp && <SessionKeeper mode="save" />}
      {!imp && <CountrySync code={profile.country ?? "KW"} />}
      {!imp && <DialectSync id={dialectPref} />}
      {imp && profile.role === "user" && (
        <form action={stopImpersonating} className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-3 bg-red-700 px-4 py-2.5 text-center text-sm font-semibold text-white">
          <span>{T("أنت داخل على حساب العميل ", "You are inside the customer account ")}<span dir="ltr" className="font-latin">{profile.email}</span>{T(` كمدير (${imp}). كل شي تسويه ينحسب عليه.`, ` as an admin (${imp}). Everything you do counts on this account.`)}</span>
          <button className="rounded-full bg-white px-4 py-1 font-bold text-red-800">{T("اطلع من حسابه", "Leave this account")}</button>
        </form>
      )}
      <header className="sticky top-0 z-30 bg-navy-800 shadow-[0_1px_0_rgba(201,164,92,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 px-2.5 py-2.5 max-[339px]:px-2 sm:gap-4 sm:px-6 sm:py-3">
          <Logo href="/app" size={36} />
          {/* editor studios put their close button, name and export here (see EditorFrame) */}
          <div id="studio-slot" className="flex min-w-0 flex-1 items-center gap-2 empty:hidden sm:gap-3" />
          <div className="flex min-w-0 items-center gap-1 max-[339px]:gap-0.5 sm:gap-2">
<HideOnPhoneHome><Link href="/app/account" aria-label={T(`رصيدك ${profile.credits} ريشة`, `Your balance: ${profile.credits} credits`)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-gold-500/45 bg-gold-500/15 px-2.5 py-1.5 max-[379px]:px-2 text-[13px] font-bold text-gold-500 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm">
              <Icon name="feather" size={16} className="max-[399px]:hidden" />{profile.credits.toLocaleString("en")}<span className="hidden sm:inline">{T("ريشة", "credits")}</span>
            </Link></HideOnPhoneHome>
            <span className="flex items-center rounded-full bg-white/[0.06] sm:bg-transparent"><LangToggle lang={chosen} /><ThemeSwitch /></span>
            <NotificationBell notes={notes} />
          </div>
        </div>
      </header>

      {access?.status === "pending" && (
        <p className="bg-gold-100 px-6 py-3 text-center text-sm text-navy-900">{T("فريق شاهين يطلب صلاحية الدخول على حسابك لحل مشكلة. ", "The Shaheen team is requesting access to your account to fix an issue. ")}<Link href="/app/account?tab=access" className="font-bold underline">{T("راجع الطلب", "Review request")}</Link></p>
      )}
      {access?.status === "approved" && (
        <p className="bg-emerald-50 px-6 py-3 text-center text-sm text-emerald-900">{T("صلاحية دخول فريق شاهين على حسابك فعّالة حالياً. ", "The Shaheen team currently has access to your account. ")}<Link href="/app/account?tab=access" className="font-bold underline">{T("إدارة الصلاحية", "Manage access")}</Link></p>
      )}
      {profile.is_suspended && (
        <p className="bg-red-50 px-6 py-3 text-center text-sm text-red-800">{T("حسابك موقوف مؤقتاً. تواصل مع الدعم.", "Your account is temporarily suspended. Please contact support.")}</p>
      )}
      {trial.state === "none" && !profile.plan_id && !profile.is_suspended && (
        <p className="bg-gold-100 px-6 py-3 text-center text-sm text-navy-900">{T("ما عندك باقة فعّالة. ", "You don't have an active plan. ")}<Link href="/?home=1#pricing" className="font-bold underline">{T("اختر باقتك", "Choose a plan")}</Link>{T(" لتبدأ.", " to get started.")}</p>
      )}

      <HomeGreeting name={profile.full_name?.split(" ")[0]} credits={profile.credits} />
      {trial.state !== "none" && <div className="mx-auto max-w-[1400px] px-4 pt-4 sm:px-6"><TrialBanner state={trial.state} credits={trial.credits ?? 0} hours={trial.hours} expiresAt={trial.expiresAt} /></div>}
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 p-4 max-lg:pb-28 sm:p-6 lg:flex-row">
        {/* computers: the side menu. phones: a bottom bar whose last tab opens the same menu in a sheet */}
        <div className="max-lg:hidden lg:w-[250px] lg:shrink-0">{sideNav}</div>
        <main className="min-w-0 flex-1"><BackBar />{children}</main>
      </div>
      <MobileNav isAdmin={profile.role === "admin" || profile.role === "staff"} ready={autoWeekly} libHidden={tplHidden} support={wa} email={content.footer.email || "s7m.team@gmail.com"} />
      {needContact ? <CompleteProfile name={profile.full_name ?? ""} /> : gate && ts && <WelcomeGate offer={trial.state === "offer"} credits={ts.credits} hours={ts.hours} name={profile.full_name?.split(" ")[0]} />}
      <ShaheenChat name={profile.full_name?.split(" ")[0]} voice lang={lang} />
      <AppLock />
      <AppDownloads />
    </div>
  );
}
