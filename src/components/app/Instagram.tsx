"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";

type Link = { ready: boolean; linked: boolean; username?: string | null };
function useIgLink() {
  const [s, setS] = useState<Link | null>(null);
  const load = () => fetch("/api/instagram").then((r) => r.json()).then((d) => setS({ ready: !!d.ready, linked: !!d.linked, username: d.username ?? null })).catch(() => setS({ ready: false, linked: false }));
  useEffect(() => { load(); }, []);
  return [s, load] as const;
}
const here = () => (typeof window === "undefined" ? "/app/account" : `${window.location.pathname}${window.location.search}`);

/** «حساب إنستغرام» card (account page): link / unlink his professional Instagram account */
export function IgLinkCard() {
  const [s, load] = useIgLink();
  const [busy, setBusy] = useState(false);
  if (!s?.ready) return null;
  return (
    <section className="card flex flex-col gap-3 p-6">
      <h2 className="text-[18px] font-bold text-navy-900">📸 {L("حساب إنستغرام")}</h2>
      {s.linked ? <>
        <p className="text-[14px] text-muted">{L("حسابك مربوط")}: <b dir="ltr">@{s.username}</b>. {L("تقدر تنشر تصاميمك وفيديوهاتك عليه مباشرة من زر «انشر على إنستغرام».")}</p>
        <button type="button" disabled={busy} className="btn btn-outline w-fit px-5 py-2.5" onClick={async () => { if (!window.confirm(L("تفك ربط حساب إنستغرام؟"))) return; setBusy(true); await fetch("/api/instagram", { method: "DELETE" }).catch(() => null); setBusy(false); load(); }}>{L("فك الربط")}</button>
      </> : <>
        <p className="text-[14px] leading-7 text-muted">{L("اربط حسابك مرة وحدة، وبعدها تنشر أي تصميم أو فيديو على إنستغرام بضغطة. الحساب لازم يكون احترافي (أعمال أو صانع محتوى). الدخول يصير بصفحة إنستغرام نفسها، وما نشوف كلمة السر أبداً.")}</p>
        <a href={`/api/instagram/connect?next=${encodeURIComponent(here())}`} className="btn btn-gold w-fit px-5 py-2.5">{L("📸 اربط إنستغرام")}</a>
      </>}
    </section>
  );
}

/** «📤 انشر على إنستغرام» under a finished design or video: his caption, an optional AI label, then the send (with its progress) */
export function IgPublish({ jobId, story = false }: { jobId: string; story?: boolean }) {
  const [s] = useIgLink();
  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [ai, setAi] = useState(false);
  const [asStory, setAsStory] = useState(story);
  const [state, setState] = useState<{ st: "idle" | "sending" | "done" | "failed"; msg?: string; link?: string | null }>({ st: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  if (!s?.ready) return null;
  if (!s.linked) return <a href={`/api/instagram/connect?next=${encodeURIComponent(here())}`} className="btn btn-outline w-fit px-4 py-2 text-[14px]">{L("📸 اربط إنستغرام للنشر المباشر")}</a>;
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
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn btn-gold w-fit px-5 py-2.5">{L("📤 انشر على إنستغرام")} <span dir="ltr" className="text-[12px] opacity-80">@{s.username}</span></button>;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-4">
      <span className="text-[14px] font-bold text-navy-900">{L("📤 انشر على إنستغرام")} <span dir="ltr" className="font-normal text-subtle">@{s.username}</span></span>
      {!asStory && <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={4} className="field" placeholder={L("اكتب الكابشن والهاشتاقات…")} />}
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-4" checked={asStory} onChange={(e) => setAsStory(e.target.checked)} />{L("انشره ستوري (لحسابات الأعمال فقط)")}</label>
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-4" checked={ai} onChange={(e) => setAi(e.target.checked)} />{L("أضف علامة «مصنوع بالذكاء الاصطناعي» (اختياري)")}</label>
      {state.st === "failed" && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{state.msg}</p>}
      {state.st === "done" ? <p role="status" className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-[14px] font-semibold text-emerald-800">✓ {L("انتشر على حسابك")} {state.link && <a href={state.link} target="_blank" rel="noreferrer" className="underline">{L("افتحه")}</a>}</p>
        : <button type="button" disabled={state.st === "sending"} onClick={send} className="btn btn-gold w-fit px-5 py-2.5 disabled:opacity-60">{state.st === "sending" ? L("جاري النشر… (الفيديو ياخذ دقايق)") : L("انشر الحين")}</button>}
    </div>
  );
}
function friendly(e: string) {
  if (e === "NOT_LINKED") return L("انتهى ربط إنستغرام. اربطه مرة ثانية من صفحة الحساب.");
  if (/aspect ratio|ratio/i.test(e)) return L("مقاس التصميم ما يقبله إنستغرام بالمنشورات (المسموح من 4:5 إلى 1.91:1). جرّب «انشره ستوري» أو صدّر بمقاس 4:5.");
  if (/limit/i.test(e)) return L("وصلت حد النشر من إنستغرام لهذا اليوم. جرّب بكرة.");
  return `${L("ما قدرنا ننشر")}: ${e}`;
}
