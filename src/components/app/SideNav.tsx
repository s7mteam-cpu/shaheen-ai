"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { NavTool } from "./ToolsSheet";
import { Icon } from "@/components/Icon";
import { useT } from "@/components/LangProvider";


/** Simple, fixed menu so customers never feel lost: the page on the side changes, this menu stays.
 *  Brand kit / content plan / instructions / showcase are the four cards on the home page. */
export function SideNav({ isAdmin, support, ready, libHidden, guest }: { isAdmin: boolean; ready?: boolean; libHidden?: boolean; support?: string; guest?: boolean; tools: NavTool[] }) {
  const path = usePathname();
  const router = useRouter();
  const T = useT();
  const tab = useSearchParams().get("tab");
  const onTools = path.startsWith("/app/tools");

  const item = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] ${active ? "bg-navy-800 font-semibold text-white" : "text-ink hover:bg-tint"}`;
  const ic = (active: boolean) => (active ? "text-gold-500" : "text-navy-700");

  const home = path === "/app";
  const works = path.startsWith("/app/showcase");
  const tpl = path.startsWith("/app/templates");
  const rdy = path.startsWith("/app/ready");
  const account = path.startsWith("/app/account") && tab !== "me";
  const settings = path.startsWith("/app/account") && tab === "me";
  async function logout() {
    try { localStorage.removeItem("shaheen_session_backup"); } catch { /* storage blocked */ }
    await createClient().auth.signOut();
    router.replace("/"); router.refresh();
  }

  return (
    <nav aria-label={T("قائمة المنصة", "App menu")} className="card flex flex-col gap-1 self-start p-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:overscroll-contain [scrollbar-width:thin]">
      <Link href="/app" aria-current={home ? "page" : undefined} className={item(home)}><Icon name="home" size={18} className={ic(home)} />{T("الرئيسية", "Home")}</Link>

      <Link href="/app/tools#tools-top" aria-current={onTools ? "page" : undefined} className={item(onTools)}><Icon name="grid" size={18} className={ic(onTools)} />{T("الأدوات", "Tools")}</Link>

      <Link href="/app/showcase" aria-current={works ? "page" : undefined} className={item(works)}><Icon name="sparkles" size={18} className={ic(works)} />{T("صُنعت بشاهين", "Made with Shaheen")}</Link>
      {!guest && ready && <Link href="/app/ready" aria-current={rdy ? "page" : undefined} className={item(rdy)}><Icon name="check" size={18} className={ic(rdy)} />{T("منشوراتك جاهزة للنشر", "Ready to post")}</Link>}
      {!guest && !libHidden && <Link href="/app/templates" aria-current={tpl ? "page" : undefined} className={item(tpl)}><Icon name="film" size={18} className={ic(tpl)} />{T("مكتبة القوالب", "Template library")}</Link>}
      {!guest && <>
      <Link href="/app/brand/plan" aria-current={path.startsWith("/app/brand/plan") ? "page" : undefined} className={item(path.startsWith("/app/brand/plan"))}><Icon name="calendar" size={18} className={ic(path.startsWith("/app/brand/plan"))} />{T("خطة المحتوى", "Content plan")}</Link>
      <Link href="/app/brand" aria-current={path === "/app/brand" ? "page" : undefined} className={item(path === "/app/brand")}><Icon name="palette" size={18} className={ic(path === "/app/brand")} />{T("هويتي", "Brand kit")}</Link>
      <Link href="/app/brand/mine" aria-current={path.startsWith("/app/brand/mine") ? "page" : undefined} className={item(path.startsWith("/app/brand/mine"))}><Icon name="bulb" size={18} className={ic(path.startsWith("/app/brand/mine"))} />{T("تعليماتي", "My instructions")}</Link>
      <Link href="/app/published" aria-current={path.startsWith("/app/published") ? "page" : undefined} className={item(path.startsWith("/app/published"))}><Icon name="upload" size={18} className={ic(path.startsWith("/app/published"))} />{T("حالة النشر", "Publishing status")}</Link>
      </>}
      <div className="mx-1 my-2 h-px bg-line" />
      {!guest && <>
      <Link href="/app/account" aria-current={account ? "page" : undefined} className={item(account)}><Icon name="card" size={18} className={ic(account)} />{T("الاشتراك", "Plan")}</Link>
      <Link href="/app/account?tab=me" aria-current={settings ? "page" : undefined} className={item(settings)}><Icon name="settings" size={18} className={ic(settings)} />{T("الإعدادات", "Settings")}</Link>
      </>}

      {support && (
        <a href={support} target="_blank" rel="noreferrer" className={item(false)}><Icon name="chat" size={18} className="text-navy-700" />{T("التواصل مع الدعم", "Contact support")}</a>
      )}
      {isAdmin && (
        <>
          <div className="mx-1 my-2 h-px bg-line" />
          <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-semibold text-gold-500 hover:bg-tint"><Icon name="settings" size={18} />{T("لوحة الإدارة", "Admin panel")}</Link>
        </>
      )}
      <div className="mx-1 my-2 h-px bg-line" />
      {guest
        ? <Link href="/login" className="flex items-center gap-3 rounded-xl bg-navy-800 px-3.5 py-3 text-[15px] font-semibold text-white hover:bg-navy-700"><Icon name="arrow" size={18} className="text-gold-500 rtl:rotate-180" />{T("تسجيل الدخول", "Sign in")}</Link>
        : <button type="button" onClick={logout} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-start text-[15px] font-semibold text-red-700 hover:bg-red-50"><Icon name="logout" size={18} />{T("تسجيل الخروج", "Sign out")}</button>}
    </nav>
  );
}
