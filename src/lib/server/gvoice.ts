import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ARAB_DIALECTS } from "@/lib/countries";
import { geminiTts } from "@/lib/providers/google";
import type { VoiceItem } from "@/lib/voiceMatch";
import type { VoiceSettings } from "@/lib/providers/elevenlabs";

/**
 * (306) «محرك الصوت»: Gemini TTS reads every narration; ElevenLabs stays as the automatic backup.
 * Admin → الأصوات → «محرك الصوت» saves { engine, model, map } in site_content "voice_engine":
 *   engine "gemini" | "elevenlabs"; model e.g. gemini-3.8-flash-tts; map = registered voice id → Gemini voice name.
 * The customer's choices stay as before: the dialect and the voice type pick a registered voice, the tone comes as settings.
 */
export type VoiceEngine = { engine: "gemini" | "elevenlabs"; model: string; map: Record<string, string> };
export const GEMINI_TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview"];
export const GEMINI_VOICES: [string, string, "m" | "f"][] = [
  ["Charon", "واضح ومعلوماتي", "m"], ["Puck", "حيوي ومتفائل", "m"], ["Orus", "ثابت وواثق", "m"], ["Fenrir", "متحمس", "m"], ["Iapetus", "صافي", "m"], ["Algenib", "خشن", "m"],
  ["Rasalgethi", "معلوماتي", "m"], ["Alnilam", "حازم", "m"], ["Schedar", "متزن", "m"], ["Achird", "ودود", "m"], ["Zubenelgenubi", "عفوي", "m"], ["Sadachbia", "مرح", "m"],
  ["Sadaltager", "خبير", "m"], ["Enceladus", "هامس", "m"], ["Umbriel", "مرتاح", "m"], ["Algieba", "ناعم", "m"], ["Gacrux", "ناضج", "m"],
  ["Kore", "حازمة", "f"], ["Aoede", "منعشة", "f"], ["Zephyr", "مشرقة", "f"], ["Leda", "شابة", "f"], ["Callirrhoe", "مرتاحة", "f"], ["Autonoe", "مشرقة", "f"],
  ["Despina", "ناعمة", "f"], ["Erinome", "صافية", "f"], ["Laomedeia", "متفائلة", "f"], ["Achernar", "هادئة", "f"], ["Pulcherrima", "جريئة", "f"],
  ["Vindemiatrix", "لطيفة", "f"], ["Sulafat", "دافئة", "f"],
];
const NAMES = new Set(GEMINI_VOICES.map((v) => v[0]));

let cache: { at: number; eng: VoiceEngine; voices: VoiceItem[] } | null = null;
async function load() {
  if (cache && Date.now() - cache.at < 60_000) return cache;
  const db = createAdminClient();
  const [{ data: e }, { data: v }] = await Promise.all([
    db.from("site_content").select("value").eq("key", "voice_engine").maybeSingle(),
    db.from("site_content").select("value").eq("key", "voices").maybeSingle(),
  ]);
  cache = { at: Date.now(), eng: cleanEngine(e?.value), voices: ((v?.value as { items?: VoiceItem[] } | null)?.items ?? []) };
  return cache;
}
export function cleanEngine(raw: unknown): VoiceEngine {
  const o = (raw ?? {}) as Record<string, unknown>;
  const map = Object.fromEntries(Object.entries((o.map ?? {}) as Record<string, unknown>).filter(([k, v]) => k.length < 80 && typeof v === "string" && NAMES.has(v))) as Record<string, string>;
  return { engine: o.engine === "gemini" ? "gemini" : "elevenlabs", model: GEMINI_TTS_MODELS.includes(String(o.model)) ? String(o.model) : GEMINI_TTS_MODELS[0], map };
}
export async function voiceEngine() { return (await load()).eng; }
export function forgetVoiceEngine() { cache = null; }

/** the tone the customer chose (or «تلقائي» picked) arrives as the ElevenLabs sliders; read it back as words */
function toneWords(s?: VoiceSettings) {
  const sp = s?.speed ?? 1, st = s?.stability ?? 0.5, sy = s?.style ?? 0;
  if (sp >= 1.07 && sy >= 0.45) return "energetic, excited and upbeat, with lively rhythm";
  if (sp >= 1.04 && sy >= 0.5) return "happy and bright, with a smile in the voice";
  if (st >= 0.78) return "formal, professional and respectful";
  if (st >= 0.68 && sp <= 0.97) return "calm, clear and reassuring, unhurried";
  if (st >= 0.58 && sy >= 0.3) return "confident, steady and convincing";
  if (sy >= 0.25) return "warm and friendly, like talking to a friend";
  return "natural, clear and engaging";
}
function genderOf(v?: VoiceItem): "m" | "f" | "" {
  if (v?.gender === "m" || v?.gender === "f") return v.gender;
  const t = `${v?.name ?? ""} ${v?.note ?? ""}`;
  return /نسائي|امرأة|شابة|female|woman/i.test(t) ? "f" : /رجالي|رجل|شاب|male|man/i.test(t) ? "m" : "";
}
/** the Gemini voice for a registered voice: the admin's choice, else one by gender */
export function geminiVoiceFor(eng: VoiceEngine, id: string, v?: VoiceItem) {
  return eng.map[id] ?? (genderOf(v) === "f" ? "Kore" : "Charon");
}
export function styleFor(v?: VoiceItem, s?: VoiceSettings) {
  const d = (v?.dialects ?? []).find((x) => x && x !== "any");
  const dn = d ? ARAB_DIALECTS.find((x) => x[0] === d)?.[2] : undefined;
  const age = v?.age === "young" ? "young adult" : v?.age === "senior" ? "older, mature" : "adult";
  return `A native ${dn ? `${dn} Arabic` : "Gulf Arabic"} speaker (${age}) reading a social media video voice-over in an authentic ${dn ? `${dn}` : "Gulf"} dialect and accent, exactly as written. Delivery: ${toneWords(s)}. Clear pronunciation, natural pauses at commas and full stops.`;
}

/** word timings spread over the real length of the speech: longer words take longer, a comma or a full stop adds a pause */
export function spreadWords(text: string, duration: number) {
  const ws = text.split(/\s+/).filter(Boolean);
  if (!ws.length || duration <= 0) return [];
  const weight = (w: string) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, "").length) + (/[.!؟?]$/.test(w) ? 5 : /[،,:؛]$/.test(w) ? 2.5 : 0);
  const lead = 0.15, tail = 0.25, span = Math.max(0.5, duration - lead - tail);
  const total = ws.reduce((n, w) => n + weight(w), 0);
  let t = lead;
  return ws.map((w) => { const d = (weight(w) / total) * span; const pause = /[.!؟?]$/.test(w) ? 0.3 : /[،,:؛]$/.test(w) ? 0.15 : 0; const s = t, e = t + d - Math.min(pause, d * 0.4); t += d; return { t: w, s: +s.toFixed(2), e: +e.toFixed(2) }; });
}
/** seconds of a WAV file (from its header) */
export function wavSeconds(buf: Buffer) {
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") return 0;
  const rate = buf.readUInt32LE(28) || 48000;
  let off = 12;
  while (off + 8 <= buf.length) { const id = buf.toString("ascii", off, off + 4), size = buf.readUInt32LE(off + 4); if (id === "data") return Math.min(size, buf.length - off - 8) / rate; off += 8 + size + (size % 2); }
  return (buf.length - 44) / rate;
}
/** what a saved voice file is (Gemini gives WAV, ElevenLabs MP3), for its name and type */
export function audioKind(a: ArrayBuffer | Buffer): { mime: string; ext: string } {
  const b = Buffer.isBuffer(a) ? a : Buffer.from(a);
  return b.length > 4 && b.toString("ascii", 0, 4) === "RIFF" ? { mime: "audio/wav", ext: "wav" } : { mime: "audio/mpeg", ext: "mp3" };
}

/** Gemini reads the text when it is the chosen engine. null = not chosen (use ElevenLabs). Throws when Gemini failed (the caller then uses ElevenLabs). */
export async function geminiSay(text: string, voiceId: string, settings?: VoiceSettings): Promise<{ audio: Buffer; duration: number } | null> {
  const c = await load();
  if (c.eng.engine !== "gemini" || !process.env.GEMINI_API_KEY) return null;
  const v = c.voices.find((x) => x.id === voiceId);
  const audio = await geminiTts(c.eng.model, text, geminiVoiceFor(c.eng, voiceId, v), styleFor(v, settings));
  const duration = wavSeconds(audio);
  if (duration < 0.3) throw new Error("gemini tts: empty audio");
  return { audio, duration };
}
