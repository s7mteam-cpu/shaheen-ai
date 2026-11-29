"use client";
import { useEffect, useState } from "react";
import { L } from "@/lib/i18n/ui";
import { biometricAvailable, biometricVerify, isApp } from "@/lib/native";
import { LOCK_KEY } from "@/components/app/AppLock";

/** the switch in «الإعدادات»: shown only inside the installed app, on a phone that has a fingerprint / face / lock screen */
export function AppLockToggle() {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!isApp()) return;
    void biometricAvailable().then(setOk);
    try { setOn(localStorage.getItem(LOCK_KEY) === "1"); } catch { /* private mode */ }
  }, []);
  if (!ok) return null;
  async function flip() {
    if (!(await biometricVerify(L("تأكيد هويتك")))) return;
    const next = !on;
    try { localStorage.setItem(LOCK_KEY, next ? "1" : "0"); } catch { return; }
    setOn(next);
  }
  return (
    <div className="card flex items-center justify-between gap-4 p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold">{L("قفل التطبيق")}</h2>
        <p className="text-[14px] leading-6 text-subtle">{L("يطلب البصمة أو الوجه كل ما فتحت التطبيق.")}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} onClick={flip} className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? "bg-[#0A1E36]" : "bg-line"}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "end-1" : "start-1"}`} />
      </button>
    </div>
  );
}
