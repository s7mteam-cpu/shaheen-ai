"use client";
import { L } from "@/lib/i18n/ui";

/** «سجّل بصوتك / ارفع تسجيل»: under every long text box (added by CharCounter) he can speak his request, or upload a voice note
 * (WhatsApp, phone recorder: mp3, m4a, ogg, opus, wav…). The browser turns the sound into small WAV parts (16 kHz, mono, under two minutes each),
 * /api/voice-text writes each part down, and the words go into the box. The sound is not kept. Up to 6 minutes. */
const MAX_SEC = 360, PART_SEC = 110, RATE = 16000;
let live: { stop: () => void; btn: HTMLButtonElement } | null = null;

function to16k(all: Float32Array, from: number) {
  if (from === RATE) return all;
  const ratio = from / RATE, out = new Float32Array(Math.floor(all.length / ratio));
  for (let i = 0; i < out.length; i++) { const a = Math.floor(i * ratio), b = Math.min(all.length, Math.floor((i + 1) * ratio)); let s = 0; for (let j = a; j < b; j++) s += all[j]; out[i] = b > a ? s / (b - a) : all[a] ?? 0; }
  return out;
}
function wav(x: Float32Array): Blob {
  const buf = new ArrayBuffer(44 + x.length * 2), v = new DataView(buf);
  const w = (p: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) { const s = Math.max(-1, Math.min(1, x[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([buf], { type: "audio/wav" });
}

/** writes into a React-controlled box the way typing does, so the tool's own state gets the words */
function put(el: HTMLTextAreaElement | HTMLInputElement, text: string) {
  const cur = el.value, next = (cur.trim() ? `${cur.replace(/\s+$/, "")} ${text}` : text).slice(0, el.maxLength > 0 ? el.maxLength : 100000);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.focus();
}

/** the sound (any rate) → words, part by part; the button shows where it is */
async function writeDown(el: HTMLTextAreaElement | HTMLInputElement, b: HTMLButtonElement, samples: Float32Array, rate: number, idle: string) {
  const x = to16k(samples, rate).subarray(0, MAX_SEC * RATE);
  if (x.length < RATE * 0.8) { b.textContent = idle; return; }
  const parts: Float32Array[] = []; for (let i = 0; i < x.length; i += PART_SEC * RATE) parts.push(x.subarray(i, i + PART_SEC * RATE));
  b.disabled = true;
  const said: string[] = [];
  try {
    for (const [i, p] of parts.entries()) {
      b.textContent = `⏳ ${L("يكتب كلامك…")}${parts.length > 1 ? ` (${i + 1}/${parts.length})` : ""}`;
      const r = await fetch("/api/voice-text", { method: "POST", headers: { "content-type": "audio/wav" }, body: wav(p) });
      const d = (await r.json().catch(() => null)) as { text?: string; error?: string } | null;
      if (!r.ok) { b.textContent = `⚠️ ${L(d?.error ?? "ما زبط، جرّب مرة ثانية.")}`; break; }
      if (d?.text) said.push(d.text);
    }
    if (said.length) { put(el, said.join(" ")); if (!b.textContent?.startsWith("⚠️")) b.textContent = idle; }
    else if (!b.textContent?.startsWith("⚠️")) b.textContent = `⚠️ ${L("ما سمعنا كلام، جرّب مرة ثانية.")}`;
  } catch { b.textContent = `⚠️ ${L("ما زبط، جرّب مرة ثانية.")}`; }
  b.disabled = false;
}

const btnCss = "font-size:12px;font-weight:700;padding:2px 10px;border-radius:999px;border:1px solid currentColor;opacity:.85;cursor:pointer;background:transparent;color:inherit";
const MIC = () => `🎤 ${L("سجّل بصوتك")}`, UP = () => `📎 ${L("ارفع تسجيل صوتي")}`;

export function voiceButtons(el: HTMLTextAreaElement | HTMLInputElement) {
  const mic = document.createElement("button");
  mic.type = "button"; mic.dataset.mic = "1"; mic.textContent = MIC(); mic.style.cssText = btnCss;
  mic.title = L("احكي طلبك بدل ما تكتبه، ويتكتب هون");
  mic.addEventListener("click", () => { void record(el, mic); });
  const up = document.createElement("button");
  up.type = "button"; up.dataset.mic = "1"; up.textContent = UP(); up.style.cssText = btnCss;
  up.title = L("تسجيل من الواتساب أو الجوال (لحد 6 دقايق)");
  const file = document.createElement("input");
  file.type = "file"; file.accept = "audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac"; file.style.display = "none";
  up.addEventListener("click", () => { if (!el.disabled && !el.readOnly) file.click(); });
  file.addEventListener("change", () => { const f = file.files?.[0]; file.value = ""; if (f) void fromFile(el, up, f); });
  return [mic, up, file];
}

async function fromFile(el: HTMLTextAreaElement | HTMLInputElement, b: HTMLButtonElement, f: File) {
  if (f.size > 40_000_000) { b.textContent = `⚠️ ${L("الملف كبير، الحد 40 ميغا")}`; return; }
  b.textContent = `⏳ ${L("يفتح التسجيل…")}`;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  let au: AudioBuffer;
  try { au = await ctx.decodeAudioData(await f.arrayBuffer()); }
  catch { void ctx.close().catch(() => {}); b.textContent = `⚠️ ${L("ما قدرنا نفتح هالملف، جرّب mp3 أو m4a")}`; return; }
  void ctx.close().catch(() => {});
  const n = au.length, mono = new Float32Array(n);
  for (let c = 0; c < au.numberOfChannels; c++) { const d = au.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / au.numberOfChannels; }
  if (au.duration > MAX_SEC) b.textContent = `⏳ ${L("أول 6 دقايق بس")}`;
  await writeDown(el, b, mono, au.sampleRate, UP());
}

async function record(el: HTMLTextAreaElement | HTMLInputElement, b: HTMLButtonElement) {
  if (live) { const same = live.btn === b; live.stop(); if (same) return; }
  if (el.disabled || el.readOnly || b.disabled) return;
  if (!navigator.mediaDevices?.getUserMedia) { b.textContent = `⚠️ ${L("متصفحك ما يدعم التسجيل")}`; return; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); }
  catch { b.textContent = `⚠️ ${L("اسمح للميكروفون من المتصفح")}`; return; }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC(), src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), chunks: Float32Array[] = [];
  node.onaudioprocess = (e) => { chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
  src.connect(node); node.connect(ctx.destination);
  const t0 = Date.now();
  const show = () => { const s = Math.floor((Date.now() - t0) / 1000); b.textContent = `⏹ ${L("وقّف")} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; if (s >= MAX_SEC) void done(); };
  const tick = window.setInterval(show, 250); show(); b.style.color = "#c0392b";
  let ended = false;
  async function done() {
    if (ended) return; ended = true; live = null;
    window.clearInterval(tick);
    try { node.disconnect(); src.disconnect(); } catch {}
    stream.getTracks().forEach((t) => t.stop());
    const rate = ctx.sampleRate; void ctx.close().catch(() => {});
    b.style.color = "";
    const len = chunks.reduce((k, c) => k + c.length, 0), all = new Float32Array(len); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    await writeDown(el, b, all, rate, MIC());
  }
  live = { stop: () => { void done(); }, btn: b };
}
