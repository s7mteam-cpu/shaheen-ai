"use client";
import { L } from "@/lib/i18n/ui";
import { useEffect, useRef, useState } from "react";
import { MAX_TAGS, tagsIn } from "@/lib/hashtags";
import { DEFAULT_TZ, localInTz, tzName } from "@/lib/tz";
import { fetchSocial, SocialIcon, type SocialItem } from "@/components/app/SocialLinks";

type Link = { ready: boolean; linked: boolean; username?: string | null; pick?: boolean; fb?: string | null; soon?: string[]; accounts?: { id: string; username: string | null; taken: boolean }[] };
// one request for the whole page (many work cards ask the same thing)
let cache: Promise<Link> | null = null;
const fetchLink = (fresh = false) => {
  if (!cache || fresh) cache = fetch("/api/instagram").then((r) => r.json()).then((d) => ({ ready: !!d.ready, linked: !!d.linked, username: d.username ?? null, fb: typeof d.fb === "string" ? d.fb : null, soon: Array.isArray(d.soon) ? d.soon : [], pick: !!d.pick, accounts: Array.isArray(d.accounts) ? d.accounts : [] })).catch(() => ({ ready: false, linked: false }));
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
export function IgLinkCard({ onlyPick = false }: { onlyPick?: boolean } = {}) {
  const [s, load] = useIgLink();
  const [busy, setBusy] = useState(false);
  // back from Instagram: ?ig=ok / cancel / bad / fail
  const [back, setBack] = useState("");
  useEffect(() => { try { setBack(new URLSearchParams(window.location.search).get("ig") ?? ""); } catch {} }, []);
  const [chosen, setChosen] = useState("");
  const [pickErr, setPickErr] = useState("");
  if (!s?.ready) return null;
  if (onlyPick && !s.pick) return null; // (341) هويتي shows the platform cards; this one only for «اختار حسابك»
  const note = back === "pick" && s.pick ? ["ok", "خطوة أخيرة: اختار حساب إنستغرام هالعميل من القائمة."] : back === "ok" ? ["ok", "تم ربط حسابك بنجاح ✓"] : back === "cancel" ? ["no", "ألغيت الربط من صفحة إنستغرام."] : back === "noacc" ? ["no", "ما اخترت حساب إنستغرام وقت الربط. اضغط «اربط» مرة ثانية واختار حسابك."] : back === "bad" || back === "fail" ? ["no", "ما زبط الربط. تأكد إن حسابك احترافي (أعمال أو صانع محتوى) وجرّب مرة ثانية."] : null;
  return (
    <section id="instagram" className="card flex flex-col gap-3 p-6">
      <h2 className="text-[18px] font-bold text-navy-900">📸 {L("حساب إنستغرام")}</h2>
      {note && <p role="status" className={`rounded-xl px-3 py-2 text-[14px] font-semibold ${note[0] === "ok" ? "border border-emerald-600/30 bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{L(note[1])}</p>}
      {s.pick ? <>
        <p className="text-[14px] leading-7 text-muted">{L("اختار حساب إنستغرام صاحب هذا الحساب بشاهين بالضبط. المنشورات بتنزل عليه هو.")}</p>
        <div className="flex flex-col gap-2">{(s.accounts ?? []).map((a) => (
          <label key={a.id} className={`flex items-center gap-3 rounded-xl border p-3 ${a.taken ? "opacity-50" : "cursor-pointer"} ${chosen === a.id ? "border-gold-500 bg-gold-500/5" : "border-line"}`}>
            <input type="radio" name="igpick" disabled={a.taken} checked={chosen === a.id} onChange={() => setChosen(a.id)} className="size-4" />
            <span dir="ltr" className="font-semibold">@{a.username ?? a.id}</span>
            {a.taken && <span className="text-[12.5px] text-subtle">{L("(مربوط بعميل ثاني)")}</span>}
          </label>
        ))}</div>
        {pickErr && <p role="alert" className="text-[13px] text-red-700">{pickErr}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!chosen || busy} className="btn btn-gold px-5 py-2.5 disabled:opacity-50" onClick={async () => { setBusy(true); setPickErr(""); const r = await fetch("/api/instagram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pick: chosen }) }).catch(() => null); const d = r ? await r.json().catch(() => ({})) : {}; setBusy(false); if (!r?.ok) { setPickErr(L(d.error || "ما زبط.")); return; } setBack("ok"); load(); }}>{L("اربط هذا الحساب")}</button>
          <button type="button" disabled={busy} className="btn btn-outline px-5 py-2.5" onClick={async () => { setBusy(true); await fetch("/api/instagram", { method: "DELETE" }).catch(() => null); setBusy(false); load(); }}>{L("إلغاء الربط")}</button>
        </div>
      </> : s.linked ? <>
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
export function IgPublish({ jobId, story = false, startOpen = false, onSent, onScheduled }: { jobId: string; story?: boolean; startOpen?: boolean; onSent?: (ids: string[]) => void; onScheduled?: (msg: string) => void }) {
  const [s] = useIgLink();
  const [open, setOpen] = useState(startOpen);
  const [caption, setCaption] = useState("");
  const [ai, setAi] = useState(false);
  const [toFb, setToFb] = useState(true); // (338) «📘 صفحة فيسبوك كمان», when his page is linked
  const [toIg, setToIg] = useState(true); // (341) Instagram can be unticked: Facebook alone
  const [plats, setPlats] = useState<SocialItem[]>([]); // (344) every shown platform, as small cards with a tick box
  const [nope, setNope] = useState(""); // a card that cannot be ticked (not linked) flashes red
  useEffect(() => { void fetchSocial().then((x) => setPlats(x.filter((p) => p.shown))); }, []);
  // (345) «تيك توك»: ticked → what his account allows (fresh from TikTok), and his choices. TikTok's rules: no default for
  // «مين يشوفه», comments/duet/stitch off until he turns them on, and the branded-content question.
  const ttLinked = !!plats.find((p) => p.key === "tiktok")?.linked;
  const [toTt, setToTt] = useState(false);
  const [tt, setTt] = useState<{ loading?: boolean; error?: string; c?: TtCreator | null }>({});
  const [ttPriv, setTtPriv] = useState("");
  const [ttCom, setTtCom] = useState(false), [ttDuet, setTtDuet] = useState(false), [ttStitch, setTtStitch] = useState(false);
  const [ttBrand, setTtBrand] = useState(false), [ttOwn, setTtOwn] = useState(false), [ttPaid, setTtPaid] = useState(false);
  useEffect(() => {
    if (!toTt || tt.c || tt.loading) return;
    setTt({ loading: true });
    fetch("/api/tiktok").then((r) => r.json()).then((d) => setTt({ c: d?.creator ?? null, error: d?.creator ? undefined : L(d?.error || "ما قدرنا نوصل لحساب تيك توك.") })).catch(() => setTt({ error: L("ما قدرنا نوصل لحساب تيك توك.") }));
  }, [toTt]); // eslint-disable-line react-hooks/exhaustive-deps
  const ttReadyToSend = !toTt || (!!tt.c && !!ttPriv && (!ttBrand || ttOwn || ttPaid) && !(ttPaid && ttPriv === "SELF_ONLY"));
  // where: «منشور» (a video goes as a reel) / «ستوري» / both
  const [where, setWhere] = useState<"feed" | "story" | "both">(story ? "story" : "feed");
  const igOn = !!s?.linked && toIg, fbOn = !!s?.fb && toFb; // (341) where it goes
  const asStory = igOn && where === "story";
  const [state, setState] = useState<{ st: "idle" | "sending" | "done" | "failed" | "scheduled"; msg?: string; link?: string | null }>({ st: "idle" });
  // (322) «متى ينشر؟»: now, or at a time he picks (by itself, or after his approval when it comes)
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const [okMode, setOkMode] = useState<"auto" | "ask">("auto");
  // (326) the box shows the clock of where he really is (from his internet address), not his computer's clock setting
  const [tz, setTz] = useState(DEFAULT_TZ);
  useEffect(() => { fetch("/api/instagram/publish?tz=1").then((r) => r.json()).then((d) => { if (typeof d?.tz === "string") setTz(d.tz); }).catch(() => null); }, []);
  const atMin = localInTz(Date.now() + 10 * 60_000, tz);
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
  const tagCap = igOn && nTags > MAX_TAGS; // (345) the 5-hashtag cap is Instagram's own
  if (!s?.ready && !s?.fb && !ttLinked) return null;
  if (!s) return null;
  if (!s.linked && !s.fb && !ttLinked && s.pick) return <a href="/app/brand" className="btn btn-outline w-fit gap-2 px-4 py-2 text-[14px]"><IgGlyph />{L("اختار حساب إنستغرام من «هويتي» عشان تنشر")}</a>;
  if (!s.linked && !s.fb && !ttLinked) return <a href="/app/brand#social" className="btn btn-outline w-fit gap-2 px-4 py-2 text-[14px]"><IgGlyph />{L("اربط حساباتك للنشر المباشر")}</a>;
  const poll = (ids: string[]) => {
    timer.current = setTimeout(async () => {
      const all = await Promise.all(ids.map((id) => fetch(`/api/instagram/publish?id=${id}`).then((r) => r.json()).catch(() => null)));
      const bad = all.find((d) => d?.status === "failed");
      if (all.every((d) => d?.status === "done" || d?.status === "failed")) setState(bad ? { st: "failed", msg: friendly(String(bad.error ?? "")) } : { st: "done", link: all[0]?.permalink });
      else poll(ids);
    }, 4000);
  };
  const send = async () => {
    setState({ st: "sending" });
    const later = when === "later" && at;
    const r = await fetch("/api/instagram/publish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId, caption, ai, kind: where, ig: igOn, fb: fbOn, ...(toTt ? { tt: { privacy: ttPriv, comment: ttCom, duet: ttDuet, stitch: ttStitch, brandOwn: ttBrand && ttOwn, brandPaid: ttBrand && ttPaid, agree: true } } : {}), ...(later ? { atLocal: at, ok: okMode } : {}) }) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !d.id) { setState({ st: "failed", msg: L(d.error || "تعذّر النشر.") }); return; }
    if (d.scheduled) {
      const m = `${L("✓ انجدول")}: ${at.replace("T", " ")} (${L("بتوقيت")} ${tzName(tz)})${okMode === "ask" ? ` · ${L("بيوصلك إشعار توافق عليه")}` : ""}`;
      setOpen(false);
      if (onScheduled) { onScheduled(m); return; }
      setState({ st: "scheduled", msg: m }); return;
    }
    // the box closes; a small note follows the send (and «حالة النشر» keeps all of them)
    setOpen(false);
    const ids = (Array.isArray(d.ids) ? d.ids : [d.id]).map(String);
    if (onSent) { onSent(ids); return; }
    poll(ids);
  };
  if (!open && state.st !== "idle") return <IgNote st={state.st} msg={state.msg} link={state.link} onClose={() => setState({ st: "idle" })} />;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn btn-gold w-fit gap-2 px-5 py-2.5"><IgGlyph />{s.fb ? " 📘" : ""}{ttLinked ? " 🎵" : ""}{L("انشر")} {s.linked && <span dir="ltr" className="text-[12px] opacity-80">@{s.username}</span>}</button>;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-4">
      <span className="flex items-center gap-2 text-[14px] font-bold text-navy-900">📤 {L("انشر")}</span>
      {/* (344) where: a small card per platform (icon, name, tick box). Linked ones tick; the rest turn red and say why */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-navy-900">{L("على وين؟")}</span>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {plats.map((p) => {
            const can = p.key === "instagram" ? !!s.linked : p.key === "facebook" ? !!s.fb : p.key === "tiktok" ? ttLinked : false;
            const on = p.key === "instagram" ? igOn : p.key === "facebook" ? fbOn : p.key === "tiktok" ? toTt : false;
            const red = nope === p.key;
            return (
              <button key={p.key} type="button" role="checkbox" aria-checked={on} aria-disabled={!can}
                onClick={() => { if (!can) { setNope(p.key); setTimeout(() => setNope((x) => (x === p.key ? "" : x)), 2200); return; } if (p.key === "instagram") setToIg(!toIg); else if (p.key === "tiktok") setToTt(!toTt); else setToFb(!toFb); }}
                className={`relative flex flex-col items-center gap-1 rounded-xl border px-1 pb-1.5 pt-2 text-center transition ${red ? "border-red-500 bg-red-50" : on ? "border-gold-500 bg-gold-500/10" : "border-line hover:border-navy-300"}`}>
                <span className={`absolute end-1 top-1 grid size-4 place-items-center rounded border text-[10px] leading-none ${red ? "border-red-500 text-red-600" : on ? "border-gold-600 bg-gold-500 text-navy-950" : "border-line bg-white"}`}>{red ? "✕" : on ? "✓" : ""}</span>
                <SocialIcon k={p.key} size={26} />
                <span className="text-[11px] font-semibold leading-tight text-navy-900">{L(p.name)}</span>
                <span className={`text-[9.5px] leading-tight ${red ? "font-bold text-red-600" : can ? "text-emerald-700" : "text-subtle"}`}>{red ? L("غير مربوط") : can ? "✓" : L("غير مربوط")}</span>
              </button>
            );
          })}
        </div>
        {nope && <p role="status" className="text-[12px] font-semibold text-red-700">{["instagram", "facebook", "tiktok"].includes(nope) ? L("هالحساب مش مربوط. اربطه من «هويتي» أول.") : L("هالمنصة لسا مش مربوطة، قريباً بتقدر تربطها.")} <a href="/app/brand#social" className="underline">{L("هويتي")}</a></p>}
      </div>
      {!asStory && <>
        <textarea data-novoice value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={6} disabled={writing} className="field" placeholder={writing ? L("شاهين يكتب الكابشن…") : L("اكتب الكابشن والهاشتاقات…")} />
        <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
          <button type="button" disabled={writing} onClick={write} className="btn btn-outline px-3 py-1.5 text-[13px] disabled:opacity-50">{writing ? L("يكتب…") : L("✨ اكتب لي كابشن ثاني (مجاناً)")}</button>
          <span className={nTags > MAX_TAGS ? "font-bold text-red-700" : "text-subtle"}>{L("الهاشتاقات")}: {nTags}/{MAX_TAGS}</span>
          <a href="/app/brand" className="text-navy-700 underline">{L("هاشتاقاتي الثابتة")}</a>
        </div>
        {tagCap && <p className="text-[12.5px] text-red-700">{L("إنستغرام يسمح بـ5 هاشتاقات بس بكل منشور. احذف الزايد قبل النشر.")}</p>}
        {capErr && <p className="text-[12.5px] text-red-700">{capErr}</p>}
      </>}
      {asStory && <p className="text-[12.5px] text-subtle">{L("الستوري تنزل بدون كابشن ولا هاشتاقات.")}</p>}
      {igOn && <><div className="flex flex-wrap items-center gap-2 text-[13.5px]">
        <span className="font-semibold text-navy-900">{L("إنستغرام: وين ينتشر؟")}</span>
        {([["feed", "منشور"], ["story", "ستوري"], ["both", "الاثنين"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={where === k} onClick={() => setWhere(k)} className="chip">{L(l)}</button>)}
      </div>
      <p className="text-[12px] text-subtle">{L("الفيديو ينزل ريلز. الستوري لحسابات الأعمال، وفي الكاروسيل تنزل أول صورة بس.")}</p></>}
      {toTt && <TtBox t={tt} priv={ttPriv} setPriv={setTtPriv} com={ttCom} setCom={setTtCom} duet={ttDuet} setDuet={setTtDuet} stitch={ttStitch} setStitch={setTtStitch} brand={ttBrand} setBrand={setTtBrand} own={ttOwn} setOwn={setTtOwn} paid={ttPaid} setPaid={setTtPaid} />}
      <div className="flex flex-wrap items-center gap-2 text-[13.5px]">
        <span className="font-semibold text-navy-900">{L("متى ينشر؟")}</span>
        <button type="button" aria-pressed={when === "now"} onClick={() => setWhen("now")} className="chip">{L("الحين")}</button>
        <button type="button" aria-pressed={when === "later"} onClick={() => { setWhen("later"); if (!at) setAt(atMin); }} className="chip">🗓️ {L("جدولة")}</button>
      </div>
      {when === "later" && <div className="flex flex-col gap-2 rounded-xl bg-tint p-3 text-[13.5px]">
        <div className="flex flex-wrap items-center gap-2"><input type="datetime-local" value={at} min={atMin} onChange={(e) => setAt(e.target.value)} className="field w-fit bg-white" aria-label={L("موعد النشر")} dir="ltr" />
          <span className="text-[12.5px] font-semibold text-navy-900">🕒 {L("بتوقيت")} {tzName(tz)}</span></div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={okMode === "auto"} onClick={() => setOkMode("auto")} className="chip">{L("ينشر لحاله بالموعد")}</button>
          <button type="button" aria-pressed={okMode === "ask"} onClick={() => setOkMode("ask")} className="chip">{L("بموافقتي: يوصلني إشعار")}</button>
        </div>
        <span className="text-[12px] text-subtle">{L("تقدر تلغيه أو تنشره بدري من «حالة النشر».")}</span>
      </div>}
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="size-4" checked={ai} onChange={(e) => setAi(e.target.checked)} />{L("أضف علامة «مصنوع بالذكاء الاصطناعي» (اختياري)")}</label>
      {state.st === "failed" && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{state.msg}</p>}
      {state.st === "done" ? <p role="status" className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-[14px] font-semibold text-emerald-800">✓ {L("انتشر على حسابك")} {state.link && <a href={state.link} target="_blank" rel="noreferrer" className="underline">{L("افتحه")}</a>}</p>
        : <button type="button" disabled={state.st === "sending" || writing || (!igOn && !fbOn && !toTt) || (!asStory && tagCap) || (when === "later" && !at) || !ttReadyToSend} onClick={send} className="btn btn-gold w-fit px-5 py-2.5 disabled:opacity-60">{state.st === "sending" ? L("جاري النشر… (الفيديو ياخذ دقايق)") : L("انشر الحين")}</button>}
    </div>
  );
}
type TtCreator = { name: string; username: string; avatar: string; privacy: string[]; commentOff: boolean; duetOff: boolean; stitchOff: boolean; maxSec: number };
const PRIV: Record<string, string> = { PUBLIC_TO_EVERYONE: "الكل", MUTUAL_FOLLOW_FRIENDS: "الأصدقاء", FOLLOWER_OF_CREATOR: "المتابعين", SELF_ONLY: "أنا بس (خاص)" };
type Set = (v: boolean) => void;
/** (345) TikTok's part of the box, as TikTok's content-sharing rules ask: his account, «مين يشوفه» (no default), the interactions,
 *  the branded-content question, and what he agrees to by pressing «انشر» */
function TtBox({ t, priv, setPriv, com, setCom, duet, setDuet, stitch, setStitch, brand, setBrand, own, setOwn, paid, setPaid }: { t: { loading?: boolean; error?: string; c?: TtCreator | null }; priv: string; setPriv: (v: string) => void; com: boolean; setCom: Set; duet: boolean; setDuet: Set; stitch: boolean; setStitch: Set; brand: boolean; setBrand: Set; own: boolean; setOwn: Set; paid: boolean; setPaid: Set }) {
  if (t.loading) return <p className="rounded-xl bg-tint px-3 py-2 text-[13px] text-subtle">🎵 {L("جاري قراءة حساب تيك توك…")}</p>;
  if (!t.c) return <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800">🎵 {t.error} <a href="/app/brand#social" className="underline">{L("هويتي")}</a></p>;
  const c = t.c;
  const box = (on: boolean, set: Set, label: string, off: boolean) => (
    <label className={`flex items-center gap-2 ${off ? "opacity-50" : "cursor-pointer"}`}><input type="checkbox" className="size-4" disabled={off} checked={on && !off} onChange={(e) => set(e.target.checked)} />{L(label)}{off && <span className="text-[11.5px] text-subtle">({L("مقفول من إعدادات حسابك")})</span>}</label>
  );
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line p-3 text-[13.5px]">
      <div className="flex items-center gap-2">
        {c.avatar ? <img src={c.avatar} alt="" width={28} height={28} className="size-7 rounded-full object-cover" /> /* eslint-disable-line @next/next/no-img-element */ : <SocialIcon k="tiktok" size={24} />}
        <span className="font-bold text-navy-900">{L("تيك توك")}: <span dir="auto">{c.name}</span></span>{c.username && <span dir="ltr" className="text-[12px] text-subtle">@{c.username}</span>}
      </div>
      <label className="flex flex-wrap items-center gap-2"><span className="font-semibold text-navy-900">{L("مين يشوفه؟")}</span>
        <select value={priv} onChange={(e) => setPriv(e.target.value)} className="field w-fit py-1.5">
          <option value="" disabled>{L("اختار…")}</option>
          {c.privacy.map((p) => <option key={p} value={p} disabled={paid && brand && p === "SELF_ONLY"}>{L(PRIV[p] ?? p)}</option>)}
        </select>
      </label>
      <div className="flex flex-col gap-1.5"><span className="font-semibold text-navy-900">{L("اسمح للناس:")}</span>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">{box(com, setCom, "يعلّقوا", c.commentOff)}{box(duet, setDuet, "يسوّوا Duet (فيديو بس)", c.duetOff)}{box(stitch, setStitch, "يسوّوا Stitch (فيديو بس)", c.stitchOff)}</div>
      </div>
      <div className="flex flex-col gap-1.5 rounded-lg bg-tint p-2.5">
        <label className="flex cursor-pointer items-center gap-2 font-semibold text-navy-900"><input type="checkbox" className="size-4" checked={brand} onChange={(e) => { setBrand(e.target.checked); if (!e.target.checked) { setOwn(false); setPaid(false); } }} />{L("هالمنشور ترويج لمنتج أو خدمة أو علامة تجارية")}</label>
        {brand && <div className="flex flex-col gap-1.5 ps-6">
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-4" checked={own} onChange={(e) => setOwn(e.target.checked)} />{L("علامتي التجارية (أروّج لشغلي)")}</label>
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="size-4" checked={paid} onChange={(e) => { setPaid(e.target.checked); if (e.target.checked && priv === "SELF_ONLY") setPriv(""); }} />{L("محتوى ممول (لجهة ثانية)")}</label>
          {!own && !paid ? <span className="text-[12px] font-semibold text-red-700">{L("اختار وحدة على الأقل.")}</span>
            : <span className="text-[12px] text-subtle">{paid ? L("بينكتب عليه «شراكة مدفوعة». المحتوى الممول ما يصير يكون «أنا بس».") : L("بينكتب عليه «محتوى ترويجي».")}</span>}
        </div>}
      </div>
      {c.maxSec > 0 && <span className="text-[12px] text-subtle">{L("أطول فيديو يسمح فيه حسابك")}: {Math.floor(c.maxSec / 60)}:{String(c.maxSec % 60).padStart(2, "0")} {L("دقيقة")}</span>}
      <p className="text-[12px] leading-6 text-subtle">{L("لما تضغط «انشر» يعني موافق على")} {paid && brand ? <><a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer" className="underline">{L("سياسة المحتوى الممول")}</a> {L("و")} </> : null}<a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer" className="underline">{L("تأكيد استخدام الموسيقى")}</a> {L("من تيك توك. المنشور ممكن ياخذ كم دقيقة لين يبين على حسابك.")}</p>
    </div>
  );
}
function friendly(e: string) {
  if (e === "NOT_LINKED") return L("انتهى ربط إنستغرام. اربطه مرة ثانية من صفحة الحساب.");
  if (e === "FB_NOT_LINKED" || e === "FB_NO_PAGE") return L("فيسبوك: ربط الصفحة انتهى أو ما في صلاحية نشر. اربطه من جديد من صفحة الإعلانات.");
  if (/aspect ratio|ratio/i.test(e)) return L("مقاس التصميم ما يقبله إنستغرام بالمنشورات (المسموح من 4:5 إلى 1.91:1). جرّب «انشره ستوري» أو صدّر بمقاس 4:5.");
  if (/limit/i.test(e)) return L("وصلت حد النشر من إنستغرام لهذا اليوم. جرّب بكرة.");
  return `${L("ما قدرنا ننشر")}: ${e}`;
}

/** the small Instagram button of a work card (home, «أعمالي», a tool's recent works): opens the publish box in a window */
export function IgCardButton({ jobId, story = false, className }: { jobId: string; story?: boolean; className?: string }) {
  const [s] = useIgLink();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<{ st: "sending" | "done" | "failed" | "scheduled"; msg?: string; link?: string | null } | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const follow = (ids: string[]) => {
    setOpen(false); setSent({ st: "sending" });
    const tick = () => { t.current = setTimeout(async () => {
      const all = await Promise.all(ids.map((id) => fetch(`/api/instagram/publish?id=${id}`).then((r) => r.json()).catch(() => null)));
      const bad = all.find((d) => d?.status === "failed");
      if (all.every((d) => d?.status === "done" || d?.status === "failed")) setSent(bad ? { st: "failed", msg: friendly(String(bad.error ?? "")) } : { st: "done", link: all[0]?.permalink });
      else tick();
    }, 4000); };
    tick();
  };
  const [ttOk, setTtOk] = useState(false); // (345) TikTok linked
  useEffect(() => { void fetchSocial().then((x) => setTtOk(!!x.find((p) => p.key === "tiktok" && p.shown && p.linked))); }, []);
  if (!s?.ready && !s?.fb && !ttOk) return null;
  return <>
    {sent && <div className="fixed bottom-5 start-5 z-[80] max-w-[92vw]"><IgNote st={sent.st} msg={sent.msg} link={sent.link} onClose={() => setSent(null)} /></div>}
    <button type="button" aria-label={L("انشر")} title={L("انشر")} onClick={() => (s?.linked || s?.fb || ttOk ? setOpen(true) : (window.location.href = "/app/brand#social"))} className={className ?? "btn min-h-[42px] gap-1.5 border border-line px-3 py-2 text-[13px] text-navy-900"}><IgGlyph size={17} />{L("انشر")}</button>
    {open && <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] grid place-items-center bg-black/55 p-4" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="card relative max-h-[90dvh] w-full max-w-lg overflow-auto p-4">
        <button type="button" aria-label={L("إغلاق")} onClick={() => setOpen(false)} className="absolute end-3 top-3 text-[18px] text-subtle">✕</button>
        <IgPublish jobId={jobId} story={story} startOpen onSent={follow} onScheduled={(m) => { setOpen(false); setSent({ st: "scheduled", msg: m }); }} />
      </div>
    </div>}
  </>;
}

/** the small note after «انشر الحين»: sending… → published (open it) / not published (why), with «تم» and a way to «حالة النشر» */
function IgNote({ st, msg, link, onClose }: { st: string; msg?: string; link?: string | null; onClose: () => void }) {
  return (
    <div role="status" className={`flex flex-wrap items-center gap-2 rounded-full border px-4 py-2 text-[13.5px] font-semibold ${st === "done" ? "border-emerald-600/30 bg-emerald-50 text-emerald-800" : st === "failed" ? "border-red-300 bg-red-50 text-red-800" : "border-line bg-tint text-navy-900"}`}>
      {st === "sending" && <span className="size-3.5 animate-spin rounded-full border-2 border-navy-700/30 border-t-navy-700" />}
      <IgGlyph size={15} />
      <span>{st === "sending" ? L("جاري النشر…") : st === "done" ? L("✓ تم النشر") : msg}</span>
      {st === "done" && link && <a href={link} target="_blank" rel="noreferrer" className="underline">{L("افتحه")}</a>}
      <a href="/app/published" className="text-navy-700 underline">{L("حالة النشر")}</a>
      {st !== "sending" && <button type="button" onClick={onClose} className="rounded-full bg-white/70 px-2.5 py-0.5 text-[12.5px]">{L("تم")}</button>}
    </div>
  );
}
