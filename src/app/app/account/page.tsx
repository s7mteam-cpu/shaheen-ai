import { getMoney } from "@/lib/server/money";
import { CurrencyToggle } from "@/components/CurrencyToggle";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getPlans, getSessionProfile, getContent, getPayGate } from "@/lib/data";
import { PayGateNotice } from "@/components/app/PayGateNotice";
import { PlanFold } from "@/components/app/PlanFold";
import { stripe } from "@/lib/stripe";
import { PasswordForm } from "@/components/app/PasswordForm";
import { DeleteAccount } from "@/components/app/DeleteAccount";
import { CreditHistory } from "@/components/app/CreditHistory";
import { SupportAccess } from "@/components/app/SupportAccess";
import { ACCESS_HOURS, latestAccess } from "@/lib/server/supportAccess";
import { isImpersonating } from "@/lib/server/impersonation";
import { openPortal, saveProfile, setRenewal, startCheckout } from "./actions";
import { CountryOptions } from "@/components/CountryOptions";
import { RenewConsent } from "@/components/app/RenewConsent";
import { getLang } from "@/lib/server/lang";
import { localize } from "@/lib/server/translate";
import { tr } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";
import { methodsFor } from "@/lib/server/transfers";

export async function generateMetadata() { return { title: (await getLang()) === "en" ? "Account & plan" : "الحساب والاشتراك" }; }
const TABS = { ar: [["sub", "الاشتراك"], ["inv", "الفواتير"], ["me", "بياناتي"]], en: [["sub", "Plan"], ["inv", "Invoices"], ["me", "My details"]] } as const;
const STATUS: Record<"ar" | "en", Record<string, string>> = {
  ar: { expired: "منتهي", active: "نشط", trialing: "تجريبي", past_due: "متأخر الدفع", canceled: "ملغي", paused: "موقوف مؤقتاً", unpaid: "غير مدفوع" },
  en: { expired: "Expired", active: "Active", trialing: "Trial", past_due: "Payment due", canceled: "Canceled", paused: "Paused", unpaid: "Unpaid" },
};

export default async function Account({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string; ok?: string; paid?: string }> }) {
  const { tab = "sub", error, ok, paid } = await searchParams;
  const imp = await isImpersonating();
  const [profile, plans0, lang] = await Promise.all([getSessionProfile(), getPlans(), getLang()]);
  const plans = await localize(plans0, lang);
  const T = (ar: string, en: string) => tr(lang, ar, en);
  const { money, cur } = await getMoney();
  const tabs = TABS[lang];
  const statusAr = STATUS[lang];
  const dateFmt = lang === "en" ? "en-GB" : "ar-KW";
  const align = lang === "en" ? "text-left" : "text-right";
  const supabase = await createClient();
  const gate = await getPayGate();
  const waNum = (await getContent()).footer?.whatsapp ?? "";
  const { data: sub } = await supabase.from("subscriptions").select("*").eq("user_id", profile!.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const plan = plans.find((p) => p.id === profile?.plan_id);
  // «الدفع بالتحويل»: a transfer waiting for review, and whether this customer's country has transfer methods
  const admin = createAdminClient();
  const { data: pendingTransfer } = await admin.from("transfers").select("method_name,amount").eq("user_id", profile!.id).eq("status", "pending").maybeSingle();
  const { data: lastRejected } = await admin.from("transfers").select("method_name,reject_reason,reviewed_at").eq("user_id", profile!.id).eq("status", "rejected").order("reviewed_at", { ascending: false }).limit(1).maybeSingle();
  const canTransfer = (await methodsFor(profile?.country)).length > 0;
  const manual = sub?.provider === "manual";

  let invoices: { id: string; date: number; amount: string; status: string; pdf?: string | null }[] = [];
  if (tab === "inv") {
    const { data: tapPaid } = await supabase.from("tap_charges").select("id,amount,currency,created_at,method").eq("user_id", profile!.id).eq("status", "CAPTURED").order("created_at", { ascending: false }).limit(24);
    invoices = (tapPaid ?? []).map((c) => ({ id: c.id, date: new Date(c.created_at).getTime() / 1000, amount: `${Number(c.amount).toFixed(3)} ${c.currency}`, status: "paid" }));
  }
  if (tab === "inv" && profile?.stripe_customer_id && process.env.STRIPE_SECRET_KEY) {
    const list = await stripe().invoices.list({ customer: profile.stripe_customer_id, limit: 24 });
    invoices = [...invoices, ...list.data.map((i) => ({ id: i.id!, date: i.created, amount: `${(i.amount_paid / 1000).toFixed(3)} ${i.currency.toUpperCase()}`, status: i.status ?? "", pdf: i.invoice_pdf }))];
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <h1 className="text-[24px] font-bold text-navy-900 sm:text-[28px]">{tab === "spend" ? T("مصاريف الريش", "Credit usage") : tab === "access" ? T("صلاحية الدعم", "Support access") : tab === "me" ? <><span className="max-lg:hidden">{T("الحساب والاشتراك", "Account & plan")}</span><span className="lg:hidden">{T("الإعدادات", "Settings")}</span></> : T("الحساب والاشتراك", "Account & plan")}</h1>
      {imp && (tab === "sub" || tab === "inv" || tab === "me") && (
        <p className="rounded-xl bg-navy-800 px-4 py-3 text-sm text-white">{T("🔒 أنت داخل كفريق دعم: بيانات الدفع والبطاقات والفواتير وكلمة المرور وحذف الحساب محمية ومخفية عنك.", "🔒 You are in support mode: payment details, cards, invoices, password and account deletion are protected and hidden.")}</p>
      )}
      {error === "support" && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{T("هذا القسم محمي، وما يقدر فريق الدعم يدخل عليه.", "This section is protected and can't be accessed by the support team.")}</p>}
      {error === "payment" && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{T("ما تمّت عملية الدفع، وما انخصم منك شي. جرّب مرة ثانية أو بطريقة دفع ثانية.", "The payment didn't go through and you weren't charged. Please try again or use another payment method.")}</p>}
      {paid === "renew" && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{T("✓ وصلت دفعتك، وتجدد اشتراكك شهر كامل.", "✓ Payment received — your plan has been renewed for a full month.")}</p>}
      {ok === "plan" && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{T("✓ تمام، باقتك الجديدة تبدأ من التجديد الجاي، وما ينخصم منك شي الحين.", "✓ Done — your new plan starts at the next renewal. Nothing is charged now.")}</p>}
      {ok === "renew_off" && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{T("✓ أوقفنا التجديد. اشتراكك يظل شغّال لين نهاية الشهر المدفوع، وما ينخصم منك شي بعدها.", "✓ Renewal stopped. Your plan stays active until the end of the paid month, and you won't be charged again.")}</p>}
      {ok === "renew_on" && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{T("✓ رجّعنا التجديد الشهري.", "✓ Monthly renewal is back on.")}</p>}
      {error === "soon" && <PayGateNotice message={gate.message} whatsapp={waNum} label={T("تواصل معنا على الواتساب", "Chat with us on WhatsApp")} />}
      {error === "plan" && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{T("هذه الباقة غير جاهزة للدفع بعد. تواصل مع الدعم.", "This plan isn't available for payment yet. Please contact support.")}</p>}
      {tab !== "spend" && tab !== "access" && <div role="tablist" aria-label={T("أقسام الحساب", "Account sections")} className={`${tab === "me" ? "max-lg:hidden " : ""}card flex w-full gap-1 overflow-x-auto rounded-2xl p-1 sm:w-auto sm:self-start`}>
        {tabs.map(([id, l]) => <Link key={id} role="tab" aria-selected={tab === id} href={`/app/account?tab=${id}`} className={`${id === "me" ? "max-lg:hidden " : ""}flex-1 whitespace-nowrap rounded-xl px-3 py-2.5 text-center text-[15px] font-semibold sm:flex-none sm:px-5 ${tab === id ? "bg-navy-800 text-white" : "text-muted"}`}>{l}</Link>)}
      </div>}

      {tab === "sub" && !imp && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-5">
            <section className="flex min-w-0 flex-[2_1_420px] flex-col gap-3 rounded-3xl border border-gold-500/30 bg-gradient-to-br from-navy-900 to-navy-700 p-5 text-white sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold">{T("باقتك: ", "Your plan: ")}<span className="text-gold-500">{plan?.name ?? T("بدون باقة", "No plan")}</span></h2>
                {sub && <span className="rounded-full bg-white/10 px-3 py-1 text-[13px] font-bold">{statusAr[sub.status] ?? sub.status}</span>}
              </div>
              <div className="flex flex-wrap gap-x-7 gap-y-2 text-sm text-white/80">
                {plan && <span>{T("السعر: ", "Price: ")}<strong className="text-white">{Number(plan.price_kwd)} {T("د.ك / شهرياً", "KWD / month")}</strong> {money(Number(plan.price_kwd)).approx ? <span className="opacity-75">(≈ {money(Number(plan.price_kwd)).number} {money(Number(plan.price_kwd)).symbol})</span> : null}</span>}
                <span>{T("الرصيد الحالي: ", "Current balance: ")}<strong className="text-white">{profile?.credits} {T("ريشة", "credits")}</strong></span>
                {sub?.current_period_end && <span>{sub.cancel_at_period_end ? T("ينتهي في", "Ends on") : T("التجديد القادم", "Next renewal")}: <strong className="text-white">{new Date(sub.current_period_end).toLocaleDateString(dateFmt)}</strong></span>}
              </div>
              <p className="text-[13px] text-white/70">{T("ريش الباقة تتجدد كل شهر مع الدفع، والريش غير المستخدمة لا تنتقل للشهر التالي.", "Plan credits renew every month with payment. Unused credits don't roll over.")}</p>
            </section>
            <section className="card flex min-w-0 flex-[1_1_260px] flex-col gap-3 p-5 sm:p-7">
              <h2 className="text-lg font-bold">{T("طريقة الدفع والفواتير", "Payment & billing")}</h2>
              {pendingTransfer && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-900">⏳ {T(`تحويلك (${pendingTransfer.method_name} — ${Number(pendingTransfer.amount)} د.ك) ينتظر المراجعة. بيوصلك إشعار أول ما يتفعّل.`, `Your transfer (${pendingTransfer.method_name} — ${Number(pendingTransfer.amount)} KWD) is waiting for review.`)}</p>}
              {!pendingTransfer && lastRejected && lastRejected.reviewed_at && Date.now() - new Date(lastRejected.reviewed_at).getTime() < 7 * 86_400_000 && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-800">{T(`ما قدرنا نأكد تحويلك الأخير (${lastRejected.method_name}): ${lastRejected.reject_reason ?? ""}`, `We couldn't confirm your last transfer (${lastRejected.method_name}): ${lastRejected.reject_reason ?? ""}`)}</p>}
              {(sub?.provider === "tap" || manual) && sub && ["active", "past_due"].includes(sub.status) ? (
                <>
                  {manual
                    ? <p className="text-sm leading-7 text-muted">🏦 <b className="text-navy-900">{sub.card_label ?? T("الدفع بالتحويل", "Bank transfer")}</b><br />{sub.prepaid_until ? T(`مدفوع لين ${new Date(sub.prepaid_until).toLocaleDateString(dateFmt)}. `, `Paid until ${new Date(sub.prepaid_until).toLocaleDateString(dateFmt)}. `) : ""}{T("الدفع بالتحويل ما يتجدد تلقائياً، ونذكّرك قبل نهاية المدة بـ3 أيام.", "Transfers don't renew automatically; we remind you 3 days before the period ends.")}</p>
                    : sub.pay_method === "card"
                    ? <p className="text-sm leading-7 text-muted">💳 <b className="text-navy-900" dir="ltr">{sub.card_label ?? T("بطاقة محفوظة", "Saved card")}</b><br />{sub.cancel_at_period_end ? T("التجديد موقوف.", "Renewal is off.") : T("يتجدد اشتراكك تلقائياً كل شهر من هذه البطاقة.", "Your plan renews automatically every month from this card.")}</p>
                    : <p className="text-sm leading-7 text-muted">🏦 <b className="text-navy-900">{sub.pay_method === "knet" ? T("كي نت", "KNET") : T("رابط دفع شهري", "Monthly payment link")}</b><br />{sub.cancel_at_period_end ? T("التجديد موقوف.", "Renewal is off.") : T("كي نت ما ينخصم تلقائياً، فيوصلك إشعار فيه رابط الدفع قبل نهاية الشهر بـ3 أيام.", "KNET can't be charged automatically, so you'll get a payment link 3 days before the month ends.")}</p>}
                  {sub.next_plan_id && sub.next_plan_id !== sub.plan_id && <p className="rounded-xl bg-tint px-3 py-2 text-[13px] text-navy-900">{T("من التجديد الجاي: باقة ", "From the next renewal: ")}{plans.find((p) => p.id === sub.next_plan_id)?.name ?? sub.next_plan_id}</p>}
                  {sub.status === "past_due" && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-800">{T("ما وصلنا دفع هذا الشهر. ادفع خلال 3 أيام من انتهاء الشهر عشان ما يتوقف اشتراكك.", "We haven't received this month's payment. Pay within 3 days of the month ending to keep your plan active.")}</p>}
                  <div className="mt-auto flex flex-col gap-2">
                    {manual && !pendingTransfer && <Link href="/app/pay/transfer?kind=renew" className="btn btn-gold w-full py-3">🏦 {T("جدد بالتحويل", "Renew by transfer")}</Link>}
                    {!manual && !sub.cancel_at_period_end && (sub.status === "past_due" || sub.pay_method !== "card") && <Link href="/app/pay?kind=renew" className="btn btn-gold w-full py-3">{T("ادفع الشهر الجاي الحين", "Pay next month now")}</Link>}
                    {!manual && canTransfer && !pendingTransfer && !sub.cancel_at_period_end && sub.pay_method !== "card" && <Link href="/app/pay/transfer?kind=renew" className="btn btn-outline w-full py-3">🏦 {T("أو جدد بالتحويل", "Or renew by transfer")}</Link>}
                    {sub.pay_method !== "card" && !sub.cancel_at_period_end && <Link href="/app/pay?kind=renew" className="text-center text-[12.5px] text-subtle">{T("تبي تجديد تلقائي؟ ادفع مرة بالبطاقة وتنحفظ عند بوابة الدفع.", "Want automatic renewal? Pay once by card and it's saved securely by the payment provider.")}</Link>}
                    {!manual && <form action={setRenewal.bind(null, Boolean(sub.cancel_at_period_end))}>
                      <button className="btn btn-outline w-full py-3">{sub.cancel_at_period_end ? T("رجّع التجديد الشهري", "Turn renewal back on") : T("أوقف التجديد", "Stop renewal")}</button>
                    </form>}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted">{T("تحديث البطاقة، بيانات الفوترة، أو إلغاء الاشتراك — من بوابة الدفع الآمنة.", "Update your card, billing details, or cancel — through the secure payment portal.")}</p>
                  {profile?.stripe_customer_id && <form action={openPortal} className="mt-auto"><button className="btn btn-outline w-full py-3">{T("إدارة الدفع والاشتراك", "Manage payment & plan")}</button></form>}
                  {!profile?.stripe_customer_id && <p className="mt-auto text-[13px] text-subtle">{T("بعد ما تشترك تطلع هنا طريقة دفعك وتقدر توقف التجديد بأي وقت.", "Once you subscribe, your payment method appears here and you can stop renewal anytime.")}</p>}
                </>
              )}
            </section>
          </div>
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-navy-900">{plan ? T("غيّر باقتك", "Change plan") : T("اختر باقتك", "Choose a plan")}</h2>
              {/* phones: the currency picker lives here (it left the top bar) — the plan prices below follow it */}
              <div className="flex items-center gap-2 lg:hidden"><span className="text-[13px] text-subtle">{T("العملة", "Currency")}</span><CurrencyToggle cur={cur} lang={lang} light /></div>
            </div>
            {(() => {
              // folded like the home page: individuals and companies, each showing one plan on its face (the customer's own, otherwise the most popular) and the rest behind a button
              const card = (p: (typeof plans)[number]) => (
                <form key={p.id} action={startCheckout.bind(null, p.id)} className={`flex flex-col gap-2.5 rounded-2xl border p-4 ${p.id === plan?.id ? "border-2 border-navy-800" : p.is_featured ? "border-gold-500" : "border-line"}`}>
                  <span className="flex flex-wrap items-center gap-2 font-bold">{p.name}{p.is_featured && <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-[12px] font-bold text-navy-900">{T("الأكثر طلباً", "Most popular")}</span>}</span>
                  <span className="text-sm text-muted">{Number(p.price_kwd)} {T("د.ك", "KWD")} {money(Number(p.price_kwd)).approx ? <span className="opacity-75">(≈ {money(Number(p.price_kwd)).number} {money(Number(p.price_kwd)).symbol})</span> : null} · {p.credits.toLocaleString("en")} {T("ريشة", "credits")}{(p.bonus_credits ?? 0) > 0 ? ` + ${p.bonus_credits!.toLocaleString("en")} ${T("هدية", "bonus")}` : ""}</span>
                  {p.id === plan?.id
                    ? <span className="mt-auto rounded-xl bg-tint py-2.5 text-center text-sm font-bold text-navy-700">{T("باقتك الحالية", "Current plan")}</span>
                    : <div className="mt-auto flex flex-col gap-2.5"><RenewConsent price={Number(p.price_kwd)} /><button className="btn btn-gold py-2.5 text-sm">{plan ? T("التبديل لهذه الباقة", "Switch to this plan") : T("اشترك", "Subscribe")}</button></div>}
                </form>
              );
              const isBiz = (p: { id: string }) => p.id.startsWith("biz-");
              const groups = [
                { key: "ind", list: plans.filter((p) => !isBiz(p)), title: T("باقات الأفراد", "Individual plans"), sub: T("لصنّاع المحتوى وأصحاب المشاريع الصغيرة", "For creators and small businesses"), more: T("عرض كل باقات الأفراد", "Show all individual plans") },
                { key: "biz", list: plans.filter(isBiz), title: T("باقات الشركات", "Business plans"), sub: T("للشركات والوكالات والفرق", "For companies and agencies"), more: T("عرض كل باقات الشركات", "Show all business plans") },
              ].filter((g) => g.list.length);
              return (
                <div className={`grid items-start gap-4 ${groups.length > 1 ? "lg:grid-cols-2" : ""}`}>
                  {groups.map((g) => {
                    const top = g.list.find((p) => p.id === plan?.id) ?? g.list.find((p) => p.is_featured) ?? g.list[0];
                    const others = g.list.filter((p) => p.id !== top.id);
                    return <PlanFold key={g.key} title={g.title} sub={g.sub} face={card(top)} rest={others.length ? others.map(card) : null} more={`${g.more} (${g.list.length})`} less={T("إخفاء الباقات", "Hide plans")} />;
                  })}
                </div>
              );
            })()}
          </section>
          {profile?.referral_code && (
            <section className="card flex flex-col gap-2 p-6">
              <h2 className="text-lg font-bold">{T("رابط الدعوة الخاص بك", "Your referral link")}</h2>
              <p className="text-sm text-muted">{T("شارك الرابط، وكل من يشترك عن طريقه ينحسب لك.", "Share this link — everyone who subscribes through it is credited to you.")}</p>
              <code dir="ltr" className="rounded-xl bg-tint px-4 py-3 text-sm">{`${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/?ref=${profile.referral_code}`}</code>
            </section>
          )}
        </div>
      )}

      {tab === "inv" && !imp && (
        <section className="card p-2">
          {invoices.length ? (
            <ul>
              {invoices.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F6] p-3.5 first:border-0">
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold text-navy-900" dir="ltr">{i.amount}</span>
                    <span className="text-[13px] text-subtle">{new Date(i.date * 1000).toLocaleDateString(dateFmt)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[13px] font-bold text-emerald-800">{i.status === "paid" ? T("مدفوعة", "Paid") : i.status}</span>
                    {i.pdf && <a href={i.pdf} className="font-semibold text-navy-700">{T("تحميل PDF", "Download PDF")}</a>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-6 text-center text-subtle">{T("ما فيه فواتير للحين.", "No invoices yet.")}</p>
          )}
        </section>
      )}

      {tab === "spend" && <CreditHistory balance={profile?.credits ?? 0} />}
      {tab === "access" && profile && <SupportAccess access={await latestAccess(profile.id)} hours={ACCESS_HOURS} />}

      {tab === "me" && (
        <div className="grid gap-5 md:grid-cols-2">
          <form action={saveProfile} className="card flex flex-col gap-3 p-6">
            <h2 className="text-lg font-bold">{T("بياناتي", "My details")}</h2>
            <label htmlFor="full_name" className="label">{T("الاسم", "Name")}</label><input id="full_name" name="full_name" defaultValue={profile?.full_name ?? ""} className="field" />
            <label htmlFor="email" className="label">{T("البريد الإلكتروني", "Email")}</label><input id="email" value={profile?.email ?? ""} readOnly dir="ltr" className={`field ${align} opacity-70`} />
            <label htmlFor="phone" className="label">{T("رقم الواتساب", "WhatsApp number")}</label><input id="phone" name="phone" type="tel" defaultValue={profile?.phone ?? ""} dir="ltr" placeholder="+965 5000 0000" className={`field ${align}`} />
            <label htmlFor="country" className="label">{T("الدولة", "Country")}</label>
            <select id="country" name="country" defaultValue={profile?.country ?? "KW"} className="field"><CountryOptions lang={lang} /></select>
            <label htmlFor="instagram" className="label">{T("حساب إنستغرام (لاقتراح أفكار تناسبك)", "Instagram account (for tailored ideas)")}</label><input id="instagram" name="instagram" defaultValue={profile?.instagram ?? ""} dir="ltr" placeholder="@account" className={`field ${align}`} />
            <button className="btn btn-primary self-start px-6 py-2.5">{T("حفظ التغييرات", "Save changes")}</button>
          </form>
          {!imp && <PasswordForm />}
          {!imp && profile?.role !== "admin" && <DeleteAccount />}
        </div>
      )}
    </div>
  );
}
