"use client";
import { L } from "@/lib/i18n/ui";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type MyClip = { path: string; url: string; note: string; seconds: number };

/** «مقاطعك»: up to 3 of his own short clips (MP4/MOV/WEBM, 60 s max), uploaded straight to his own folder; each with a short note of what it is and when it shows */
export function MyClipsPicker({ clips, onChange, hint }: { clips: MyClip[]; onChange: (c: MyClip[]) => void; hint: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function add(file: File | undefined) {
    if (!file || clips.length >= 3) return;
    setErr(""); setBusy(true);
    try {
      if (!/^video\/(mp4|quicktime|webm)$/.test(file.type)) throw new Error(L("المقطع لازم يكون فيديو MP4 أو MOV أو WEBM."));
      const url = URL.createObjectURL(file);
      const secs = await new Promise<number>((ok) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => ok(v.duration || 0); v.onerror = () => ok(0); v.src = url; });
      if (secs > 0 && secs < 1) throw new Error(L("المقطع قصير جداً (أقل من ثانية)."));
      const r = await fetch("/api/uploads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "video", type: file.type, size: file.size, name: file.name }) });
      const d = await r.json();
      if (!r.ok) throw new Error(L(d.error));
      const { error } = await createClient().storage.from("uploads").uploadToSignedUrl(d.path, d.token, file);
      if (error) throw new Error(L("تعذّر رفع المقطع."));
      onChange([...clips, { path: d.path, url, note: "", seconds: secs }].slice(0, 3));
    } catch (e) { setErr(e instanceof Error ? e.message : L("تعذّر رفع المقطع.")); }
    finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="font-semibold">{L("مقاطعك داخل الفيديو 🎞️")} <span className="text-[13px] font-normal text-subtle">{L("(اختياري، حتى 3 مقاطع، كل واحد لحد دقيقة)")}</span></span>
      {clips.map((m, i) => (
        <div key={m.path} className="flex items-center gap-3 rounded-xl border border-line bg-white p-2">
          <video src={m.url} muted playsInline className="h-14 w-14 rounded-lg bg-black object-cover" />
          <input value={m.note} maxLength={80} onChange={(e) => { const v = e.target.value; onChange(clips.map((x, k) => (k === i ? { ...x, note: v } : x))); }} className="field min-w-0 flex-1" placeholder={L("شنو هالمقطع؟ مثال: منتجي من قريب")} />
          <button type="button" onClick={() => onChange(clips.filter((_, k) => k !== i))} className="px-2 text-[13px] font-semibold text-red-700">{L("حذف")}</button>
        </div>
      ))}
      {clips.length < 3 && <label className={`inline-flex cursor-pointer items-center gap-2 self-start rounded-xl border border-dashed border-line bg-tint px-4 py-2.5 text-[14px] font-semibold text-navy-900 ${busy ? "pointer-events-none opacity-60" : ""}`}>{busy ? L("جارٍ الرفع…") : `➕ ${L("أضف مقطع فيديو")}`}<input type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" disabled={busy} onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} /></label>}
      {err && <span className="text-[13px] text-red-700">{err}</span>}
      <span className="text-[12px] text-subtle">{L(hint)}</span>
    </div>
  );
}
