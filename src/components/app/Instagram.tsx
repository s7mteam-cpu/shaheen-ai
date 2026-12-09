"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";
import { MAX_TAGS, tagsIn } from "@/lib/hashtags";

type Link = { ready: boolean; linked: boolean; username?: string | null };
// one request for the whole page (many work cards ask the same thing)
let cache: Promise<Link> | null = null;
const fetchLink = (fresh = false) => {
  if (!cache || fresh) cache = fetch("/api/instagram").then((r) => r.json()).then((d) => ({ ready: !!d.ready, linked: !!d.linked, username: d.username ?? null })).catch(() => ({ ready: false, linked: false }));
  return cache;
};
function useIgLink() {
  const [s, setS] = useState<Link | null>(null);
  const load = (fresh = false) => fetchLink(fresh).then(setS);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [s, () => load(true)] as const;
}

/** the Instagram glyph on the «Instagram» buttons: Meta's own file (multicolour, downloaded from Meta's brand resources and kept at
 *  public/brand/instagram-glyph.png, used as it is); until that file is there, a plain camera outline in the button's colour */
let glyphMissing = false;
export function IgGlyph({ size = 16 }: { size?: number }) {
  const [bad, setBad] = useState(glyphMissing);
  if (!bad) return <img src="/brand/instagram-glyph.png" alt="" width={size} height={size} style={{ width: size, height: size, objectFit: "contain" }} onError={() => { glyphMissing = true; setBad(true); }} />; // eslint-disable-line @next/next/no-img-element
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>;
}
const here = () => (typeof window === "undefined" ? "/app/brand" : `${window.location.pathname}${window.location.search}`);

/** «حساب إنستغرام» card (account page): link / unlink his professional Instagram account */
export function IgLinkCard() {
  const [s, load] = useIgLink();
  const [busy, setBusy] = useState(false);
  // back from Instagram: ?ig=ok / cancel / bad / fail
  const [back, setBack] = useState("");
  useEffect(() => { try { setBack(new URLSearchParams(window.location.search).get("ig") ?? ""); } catch {} }, []);
  if (!s?.ready) return null;
  const note = back === "ok" ? ["ok", "تم ربط حسابك بنجاح ✓"] : back === "cancel" ? ["no", "ألغيت الربط من صفحة إنستغرام."] : back === "noacc" ? ["no", "ما اخترت حساب إنستغرام وقت الربط. اضغط «اربط» مرة ثانية واختار حسابك."] : back === "bad" || back === "fail" ? ["no", "ما زبط الربط. تأكد إن حسابك احترافي (أعمال أو صانع محتوى) وجرّب مرة ثانية."] : null;
  return (
    <section id="instagram" className="card flex flex-col gap-3 p-6">
      <h2 className="text-[18px] font-bold text-navy-900">📸 {L("حساب إنستغرام")}</h2>
      {note && <p role="status" className={`rounded-xl px-3 py-2 text-[14px] font-semibold ${note[0] === "ok" ? "border border-emerald-600/30 bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{L(note[1])}</p>}
      {s.linked ? <>
        <p className="text-[14px] text-muted">{L("حسابك مربوط")}: <b dir="ltr">@{s.username}</b>. {L("تقدر تنشر تصاميمك وفيديوهاتك عليه مباشرة من زر «انشر على إنستغرام».")}</p>
        <button type="button" disabled={busy} className="btn btn-outline w-fit px-5 py-2.5" onClick={async () => { if (!window.confirm(L("تفك ربط حساب إنستغرام؟"))) return; setBusy(true); await fetch("/api/instagram", { method: "DELETE" }).catch(() => null); setBusy(false); load(); }}>{L("فك الربط")}</button>
      </> : <>
        <p className="text-[14px] leading-7 text-muted">{L("اربط حسابك مرة وحدة، وبعدها تنشر أي تصميم أو فيديو على إنستغرام بضغطة. الحساب لازم يكون احترافي (أعمال أو صانع محتوى). الدخول يصير بصفحة ميتا نفسها (بحساب إنستغرام أو فيسبوك)، وما نشوف كلمة السر أبداً.")}</p>
        <a href={`/api/instagram/connect?next=${encodeURIComponent(here())}`} className="btn btn-gold w-fit px-5 py-2.5">{L("📸 اربط إنستغرام")}</a>
      </>}
    </section>
  );
}

/** «📤 انشر على إنستغرام» under a finished design or video: his caption, an optional AI label, then the send (with its progress) */
export function IgPublish({ jobId, story = false, startOpen = false }: { jobId: string; story?: boolean; startOpen?: boolean }) {
  const [s] = useIgLink();
  const [open, setOpen] = useState(startOpen);
  const [caption, setCaption] = useState("");
  const [ai, setAi] = useState(false);
  const [asStory, setAsStory] = useState(story);
  const [state, setState] = useState<{ st: "idle" | "sending" | "done" | "failed"; msg?: string; link?: string | null }>({ st: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // «✨ اكتب لي كابشن»: written as soon as the box opens (from the texts of the design / the words of the video), and again on request
  const [writing, setWriting] = useState(false);
  const [capErr, setCapErr] = useState("");
  const write = async () => {
    setWriting(true); setCapErr("");
    const r = await fetch("/api/instagram/caption", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId }) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (d.caption) setCaption(String(d.caption));
    if (!r?.ok) setCapErr(L(d.error || "ما قدرنا نكتب الكابشن الحين."));
    setWriting(false);
  };
  useEffect(() => { if (open && !caption && !asStory) write(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const nTags = tagsIn(caption).length;
  if (!s?.ready) return null;
  if (!s.linked) return <a href={`/api/instagram/connect?next=${encodeURIComponent(here())}`} className="btn btn-outline w-fit gap-2 px-4 py-2 text-[14px]"><IgGlyph />{L("اربط إنستغرام للنشر المباشر")}</a>;
  const poll = (id: string) => {
    timer.current = setTimeout(async () => {
      const d = await fetch(`/api/instagram/publish?id=${id}`).then((r) => r.json()).catch(() => null);
      if (d?.status === "done") setState({ st: "done", link: d.permalink });
      else if (d?.status === "failed") setState({ st: "failed", msg: friendly(String(d.error ?? "")) });
      else poll(id);
    }, 4000);
  };
  const send = async () => {
    setState({ st: "sending" });
    const r = await fetch("/api/instagram/publish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, caption, ai, kind: asStory ? "story" : "feed" }) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !d.id) { setState({ st: "failed", msg: L(d.error || "تعذّر النشر.") }); return; }
    poll(String(d.id));
  };
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn btn-gold w-fit gap-2 px-5 py-2.5"><IgGlyph />{L("انشر على إنستغرام")} <span dir="ltr" className="text-[12px] opacity-80">@{s.username}</span></button>;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-4">
      <span className="flex items-center gap-2 text-[14px] font-bold text-navy-900"><IgGlyph />{L("انشر على إنستغرام")} <span dir="ltr" className="font-normal text-subtle">@{s.username}</span></span>
      {!asStory && <>
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={6} disabled={writing} className="field" placeholder={writing ? L("شاهين يكتب الكابشن…") : L("اكتب الكابشن والهاشتاقات…")} />
        <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
          <button type="button" disabled={writing} onClick={write} className="btn btn-outline px-3 py-1.5 text-[13px] disabled:opacity-50">{writing ? L("يكتب…") : L("✨ اكتب لي كابشن ثاني (مجاناً)")}</button>
          <span className={nTags > MAX_TAGS ? "font-bold text-red-700" : "text-subtle"}>{L("الهاشتاقات")}: {nTags}/{MAX_TAGS}</span>
          <a href="/app/brand" className="text-navy-700 underline">{L("هاشتاقاتي الثابتة")}</a>
        </div>
        {nTags > MAX_TAGS && <p className="text-[12.5px] text-red-700">{L("إنستغرام يسمح بـ5 هاشتاقات بس بكل منشور. احذف الزايد قبل النشر.")}</p>}
        {capErr && <p className="text-[12.5px] text-red-700">{capErr}</p>}
      </>}
      {asStory && <p className="text-[12.5px] text-subtle">{L("الستوري تنزل بدون كابشن ولا هاشتاقات.")}</p>}
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-4" checked={asStory} onChange={(e) => setAsStory(e.target.checked)} />{L("انشره ستوري (لحسابات الأعمال فقط)")}</label>
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-4" checked={ai} onChange={(e) => setAi(e.target.checked)} />{L("أضف علامة «مصنوع بالذكاء الاصطناعي» (اختياري)")}</label>
      {state.st === "failed" && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{state.msg}</p>}
      {state.st === "done" ? <p role="status" className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-[14px] font-semibold text-emerald-800">✓ {L("انتشر على حسابك")} {state.link && <a href={state.link} target="_blank" rel="noreferrer" className="underline">{L("افتحه")}</a>}</p>
        : <button type="button" disabled={state.st === "sending" || writing || (!asStory && nTags > MAX_TAGS)} onClick={send} className="btn btn-gold w-fit px-5 py-2.5 disabled:opacity-60">{state.st === "sending" ? L("جاري النشر… (الفيديو ياخذ دقايق)") : L("انشر الحين")}</button>}
    </div>
  );
}
function friendly(e: string) {
  if (e === "NOT_LINKED") return L("انتهى ربط إنستغرام. اربطه مرة ثانية من صفحة الحساب.");
  if (/aspect ratio|ratio/i.test(e)) return L("مقاس التصميم ما يقبله إنستغرام بالمنشورات (المسموح من 4:5 إلى 1.91:1). جرّب «انشره ستوري» أو صدّر بمقاس 4:5.");
  if (/limit/i.test(e)) return L("وصلت حد النشر من إنستغرام لهذا اليوم. جرّب بكرة.");
  return `${L("ما قدرنا ننشر")}: ${e}`;
}

/** the small Instagram button of a work card (home, «أعمالي», a tool's recent works): opens the publish box in a window */
export function IgCardButton({ jobId, story = false }: { jobId: string; story?: boolean }) {
  const [s] = useIgLink();
  const [open, setOpen] = useState(false);
  if (!s?.ready) return null;
  return <>
    <button type="button" aria-label={L("انشر على إنستغرام")} title={L("انشر على إنستغرام")} onClick={() => (s.linked ? setOpen(true) : (window.location.href = `/api/instagram/connect?next=${encodeURIComponent(here())}`))} className="btn min-h-[42px] gap-1.5 border border-line px-3 py-2 text-[13px] text-navy-900"><IgGlyph size={17} />{L("انشر")}</button>
    {open && <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] grid place-items-center bg-black/55 p-4" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="card relative max-h-[90dvh] w-full max-w-lg overflow-auto p-4">
        <button type="button" aria-label={L("إغلاق")} onClick={() => setOpen(false)} className="absolute end-3 top-3 text-[18px] text-subtle">✕</button>
        <IgPublish jobId={jobId} story={story} startOpen />
      </div>
    </div>}
  </>;
}
