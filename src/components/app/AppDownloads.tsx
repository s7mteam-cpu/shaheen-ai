"use client";
import { useEffect, useState } from "react";
import { L } from "@/lib/i18n/ui";
import { isApp, saveToDevice } from "@/lib/native";

/** Inside the installed app only: every «تحميل» link saves to the phone (gallery for pictures and videos, share sheet for other files) instead of opening a black page. */
export function AppDownloads() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!isApp()) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[download]") as HTMLAnchorElement | null;
      if (!a || !a.href) return;
      e.preventDefault(); e.stopPropagation();
      const raw = a.getAttribute("download") || "";
      const fromUrl = decodeURIComponent(new URL(a.href, location.href).pathname.split("/").pop() || "");
      void saveToDevice(a.href, raw && raw !== "download" ? raw : fromUrl || "shaheen");
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onToast = (e: Event) => { setMsg(String((e as CustomEvent).detail)); clearTimeout(timer); timer = setTimeout(() => setMsg(null), 3500); };
    document.addEventListener("click", onClick, true);
    window.addEventListener("sh-toast", onToast);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("sh-toast", onToast); clearTimeout(timer); };
  }, []);
  if (!msg) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-24 z-[900] mx-auto max-w-sm rounded-2xl bg-[#0A1E36] px-5 py-3 text-center text-[14px] font-semibold text-white shadow-lg">
      {msg === "saved" ? L("تم الحفظ بمعرض الصور (ألبوم شاهين).") : L("ما قدرنا نحفظ الملف. جرّب مرة ثانية.")}
    </div>
  );
}
