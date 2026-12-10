"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { L } from "@/lib/i18n/ui";

/** (322) on «حالة النشر»: a scheduled or waiting send can go now («انشر الحين») or be cancelled («إلغاء») */
export function IgScheduleActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const act = async (action: "approve" | "cancel") => {
    setBusy(true); setErr("");
    const r = await fetch("/api/instagram/publish", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r?.ok) { setErr(L(d.error || "صار خطأ، جرّب مرة ثانية.")); return; }
    router.refresh();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => act("approve")} className="btn btn-gold px-4 py-2 text-[13px] disabled:opacity-60">{L("انشر الحين")}</button>
      <button type="button" disabled={busy} onClick={() => act("cancel")} className="btn btn-outline px-4 py-2 text-[13px] disabled:opacity-60">{L("إلغاء")}</button>
      {err && <span role="alert" className="text-[12.5px] text-red-700">{err}</span>}
    </div>
  );
}
