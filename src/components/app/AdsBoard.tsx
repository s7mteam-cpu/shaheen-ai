"use client";
import { useCallback, useEffect, useState } from "react";
import { L } from "@/lib/i18n/ui";

/**
 * (329) «📣 الإعلانات» (تجريبي): link the ad account → pick the account and the page → pick a published post → goal,
 * countries, ages, daily budget and days (the total shows before anything) → the ad is made PAUSED → «▶ شغّل» → Meta's
 * numbers (shown, reached, clicks, spent) and Meta's state (in review, active, rejected).
 */
type Post = { id: string; title: string; caption: string; permalink: string | null; at: string };
type Acc = { id: string; name: string; currency: string; ok: boolean };
type Pg = { id: string; name: string };
type Media = { id: string; caption: string; reel: boolean; at: string; permalink: string | null; igPostId: string | null };
type Ad = { id: string; ig_post_id: string | null; media_id: string | null; goal: string; daily_budget: number; currency: string; days: number; status: string; error: string | null; created_at: string; stats: { impressions?: string; reach?: string; clicks?: string; spend?: string } | null; meta: string | null };

const COUNTRIES: [string, string][] = [["KW", "الكويت"], ["SA", "السعودية"], ["AE", "الإمارات"], ["QA", "قطر"], ["BH", "البحرين"], ["OM", "عُمان"], ["JO", "الأردن"], ["EG", "مصر"], ["IQ", "العراق"]];
const META_STATE: Record<string, string> = { ACTIVE: "شغّال", PAUSED: "موقّف", PENDING_REVIEW: "قيد مراجعة ميتا", IN_PROCESS: "قيد التجهيز", DISAPPROVED: "رفضته ميتا", WITH_ISSUES: "فيه مشكلة", CAMPAIGN_PAUSED: "موقّف", ADSET_PAUSED: "موقّف" };

export function AdsBoard({ ready, posts, admin = false, open = false }: { ready: boolean; posts: Post[]; admin?: boolean; open?: boolean }) {
  const [isOpen, setIsOpen] = useState(open);
  const [ch, setCh] = useState<{ accounts: Acc[]; pages: Pg[]; chosen: { account: string | null; page: string | null }; why?: string } | null | undefined>(undefined);
  const [ads, setAds] = useState<Ad[]>([]);
  const [acc, setAcc] = useState(""); const [page, setPage] = useState("");
  const [media, setMedia] = useState<Media[] | null>(null); const [mediaWhy, setMediaWhy] = useState("");
  const [post, setPost] = useState("");
  const [goal, setGoal] = useState<"reach" | "engage">("reach");
  const [countries, setCountries] = useState<string[]>(["KW"]);
  const [ageMin, setAgeMin] = useState(18); const [ageMax, setAgeMax] = useState(55);
  const [daily, setDaily] = useState(3); const [days, setDays] = useState(5);
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const c = await fetch("/api/ads?what=choices").then((r) => r.json()).catch(() => ({}));
    const md = await fetch("/api/ads?what=media").then((r) => r.json()).catch(() => ({}));
    const items: Media[] = Array.isArray(md?.items) ? md.items : [];
    setMedia(items); setMediaWhy(String(md?.why ?? "")); setPost((x) => x || items[0]?.id || "");
    setCh(c?.choices ?? null);
    if (c?.choices) { setAcc(c.choices.chosen.account ?? c.choices.accounts[0]?.id ?? ""); setPage(c.choices.chosen.page ?? c.choices.pages[0]?.id ?? ""); }
    const a = await fetch("/api/ads").then((r) => r.json()).catch(() => ({}));
    setAds(Array.isArray(a?.ads) ? a.ads : []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const call = async (body: Record<string, unknown>, label: string) => {
    setBusy(label); setMsg("");
    const r = await fetch("/api/ads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy("");
    if (!r?.ok) { setMsg(L(d.error || "صار خطأ، جرّب مرة ثانية.")); return false; }
    await load(); return true;
  };
  const cur = ch?.accounts.find((x) => x.id === acc)?.currency ?? "";
  const chosenOk = !!ch?.chosen.account && !!ch?.chosen.page;

  if (!ready) return <div className="card p-5 text-[14px]">{L("الإعلانات مش مفعّلة لسا. لازم إعداد بميتا (Configuration للإعلانات) ومتغير IG_ADS_CONFIG_ID على Vercel.")}</div>;
  return (
    <div className="flex flex-col gap-4">
      {/* (338) the one switch that opens Facebook (page publishing + ads) to every customer, after Meta approves the app */}
      {admin && <section className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${isOpen ? "border-emerald-600/40" : ""}`}>
        <div className="flex flex-col gap-0.5 text-[13.5px]">
          <b className="text-navy-900">{isOpen ? L("🔓 فيسبوك والإعلانات مفتوحة لكل العملاء") : L("🔒 فيسبوك والإعلانات للإدارة بس")}</b>
          <span className="text-[12.5px] text-subtle">{L("افتحها بس بعد موافقة ميتا (التحقق من النشاط ومراجعة التطبيق) وإعداد الإعلانات الجديد على Vercel.")}</span>
        </div>
        <button type="button" disabled={!!busy} onClick={async () => {
          if (!confirm(isOpen ? L("تقفل فيسبوك والإعلانات عن العملاء؟") : L("تفتح فيسبوك والإعلانات لكل العملاء؟ تأكد إن ميتا وافقت أول."))) return;
          setBusy("flag"); const r = await fetch("/api/ads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "flag", on: !isOpen }) }).catch(() => null);
          const d = r ? await r.json().catch(() => ({})) : {}; setBusy(""); if (r?.ok) setIsOpen(!!d.open); else setMsg(L(d.error || "ما زبط."));
        }} className={`btn px-4 py-2 text-[13px] disabled:opacity-60 ${isOpen ? "btn-outline" : "btn-gold"}`}>{isOpen ? L("🔒 اقفلها") : L("🔓 افتحها للعملاء")}</button>
      </section>}
      {/* 1) the ad account */}
      <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-[16px] font-bold text-navy-900">1. {L("حسابك الإعلاني")}</h2>
        {ch === undefined ? <p className="text-[13px] text-subtle">{L("جاري التحميل…")}</p>
          : ch === null ? <a href="/api/ads/connect" className="btn btn-gold w-fit px-5 py-2.5">{L("اربط فيسبوك (الصفحة والإعلانات)")}</a>
          : <>
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-[13px]">{L("الحساب الإعلاني")}
                <select className="field" value={acc} onChange={(e) => setAcc(e.target.value)}>{ch.accounts.map((x) => <option key={x.id} value={x.id} disabled={!x.ok}>{x.name} ({x.currency}){x.ok ? "" : ` · ${L("موقوف")}`}</option>)}</select></label>
              <label className="flex flex-col gap-1 text-[13px]">{L("صفحة فيسبوك (هوية الإعلان)")}
                <select className="field" value={page} onChange={(e) => setPage(e.target.value)}>{ch.pages.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            </div>
            {!ch.accounts.length && <p className="text-[13px] text-red-700">{L("ما لقينا حساب إعلاني. افتح Meta Business وتأكد إنك شاركته وقت الربط.")}{ch.why ? <span dir="ltr" className="mt-1 block text-[11px] text-ink-500">{ch.why}</span> : null}</p>}
            {!ch.pages.length && <p className="text-[13px] text-red-700">{L("ما لقينا صفحة فيسبوك. ميتا بتطلب صفحة مربوطة بحساب إنستغرام عشان الإعلان.")}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!acc || !page || !!busy} onClick={() => { const a = ch.accounts.find((x) => x.id === acc)!; const p = ch.pages.find((x) => x.id === page)!; void call({ action: "choose", account: a, page: p }, "choose"); }} className="btn btn-gold px-4 py-2 text-[13px] disabled:opacity-60">{chosenOk ? L("✓ محفوظ، حفظ التغيير") : L("احفظ الاختيار")}</button>
              <a href="/api/ads/connect" className="btn btn-outline px-4 py-2 text-[13px]">{L("اربط من جديد")}</a>
            </div>
          </>}
      </section>

      {/* 2) a new ad */}
      {chosenOk && <section className="card flex flex-col gap-3 p-5">
        <h2 className="text-[16px] font-bold text-navy-900">2. {L("إعلان جديد")}</h2>
        {media === null ? <p className="text-[13px] text-subtle">{L("جاري جلب منشوراتك…")}</p> : !media.length ? <p className="text-[13px] text-subtle">{L("ما لقينا منشورات على حساب إنستغرام المربوط.")}{mediaWhy ? <span dir="ltr" className="mt-1 block text-[11px]">{mediaWhy}</span> : null}</p> : <>
          <label className="flex flex-col gap-1 text-[13px]">{L("المنشور")} <span className="text-[12px] text-subtle">{L("🦅 = نشرته من شاهين")}</span>
            <select className="field" value={post} onChange={(e) => setPost(e.target.value)}>{media.map((m) => { const t = posts.find((x) => x.id === m.igPostId)?.title; return <option key={m.id} value={m.id}>{m.igPostId ? "🦅 " : ""}{m.reel ? "🎬 " : "🖼 "}{(t || m.caption || L("بدون وصف")).slice(0, 70)} · {m.at ? new Date(m.at).toLocaleDateString("ar-KW") : ""}</option>; })}</select></label>
          {(() => { const m = media.find((x) => x.id === post); return m?.permalink ? <a href={m.permalink} target="_blank" rel="noreferrer" className="w-fit text-[12.5px] text-gold-700 underline">{L("افتح المنشور على إنستغرام ↗")}</a> : null; })()}
          <div className="flex flex-wrap items-center gap-2 text-[13px]"><b>{L("الهدف")}:</b>
            {([["reach", "وصول ومشاهدات"], ["engage", "تفاعل (لايكات وتعليقات)"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={goal === v} onClick={() => setGoal(v)} className="chip">{L(l)}</button>)}</div>
          <div className="flex flex-wrap items-center gap-2 text-[13px]"><b>{L("البلد")}:</b>
            {COUNTRIES.map(([c, n]) => <button key={c} type="button" aria-pressed={countries.includes(c)} onClick={() => setCountries((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c])} className="chip">{L(n)}</button>)}</div>
          <div className="flex flex-wrap gap-3 text-[13px]">
            <label className="flex flex-col gap-1">{L("العمر من")}<input type="number" min={18} max={65} value={ageMin} onChange={(e) => setAgeMin(+e.target.value)} className="field w-24" /></label>
            <label className="flex flex-col gap-1">{L("لـ")}<input type="number" min={18} max={65} value={ageMax} onChange={(e) => setAgeMax(+e.target.value)} className="field w-24" /></label>
            <label className="flex flex-col gap-1">{L("الميزانية اليومية")} ({cur})<input type="number" min={1} step={0.5} value={daily} onChange={(e) => setDaily(+e.target.value)} className="field w-28" /></label>
            <label className="flex flex-col gap-1">{L("عدد الأيام")}<input type="number" min={1} max={30} value={days} onChange={(e) => setDays(+e.target.value)} className="field w-24" /></label>
          </div>
          <p className="rounded-xl bg-tint p-3 text-[13.5px]">{L("المجموع لحد")} <b>{(daily * days).toFixed(2)} {cur}</b> {L("على")} {days} {L("أيام")}. {L("بينعمل موقّف، وما بيصرف إلا لما تضغط «شغّل».")}</p>
          <button type="button" disabled={!!busy || !post || !countries.length} onClick={() => void call({ mediaId: post, goal, countries, ageMin, ageMax, daily, days }, "make")} className="btn btn-gold w-fit px-5 py-2.5 disabled:opacity-60">{busy === "make" ? L("جاري التجهيز…") : L("📣 جهّز الإعلان (موقّف)")}</button>
        </>}
      </section>}

      {msg && <div role="alert" className="card border-red-200 p-3 text-[13.5px] text-red-800">{msg}</div>}

      {/* 3) my ads */}
      {!!ads.length && <section className="flex flex-col gap-2.5">
        <h2 className="text-[16px] font-bold text-navy-900">3. {L("إعلاناتي")}</h2>
        {ads.map((a) => {
          const m = media?.find((x) => x.id === a.media_id); const p = { title: posts.find((x) => x.id === a.ig_post_id)?.title ?? m?.caption };
          return (
            <div key={a.id} className="card flex flex-col gap-2 p-4 text-[13.5px]">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-navy-900">{p?.title ?? L("منشور")}</b>
                <span className="rounded-full bg-tint px-2.5 py-0.5 text-[12px] font-bold">{a.status === "failed" ? L("ما انعمل") : L(META_STATE[a.meta ?? ""] ?? (a.status === "active" ? "شغّال" : "موقّف"))}</span>
                <span className="text-subtle">{a.daily_budget} {a.currency} / {L("يوم")} · {a.days} {L("أيام")}</span>
              </div>
              {a.error && <p className="text-red-700">{a.error}</p>}
              {a.stats && <div className="flex flex-wrap gap-4 text-[13px]"><span>👁 {L("ظهر")} {a.stats.impressions ?? 0}</span><span>👤 {L("وصل لـ")} {a.stats.reach ?? 0}</span><span>👆 {L("ضغطات")} {a.stats.clicks ?? 0}</span><span>💳 {L("صرف")} {a.stats.spend ?? 0} {a.currency}</span></div>}
              <div className="flex flex-wrap gap-2">
                {a.status !== "failed" && (a.status !== "active"
                  ? <button type="button" disabled={!!busy} onClick={() => { if (confirm(`${L("شغّل الإعلان؟ بيصرف لحد")} ${(a.daily_budget * a.days).toFixed(2)} ${a.currency}`)) void call({ action: "run", id: a.id }, a.id); }} className="btn btn-gold px-4 py-2 text-[13px] disabled:opacity-60">▶ {L("شغّل")}</button>
                  : <button type="button" disabled={!!busy} onClick={() => void call({ action: "pause", id: a.id }, a.id)} className="btn btn-outline px-4 py-2 text-[13px] disabled:opacity-60">⏸ {L("أوقف")}</button>)}
                {a.status !== "active" && <button type="button" disabled={!!busy} onClick={() => { if (confirm(L("تحذف هالإعلان؟ بينحذف عند ميتا كمان."))) void call({ action: "delete", id: a.id }, a.id); }} className="btn btn-outline px-4 py-2 text-[13px] text-red-700 disabled:opacity-60">🗑 {L("احذف")}</button>}
              </div>
            </div>
          );
        })}
      </section>}
    </div>
  );
}
