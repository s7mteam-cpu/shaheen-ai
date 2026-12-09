import "server-only";
import { noteUsage } from "@/lib/server/usageCtx";
import { modelFor } from "@/lib/server/models";
import { geminiFetch } from "@/lib/server/gemGate";

const API = "https://generativelanguage.googleapis.com/v1beta";
const key = () => process.env.GEMINI_API_KEY ?? "";

type Part = { text?: string; inlineData?: { mimeType: string; data: string } };
type Content = { role: "user" | "model"; parts: Part[] };

async function post<T>(path: string, body: unknown): Promise<T> {
  // text and pictures (generateContent) go through «مصدر Gemini» (AI Studio)
  const gc = /^models\/([^/:]+):generateContent$/.exec(path);
  const res = gc ? (await geminiFetch(gc[1], JSON.stringify(body))).res : await fetch(`${API}/${path}`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key() }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`google ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

async function toInline(url: string): Promise<Part> {
  const r = await fetch(url);
  const buf = Buffer.from(await r.arrayBuffer());
  return { inlineData: { mimeType: r.headers.get("content-type") || "image/png", data: buf.toString("base64") } };
}

type GenResp = { candidates?: { content?: { parts?: Part[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } };

/** Text / chat with Gemini. */
export async function geminiText(model: string, system: string, contents: Content[], maxTokens = 1200) {
  model = await modelFor(model);
  const r = await post<GenResp>(`models/${model}:generateContent`, {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    // Models "think" before answering and that thinking eats the reply's token budget → keep it short for chat/copy answers
    generationConfig: /gemini-2\.5-flash/i.test(model)
      ? { maxOutputTokens: maxTokens, thinkingConfig: { thinkingBudget: 0 } }
      : { maxOutputTokens: maxTokens + 4096, thinkingConfig: { thinkingLevel: "low" } },
  });
  const text = (r.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
  if (!text) throw new Error(`google: empty reply (${model})`);
  const u = r.usageMetadata; // «تكلفة كل طلب»: the writer's tokens (thinking is billed as output)
  if (u) noteUsage({ provider: "google", model, source: "نص Google", input: u.promptTokenCount, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) });
  return text;
}

/** Nano Banana image generation / editing. Returns image bytes. */
export async function geminiImage(model: string, prompt: string, imageUrls: string[], aspect: string) {
  model = await modelFor(model);
  const parts: Part[] = [{ text: prompt }, ...(await Promise.all(imageUrls.map(toInline)))];
  const r = await post<GenResp>(`models/${model}:generateContent`, {
    contents: [{ role: "user", parts }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } },
  });
  const img = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!img) throw new Error("google: no image returned");
  noteUsage({ provider: "google", model, source: "صور Google", units: 1 });
  return { bytes: Buffer.from(img.data, "base64"), type: img.mimeType };
}

/** Gemini text-to-speech → WAV bytes. */
export async function geminiSpeech(model: string, text: string, voiceName: string) {
  model = await modelFor(model);
  noteUsage({ provider: "google", model, source: "صوت Google", units: text.length });
  const r = await post<GenResp>(`models/${model}:generateContent`, {
    contents: [{ role: "user", parts: [{ text }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
  });
  const audio = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!audio) throw new Error("google: no audio returned");
  return pcmToWav(Buffer.from(audio.data, "base64"), 24000);
}

/** (306) Gemini TTS for narration: the delivery (dialect, tone) goes in «style», the text is read word for word. Returns WAV.
 *  3.8 models: speech_metadata.style + voice_config.voice, WAV by default. Older models: the direction as a short preamble + prebuilt voice, PCM. One retry (the model sometimes answers text instead of audio). */
export async function geminiTts(model: string, text: string, voice: string, style: string) {
  model = await modelFor(model);
  noteUsage({ provider: "google", model, source: "صوت Gemini", units: text.length });
  const v38 = /^gemini-3\.8/.test(model);
  const body = v38
    ? { contents: [{ role: "user", parts: [{ text, speechMetadata: { style } }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice } } } }
    : { contents: [{ role: "user", parts: [{ text: `${style}\n\nTRANSCRIPT (read exactly this, nothing else):\n${text}` }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } };
  let last: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await post<GenResp>(`models/${model}:generateContent`, body);
      const audio = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
      if (!audio) throw new Error("google: no audio returned");
      const buf = Buffer.from(audio.data, "base64");
      return buf.length > 4 && buf.toString("ascii", 0, 4) === "RIFF" ? buf : pcmToWav(buf, 24000);
    } catch (e) { last = e; }
  }
  throw last;
}

function pcmToWav(pcm: Buffer, rate: number) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Start a Veo video. Returns the operation name (we poll it). */
export async function veoStart(model: string, prompt: string, imageUrl: string | undefined, aspect: string, seconds: number) {
  model = await modelFor(model);
  noteUsage({ provider: "google", model, source: "فيديو Google", units: Math.max(1, Math.round(seconds)) });
  const instance: Record<string, unknown> = { prompt };
  if (imageUrl) {
    const p = await toInline(imageUrl);
    instance.image = { bytesBase64Encoded: p.inlineData!.data, mimeType: p.inlineData!.mimeType };
  }
  const r = await post<{ name: string }>(`models/${model}:predictLongRunning`, {
    instances: [instance],
    parameters: { aspectRatio: aspect === "1:1" ? "16:9" : aspect, durationSeconds: seconds >= 8 ? 8 : seconds },
  });
  return r.name;
}

/** Check a Veo operation. Returns null while running, a downloadable URL when done. */
export async function veoCheck(operation: string): Promise<{ url: string } | null> {
  const res = await fetch(`${API}/${operation}`, { headers: { "x-goog-api-key": key() } });
  if (!res.ok) throw new Error(`google ${res.status}`);
  const op = (await res.json()) as { done?: boolean; error?: { message: string }; response?: { generateVideoResponse?: { generatedSamples?: { video?: { uri?: string } }[] } } };
  if (!op.done) return null;
  if (op.error) throw new Error(op.error.message);
  const uri = op.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
  if (!uri) throw new Error("google: no video");
  return { url: `${uri}${uri.includes("?") ? "&" : "?"}key=${key()}` };
}

/** Find the first video item ({uri} or {data}) anywhere in an Interactions API response. */
function findVideo(o: unknown): { uri?: string; data?: string } | null {
  if (!o || typeof o !== "object") return null;
  const r = o as Record<string, unknown>;
  if (r.type === "video" && (typeof r.uri === "string" || typeof r.data === "string")) return { uri: r.uri as string | undefined, data: r.data as string | undefined };
  for (const v of Object.values(r)) {
    const f = Array.isArray(v) ? v.map(findVideo).find(Boolean) : findVideo(v);
    if (f) return f;
  }
  return null;
}

/**
 * Start a Gemini Omni video from a first-frame image (Interactions API, URI delivery).
 * Returns either the finished video bytes (when the model answers inline) or a file id to poll.
 */
export async function omniStart(model: string, prompt: string, imageUrl: string, aspect: "9:16" | "16:9", seconds: number, resolution = "1080p") {
  model = await modelFor(model);
  noteUsage({ provider: "google", model, source: "فيديو Google", units: Math.max(1, Math.round(seconds)) });
  const img = await toInline(imageUrl);
  const r = await post<Record<string, unknown>>("interactions", {
    model,
    input: [
      { type: "image", data: img.inlineData!.data, mime_type: img.inlineData!.mimeType },
      { type: "text", text: prompt },
    ],
    response_format: { type: "video", delivery: "uri", aspect_ratio: aspect, duration: `${Math.min(15, Math.max(3, Math.round(seconds)))}s`, resolution },
  });
  const v = findVideo(r);
  if (v?.data) return { bytes: Buffer.from(v.data, "base64") };
  if (!v?.uri) throw new Error(`google: no video in response (${String((r as { status?: string }).status ?? "")})`);
  const id = v.uri.split("?")[0].replace(/:download$/, "").split("/").filter(Boolean).pop()!;
  return { fileId: id };
}

/** Poll an Omni video file. null while processing; a download URL when ready. */
export async function omniCheck(fileId: string): Promise<{ url: string } | null> {
  const res = await fetch(`${API}/files/${fileId}`, { headers: { "x-goog-api-key": key() } });
  if (!res.ok) throw new Error(`google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const f = (await res.json()) as { state?: string; error?: { message?: string } };
  if (f.state === "FAILED") throw new Error(f.error?.message || "google: video failed");
  if (f.state !== "ACTIVE") return null;
  return { url: `${API}/files/${fileId}:download?alt=media&key=${key()}` };
}
