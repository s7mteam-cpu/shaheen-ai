"use client";
// The Android app (Capacitor) loads this website inside a native shell. These helpers talk to the phone's own features
// and do nothing in an ordinary browser, so the website works the same everywhere.
type Bridge = { isNativePlatform?: () => boolean; nativePromise?: (plugin: string, method: string, options?: unknown) => Promise<unknown> };
const bridge = (): Bridge | null => (typeof window === "undefined" ? null : ((window as unknown as { Capacitor?: Bridge }).Capacitor ?? null));

/** true only inside the installed app */
export const isApp = () => !!bridge()?.isNativePlatform?.();

const call = async <T = unknown>(plugin: string, method: string, options?: unknown): Promise<T> => {
  const b = bridge();
  if (!b?.nativePromise) throw new Error("not in the app");
  return (await b.nativePromise(plugin, method, options)) as T;
};

/** does this phone have a fingerprint / face / screen lock to check against? */
export async function biometricAvailable(): Promise<boolean> {
  if (!isApp()) return false;
  try { return !!(await call<{ isAvailable?: boolean }>("NativeBiometric", "isAvailable", { useFallback: true })).isAvailable; } catch { return false; }
}

/** asks the phone to check the owner (fingerprint, face, or the phone's own PIN); true only when it passed */
export async function biometricVerify(reason: string): Promise<boolean> {
  if (!isApp()) return false;
  try { await call("NativeBiometric", "verifyIdentity", { reason, title: reason, useFallback: true }); return true; } catch { return false; }
}
