"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { L } from "@/lib/i18n/ui";
import { biometricVerify, isApp } from "@/lib/native";

export const LOCK_KEY = "sh_lock";
const readOn = () => { try { return localStorage.getItem(LOCK_KEY) === "1"; } catch { return false; } };

/** «قفل التطبيق»: inside the installed app only, when the customer turned it on in his settings, the app asks for the fingerprint / face when it opens and when he comes back to it after a while. */
export function AppLock() {
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    setBusy(true);
    const ok = await biometricVerify(L("افتح شاهين"));
    setBusy(false);
    if (ok) setLocked(false);
  }, []);

  useEffect(() => {
    if (!isApp() || !readOn()) return;
    setLocked(true);
    void unlock();
    const onVis = () => {
      if (document.visibilityState === "hidden") { left.current = Date.now(); return; }
      if (readOn() && left.current && Date.now() - left.current > 30_000) { setLocked(true); void unlock(); }
      left.current = null;
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [unlock]);

  if (!locked) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={L("قفل التطبيق")} className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-6 bg-[#0A1E36] p-6 text-center text-white">
      <div className="text-[28px] font-bold">{L("شاهين")}</div>
      <p className="max-w-xs text-[15px] leading-7 text-white/80">{L("التطبيق مقفل. افتحه بالبصمة أو الوجه.")}</p>
      <button type="button" disabled={busy} onClick={unlock} className="rounded-2xl bg-[#C9A45C] px-8 py-3 text-[16px] font-bold text-[#0A1E36] disabled:opacity-60">{L("فتح")}</button>
    </div>
  );
}
