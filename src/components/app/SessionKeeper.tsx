"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Android app only. Android's WebView writes cookies to disk late, so a login can vanish when the app is swiped away.
 *  «save» (inside the app) keeps a second copy of the session in the app's own storage; «restore» (welcome / login screens)
 *  puts it back and goes in. Signing out erases the copy, and so does unticking «الإبقاء على تسجيل الدخول». */
export const SESSION_BACKUP_KEY = "shaheen_session_backup";

function inAndroidApp() {
  try {
    const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } };
    return !!(w.Capacitor?.isNativePlatform?.() || w.Capacitor?.getPlatform?.() === "android" || /Android.*; wv\)/.test(navigator.userAgent));
  } catch { return false; }
}
const wantsRemember = () => !/(?:^|;\s*)shaheen_remember=0/.test(document.cookie);
const clear = () => { try { localStorage.removeItem(SESSION_BACKUP_KEY); } catch { /* storage blocked */ } };

export function SessionKeeper({ mode }: { mode: "save" | "restore" }) {
  useEffect(() => {
    if (!inAndroidApp()) return;
    const sb = createClient();
    if (mode === "save") {
      const save = (s: { access_token: string; refresh_token: string } | null) => {
        try {
          if (s && wantsRemember()) localStorage.setItem(SESSION_BACKUP_KEY, JSON.stringify({ a: s.access_token, r: s.refresh_token }));
          else if (!s) clear();
        } catch { /* storage blocked */ }
      };
      sb.auth.getSession().then(({ data }) => save(data.session));
      const { data: sub } = sb.auth.onAuthStateChange((ev, s) => { if (ev === "SIGNED_OUT") clear(); else save(s); });
      return () => sub.subscription.unsubscribe();
    }
    let raw: string | null = null;
    try { raw = localStorage.getItem(SESSION_BACKUP_KEY); } catch { /* storage blocked */ }
    if (!raw) return;
    (async () => {
      try {
        const { a, r } = JSON.parse(raw as string) as { a: string; r: string };
        const { data, error } = await sb.auth.setSession({ access_token: a, refresh_token: r });
        if (error || !data.session) { clear(); return; }
        location.replace("/app");
      } catch { clear(); }
    })();
  }, [mode]);
  return null;
}
