// (306) «محرك الصوت» in the worker: the same rules as src/lib/server/gvoice.ts (keep the two in step).
// Gemini TTS reads the narration when the admin chose it; ElevenLabs stays the automatic backup.
import { geminiFetch } from "./gemgate.mjs";
import { modelFor } from "./models.mjs";
import { noteUsage } from "./usage.mjs";

const MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview"];
const NAMES = new Set(["Charon", "Puck", "Orus", "Fenrir", "Iapetus", "Algenib", "Rasalgethi", "Alnilam", "Schedar", "Achird", "Zubenelgenubi", "Sadachbia", "Sadaltager", "Enceladus", "Umbriel", "Algieba", "Gacrux", "Kore", "Aoede", "Zephyr", "Leda", "Callirrhoe", "Autonoe", "Despina", "Erinome", "Laomedeia", "Achernar", "Pulcherrima", "Vindemiatrix", "Sulafat"]);
const DIALECT_EN = { kuwaiti: "Kuwaiti", syrian: "Syrian", jordanian: "Jordanian", levantine: "Levantine", saudi: "Saudi", emirati: "Emirati", qatari: "Qatari", bahraini: "Bahraini", omani: "Omani", gulf: "Gulf", egyptian: "Egyptian", iraqi: "Iraqi", maghrebi: "Maghrebi", sudanese: "Sudanese", yemeni: "Yemeni", libyan: "Libyan", msa: "Standard" };

let cache = null;
async function load(db) {
  if (cache && Date.now() - cache.at < 60_000) return cache;
  const [{ data: e }, { data: v }] = await Promise.all([
    db.from("site_content").select("value").eq("key", "voice_engine").maybeSingle(),
    db.from("site_content").select("value").eq("key", "voices").maybeSingle(),
  ]);
  const o = e?.value ?? {};
  const map = Object.fromEntries(Object.entries(o.map ?? {}).filter(([k, x]) => k.length < 80 && typeof x === "string" && NAMES.has(x)));
  cache = { at: Date.now(), eng: { engine: o.engine === "gemini" ? "gemini" : "elevenlabs", model: MODELS.includes(String(o.model)) ? String(o.model) : MODELS[0], map }, voices: v?.value?.items ?? [] };
  return cache;
}
function toneWords(s) {
  const sp = s?.speed ?? 1, st = s?.stability ?? 0.5, sy = s?.style ?? 0;
  if (sp >= 1.07 && sy >= 0.45) return "energetic, excited and upbeat, with lively rhythm";
  if (sp >= 1.04 && sy >= 0.5) return "happy and bright, with a smile in the voice";
  if (st >= 0.78) return "formal, professional and respectful";
  if (st >= 0.68 && sp <= 0.97) return "calm, clear and reassuring, unhurried";
  if (st >= 0.58 && sy >= 0.3) return "confident, steady and convincing";
  if (sy >= 0.25) return "warm and friendly, like talking to a friend";
  return "natural, clear and engaging";
}
function genderOf(v) {
  if (v?.gender === "m" || v?.gender === "f") return v.gender;
  const t = `${v?.name ?? ""} ${v?.note ?? ""}`;
  if (/(نسائ|نساء|امرأ|إمرأ|بنت|انثى|أنثى|شابة|female|woman|girl|lady)/i.test(t)) return "f";
  if (/(رجال|رجل|ولد|ذكر|شاب\b|\bmale\b|\bman\b|\bboy\b)/i.test(t)) return "m";
  const first = String(v?.name ?? "").trim().split(/[\s—–-]+/)[0];
  return FEMALE.has(first) ? "f" : MALE.has(first) ? "m" : "";
}
function styleFor(v, s) {
  const d = (v?.dialects ?? []).find((x) => x && x !== "any");
  const dn = DIALECT_EN[d];
  const age = v?.age === "young" ? "young adult" : v?.age === "senior" ? "older, mature" : "adult";
  return `A native ${dn ? `${dn} Arabic` : "Gulf Arabic"} speaker (${age}) reading a social media video voice-over in an authentic ${dn ?? "Gulf"} dialect and accent, exactly as written. Delivery: ${toneWords(s)}. Clear pronunciation, natural pauses at commas and full stops.`;
}
function pcmToWav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
/**
 * (316) Gemini sometimes leaves long silence after the last word (or long pauses inside): the video then ran on in silence
 * (a 29 s voice made a 46 s video, the last scenes over nothing). The silence before the first word and after the last one is cut,
 * and any pause longer than 0.9 s is shortened to 0.45 s, so the voice length and the scene times are the voice itself.
 * 16-bit mono WAV only; anything else comes back as it was.
 */
export function tightWav(wav) {
  try {
    if (wav.length < 64 || wav.toString("ascii", 0, 4) !== "RIFF") return wav;
    let off = 12, rate = 24000, ch = 1, bits = 16, data = null;
    while (off + 8 <= wav.length) {
      const id = wav.toString("ascii", off, off + 4), size = wav.readUInt32LE(off + 4);
      if (id === "fmt ") { ch = wav.readUInt16LE(off + 10); rate = wav.readUInt32LE(off + 12); bits = wav.readUInt16LE(off + 22); }
      if (id === "data") { data = wav.subarray(off + 8, Math.min(wav.length, off + 8 + size)); break; }
      off += 8 + size + (size % 2);
    }
    if (!data || ch !== 1 || bits !== 16) return wav;
    const n = Math.floor(data.length / 2), win = Math.max(1, Math.round(rate * 0.02)), frames = Math.ceil(n / win);
    let peak = 0;
    const lvl = new Float64Array(frames);
    for (let f = 0; f < frames; f++) { let m = 0; for (let i = f * win; i < Math.min(n, (f + 1) * win); i++) { const v = Math.abs(data.readInt16LE(i * 2)); if (v > m) m = v; } lvl[f] = m; if (m > peak) peak = m; }
    if (peak < 1000) return wav;
    const loud = (f) => lvl[f] > Math.max(400, peak * 0.03);
    let first = 0; while (first < frames && !loud(first)) first++;
    let last = frames - 1; while (last > first && !loud(last)) last--;
    if (first >= frames) return wav;
    const keep = [];
    const lead = Math.round(0.12 / 0.02), tail = Math.round(0.3 / 0.02), longGap = Math.round(0.9 / 0.02), shortGap = Math.round(0.45 / 0.02);
    let f = Math.max(0, first - lead);
    const end = Math.min(frames - 1, last + tail);
    while (f <= end) {
      if (!loud(f)) { let g = f; while (g <= end && !loud(g)) g++; const len = g - f; if (len > longGap && g <= last) { keep.push([f, f + shortGap]); f = g; continue; } keep.push([f, g]); f = g; }
      else { let g = f; while (g <= end && loud(g)) g++; keep.push([f, g]); f = g; }
    }
    const parts = keep.map(([a, b]) => data.subarray(Math.min(n, a * win) * 2, Math.min(n, b * win) * 2));
    const pcm = Buffer.concat(parts);
    if (pcm.length < rate * 2 * 0.3) return wav;
    return pcmToWav(pcm, rate);
  } catch { return wav; }
}
export function wavSeconds(buf) {
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") return 0;
  const rate = buf.readUInt32LE(28) || 48000;
  let off = 12;
  while (off + 8 <= buf.length) { const id = buf.toString("ascii", off, off + 4), size = buf.readUInt32LE(off + 4); if (id === "data") return Math.min(size, buf.length - off - 8) / rate; off += 8 + size + (size % 2); }
  return (buf.length - 44) / rate;
}
export function spreadWords(text, duration) {
  const ws = text.split(/\s+/).filter(Boolean);
  if (!ws.length || duration <= 0) return [];
  const weight = (w) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, "").length) + (/[.!؟?]$/.test(w) ? 5 : /[،,:؛]$/.test(w) ? 2.5 : 0);
  const lead = 0.15, tail = 0.25, span = Math.max(0.5, duration - lead - tail);
  const total = ws.reduce((n, w) => n + weight(w), 0);
  let t = lead;
  return ws.map((w) => { const d = (weight(w) / total) * span; const pause = /[.!؟?]$/.test(w) ? 0.3 : /[،,:؛]$/.test(w) ? 0.15 : 0; const s = t, e = t + d - Math.min(pause, d * 0.4); t += d; return { t: w, s: +s.toFixed(2), e: +e.toFixed(2) }; });
}

/** WAV of the text in the chosen Gemini voice, or null when ElevenLabs is the engine. Throws when Gemini failed (the caller uses ElevenLabs). */
export async function geminiSay(db, text, voiceId, settings) {
  const c = await load(db);
  if (c.eng.engine !== "gemini" || !process.env.GEMINI_API_KEY) return null;
  const v = c.voices.find((x) => x.id === voiceId);
  const voice = c.eng.map[voiceId] ?? (genderOf(v) === "f" ? "Kore" : "Charon");
  const style = styleFor(v, settings);
  const model = await modelFor(c.eng.model);
  const v38 = /^gemini-3\.8/.test(model);
  const body = v38
    ? { contents: [{ role: "user", parts: [{ text, speechMetadata: { style } }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice } } } }
    : { contents: [{ role: "user", parts: [{ text: `${style}\n\nTRANSCRIPT (read exactly this, nothing else):\n${text}` }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } };
  noteUsage({ provider: "google", model, source: "صوت Gemini", units: text.length });
  let last;
  for (let i = 0; i < 2; i++) {
    try {
      const { res } = await geminiFetch({ model, timeout: 120_000, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`gemini tts ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const part = ((await res.json())?.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData || p.inline_data);
      const data = (part?.inlineData ?? part?.inline_data)?.data;
      if (!data) throw new Error("gemini tts: no audio");
      const buf = Buffer.from(data, "base64");
      const wav = tightWav(buf.toString("ascii", 0, 4) === "RIFF" ? buf : pcmToWav(buf, 24000));
      const duration = wavSeconds(wav);
      if (duration < 0.3) throw new Error("gemini tts: empty audio");
      return { wav, duration };
    } catch (e) { last = e; }
  }
  throw last;
}

const FEMALE = new Set("سلمى سلمي حنان غيدا ليلى ليلي لينا هالة هاله سارة ساره ياسمين فاطمة فاطمه نورة نوره نور مريم ريم دانة دانه شهد لطيفة منى مها هيا هند جود رغد لمى لما رنا رهف دلال عائشة عايشة أمل امل هدى سعاد نادية ناديه رشا رانيا دينا شيماء سمر عبير وعد بشاير غادة غاده أسماء اسماء زينب خديجة آمنة جنى ميرا ليان سلوى نجلاء".split(" "));
const MALE = new Set("ناصر فهد مازن محمد محمود أحمد احمد علي خالد سعد سعود عبدالله عبدالرحمن يوسف عمر بلال حامد إلياس الياس وجدي عرفات حسن حسين فيصل بدر ماجد سالم راشد طارق زياد كريم هادي سامي وليد مشعل نايف تركي سلطان جاسم بندر عادل إبراهيم ابراهيم".split(" "));
