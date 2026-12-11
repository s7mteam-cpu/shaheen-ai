"use client";
import { useEffect, useState } from "react";
import { L } from "@/lib/i18n/ui";

/**
 * (341) «حساباتي على وسائل التواصل» (هويتي): one card per platform, side by side, with its icon and «اربط».
 * The icons are the platforms' own files, put in public/brand/social/<key>.png (downloaded from each platform's brand page);
 * until a file is there, a plain emoji stands in. Platforms not built yet say «قريباً».
 */
type Item = { key: string; name: string; shown: boolean; soon: boolean; linked: boolean; pick: boolean; label: string | null };
const EMOJI: Record<string, string> = { instagram: "📸", facebook: "📘", tiktok: "🎵", snapchat: "👻", youtube: "▶️", x: "✖️", whatsapp: "💬" };

function Icon({ k }: { k: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span aria-hidden className="text-[30px] leading-none">{EMOJI[k] ?? "🔗"}</span>;
  return <img src={`/brand/social/${k}.png`} alt="" width={40} height={40} className="size-10 object-contain" onError={() => setBad(true)} />; // eslint-disable-line @next/next/no-img-element
}

// (344) one request per page: هويتي's cards and the «انشر» box share it
let cache: Promise<Item[]> | null = null;
export const fetchSocial = (fresh = false) => {
  if (!cache || fresh) cache = fetch("/api/social").then((r) => r.json()).then((d) => (Array.isArray(d?.items) ? d.items as Item[] : [])).catch(() => []);
  return cache;
};
export type SocialItem = Item;
export function SocialIcon({ k, size = 40 }: { k: string; size?: number }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span aria-hidden style={{ fontSize: size * 0.75, lineHeight: 1 }}>{EMOJI[k] ?? "🔗"}</span>;
  return <img src={`/brand/social/${k}.png`} alt="" width={size} height={size} style={{ width: size, height: size }} className="object-contain" onError={() => setBad(true)} />; // eslint-disable-line @next/next/no-img-element
}

export function SocialLinks() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = () => fetchSocial(true).then(setItems);
  useEffect(() => { void load(); }, []);
  const unlink = async (k: string) => {
    if (!window.confirm(L(k === "instagram" ? "تفك ربط حساب إنستغرام؟" : k === "tiktok" ? "تفك ربط تيك توك؟" : "تفك ربط فيسبوك؟"))) return;
    setBusy(k);
    if (k === "instagram") await fetch("/api/instagram", { method: "DELETE" }).catch(() => null);
    else if (k === "tiktok") await fetch("/api/tiktok", { method: "DELETE" }).catch(() => null);
    else await fetch("/api/ads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "unlink" }) }).catch(() => null);
    setBusy(""); void load();
  };
  // (345) back from TikTok's login page
  const [ttMsg, setTtMsg] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tt");
    const m: Record<string, string> = { ok: "✓ انربط تيك توك.", cancel: "لغيت ربط تيك توك.", scope: "لازم توافق على إذن النشر عشان نقدر ننشر على تيك توك. جرّب مرة ثانية.", fail: "ما زبط ربط تيك توك. جرّب مرة ثانية.", bad: "انتهت صلاحية الطلب. جرّب مرة ثانية.", off: "تيك توك مو متاح حالياً." };
    if (q && m[q]) setTtMsg(m[q]);
  }, []);
  const list = (items ?? []).filter((x) => x.shown);
  if (items && !list.length) return null;
  return (
    <section id="social" className="card flex flex-col gap-3 p-6">
      <h2 className="text-[18px] font-bold text-navy-900">🔗 {L("حساباتي على وسائل التواصل")}</h2>
      <p className="text-[13.5px] text-muted">{L("اربط حساباتك مرة وحدة، وبعدها تنشر أي تصميم أو فيديو عليها من زر «انشر».")}</p>
      {ttMsg && <p className={`rounded-xl px-3 py-2 text-[13px] ${ttMsg.startsWith("✓") ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>{L(ttMsg)}</p>}
      {!items ? <p className="text-[13px] text-subtle">{L("جاري التحميل…")}</p> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {list.map((x) => (
            <div key={x.key} className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center ${x.linked ? "border-emerald-600/40 bg-emerald-50/40" : "border-line"} `}>
              <Icon k={x.key} />
              <b className="text-[14px] text-navy-900">{L(x.name)}</b>
              <span dir="auto" className="min-h-[18px] truncate text-[12px] text-subtle">{x.linked ? `✓ ${x.label ?? L("مربوط")}` : x.pick ? L("خطوة أخيرة") : L("غير مربوط")}</span>
              {x.soon ? <span className="rounded-full bg-tint px-3 py-1.5 text-[12.5px] font-bold text-subtle">{L("قريباً")}</span>
                : x.linked ? <button type="button" disabled={busy === x.key} onClick={() => unlink(x.key)} className="btn btn-outline w-full px-3 py-1.5 text-[12.5px] disabled:opacity-60">{L("فك الربط")}</button>
                : x.pick ? <a href={x.key === "instagram" ? "#instagram" : "/app/ads"} className="btn btn-gold w-full px-3 py-1.5 text-[12.5px]">{x.key === "instagram" ? L("اختار حسابك") : L("اختار صفحتك")}</a>
                : <a href={x.key === "instagram" ? "/api/instagram/connect?next=%2Fapp%2Fbrand" : x.key === "tiktok" ? "/api/tiktok/connect?next=%2Fapp%2Fbrand" : "/api/ads/connect"} className="btn btn-gold w-full px-3 py-1.5 text-[12.5px]">{L("اربط")}</a>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
