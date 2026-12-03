import https from "node:https";
import { Readable } from "node:stream";
/** fetch() that waits as long as the signal allows for the first answer: Node's built-in fetch gives up after 5 minutes without response headers (UND_ERR_HEADERS_TIMEOUT), and the strong model may think longer than that before it sends the first byte. */
function slowFetch(url, { method = "POST", headers = {}, body, signal }) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers: { ...headers, "content-length": Buffer.byteLength(body ?? "") } }, (r) => {
      const h = new Headers(); for (const [k, v] of Object.entries(r.headers)) if (v != null) h.set(k, Array.isArray(v) ? v.join(", ") : String(v));
      resolve(new Response([204, 205, 304].includes(r.statusCode) ? null : Readable.toWeb(r), { status: r.statusCode, headers: h }));
    });
    req.on("error", reject);
    if (signal) { const stop = () => req.destroy(signal.reason instanceof Error ? signal.reason : new Error("timeout")); signal.aborted ? stop() : signal.addEventListener("abort", stop, { once: true }); }
    req.end(body);
  });
}
// Gemini requests go through AI Studio (prepaid credit, GEMINI_API_KEY).
const STUDIO = "https://generativelanguage.googleapis.com/v1beta";

/** One Gemini request. Returns { res, via }: `res` is the fetch Response (ok or not). `body` is the JSON string. */
export async function geminiFetch({ model, method = "generateContent", sse = false, body, timeout = 240_000, studioKey }) {
  const key = studioKey || process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY غير موجود بإعدادات Railway. أضفه هناك ثم أعد النشر.");
  const res = await slowFetch(`${STUDIO}/models/${encodeURIComponent(model)}:${method}${sse ? "?alt=sse" : ""}`, { method: "POST", signal: AbortSignal.timeout(timeout), headers: { "x-goog-api-key": key, "content-type": "application/json" }, body });
  return { res, via: "studio" };
}
