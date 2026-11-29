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

// ---------- saving files to the phone ----------
const blobToDataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const kindOf = (mime: string, name: string): "image" | "video" | "file" =>
  /^image\//.test(mime) || /\.(png|jpe?g|webp|gif)$/i.test(name) ? "image" : /^video\//.test(mime) || /\.(mp4|mov|webm|m4v)$/i.test(name) ? "video" : "file";

/** the app's own album in the phone's gallery */
async function albumId(): Promise<string> {
  const find = async () => ((await call<{ albums?: { identifier: string; name: string }[] }>("Media", "getAlbums")).albums ?? []).find((a) => a.name === "Shaheen")?.identifier;
  let id = await find();
  if (!id) { try { await call("Media", "createAlbum", { name: "Shaheen" }); } catch { /* already there */ } id = await find(); }
  if (!id) throw new Error("album");
  return id;
}

const toast = (text: string) => { try { window.dispatchEvent(new CustomEvent("sh-toast", { detail: text })); } catch { /* ignore */ } };

/**
 * Inside the app a normal browser download does nothing useful (a black page). Pictures and videos go to the gallery (album «Shaheen»);
 * any other file (PDF, ZIP, PowerPoint) opens the phone's share sheet so it can be saved anywhere.
 * Returns true when the app took care of it (done or failed, the customer is told), false when this is not the app (the caller downloads as usual).
 */
export async function saveToDevice(src: string | Blob, name: string): Promise<boolean> {
  if (!isApp()) return false;
  try {
    const blob = typeof src === "string" ? null : src;
    const mime = blob?.type ?? "";
    const kind = kindOf(mime, name);
    const base = name.replace(/\.[a-z0-9]+$/i, "");
    if (kind === "image" || kind === "video") {
      const path = typeof src === "string" && !src.startsWith("blob:") ? src : await blobToDataUrl(blob ?? (await (await fetch(src as string)).blob()));
      await call("Media", kind === "image" ? "savePhoto" : "saveVideo", { path, albumIdentifier: await albumId(), fileName: base });
      toast("saved");
    } else {
      const b = blob ?? (await (await fetch(src as string)).blob());
      const data = (await blobToDataUrl(b)).split(",")[1] ?? "";
      const w = await call<{ uri: string }>("Filesystem", "writeFile", { path: name, data, directory: "CACHE", recursive: true });
      await call("Share", "share", { files: [w.uri], title: name });
    }
  } catch { toast("failed"); }
  return true;
}
