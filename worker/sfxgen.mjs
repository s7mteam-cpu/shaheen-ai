// «مؤثرات صوتية» for the creative motion tool. Claude reads the scenes and picks sounds from «مكتبة الأصوات»
// (SFX Kit, 320 sounds, CC0: public/sfx/kit + worker/sfxkit.json with what each sound is for, its sync point and its level under a voice).
// Only what the library lacks (rain, thunder…) is made by ElevenLabs. Best-effort: any failure returns [] and the video is made without them.
import { writeFile } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { claude } from "./freegen.mjs";
import { noteUsage } from "./usage.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT_DIR = join(HERE, "..", "public", "sfx", "kit");
let KIT = null;
const kit = () => {
  if (KIT) return KIT;
  try { KIT = JSON.parse(readFileSync(join(HERE, "sfxkit.json"), "utf8")).filter((x) => existsSync(join(KIT_DIR, `${x.id}.mp3`))); } catch { KIT = []; }
  return KIT;
};

// «UI SFX» (romainsimon/uisfx, CC0): 72 interface cues, each made in 12 styles (packs) → public/sfx/ui/<pack>/<cue>.mp3, picked as "ui:<cue>:<pack>"
const UI_DIR = join(HERE, "..", "public", "sfx", "ui");
let UI = null;
const ui = () => {
  if (UI) return UI;
  try { const j = JSON.parse(readFileSync(join(HERE, "sfxui.json"), "utf8")); UI = existsSync(UI_DIR) ? j : { packs: [], cues: [] }; } catch { UI = { packs: [], cues: [] }; }
  return UI;
};
// (319) «المكتبة الكبيرة»: thousands of cleaned CC0 sounds (free-sfx-library: soundkit, barty motion graphics, Kenney, lavender packs…),
// trimmed, levelled and sorted by kind → public/sfx/lib/<kind>/<id>.mp3 + worker/sfxlib.json. Claude asks for "lib:<kind>:<english words>",
// the platform picks the closest sound of that kind (special kinds — weapons, explosions, creatures, game — only when the idea is about them).
const LIB_DIR = join(HERE, "..", "public", "sfx", "lib");
let LIB = null;
const lib = () => {
  if (LIB) return LIB;
  try { LIB = existsSync(LIB_DIR) ? JSON.parse(readFileSync(join(HERE, "sfxlib.json"), "utf8")) : []; } catch { LIB = []; }
  return LIB;
};
const words = (t) => String(t ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
const libPick = (id, at, used) => {
  const m = /^lib:([a-z-]+):?(.*)$/.exec(String(id ?? ""));
  if (!m) return null;
  const want = words(m[2]);
  const pool = lib().filter((x) => x.c === m[1] && existsSync(join(LIB_DIR, x.c, `${x.id}.mp3`)));
  if (!pool.length) return null;
  const score = (x) => { const w = words(`${x.n} ${x.s}`); return want.reduce((n, q) => n + (w.some((y) => y.startsWith(q) || q.startsWith(y)) ? 1 : 0), 0) - (used.has(x.id) ? 2 : 0) + Math.min(1, x.len) * 0.01; };
  const best = [...pool].sort((a, b) => score(b) - score(a));
  const top = best.filter((x) => score(x) >= score(best[0]) - 0.5).slice(0, 4);
  const k = top[Math.abs(Math.round(Number(at) * 100)) % top.length];
  used.add(k.id);
  return { id: k.id, file: join(LIB_DIR, k.c, `${k.id}.mp3`), rel: `lib/${k.c}/${k.id}.mp3`, sync: Number(k.sync) || 0, vo: k.x ? -8 : -6 };
};
const libKinds = () => {
  const by = new Map();
  for (const x of lib()) { const v = by.get(x.c) ?? { n: 0, ex: [], x: !!x.x }; v.n++; if (v.ex.length < 6 && !v.ex.includes(x.n)) v.ex.push(x.n); by.set(x.c, v); }
  return [...by.entries()].map(([c, v]) => `lib:${c}:<words> | ${v.n} sounds, e.g. ${v.ex.join(", ")}${["weapons", "explosions", "creatures", "game"].includes(c) ? " | ONLY when the idea itself is about this" : ""}`).join("\n");
};

const uiPick = (id) => {
  const m = /^ui:([a-z0-9-]+):([a-z0-9-]+)$/.exec(String(id ?? ""));
  if (!m) return null;
  const c = ui().cues.find((x) => x.cue === m[1]);
  const file = join(UI_DIR, m[2], `${m[1]}.mp3`);
  if (!c || !ui().packs.some((p) => p.name === m[2]) || !existsSync(file)) return null;
  return { id: `ui-${m[2]}-${m[1]}`, file, rel: `ui/${m[2]}/${m[1]}.mp3`, sync: 0, vo: Math.max(-14, Math.min(-3, 20 * Math.log10(Math.max(0.05, c.vol) * 2.2))) };
};

const SYSTEM = `You are the sound designer of a short vertical motion-graphics promo (Arabic voice-over).
You get a sound library (one line per sound: id | what it is | use for | avoid for | length s), then the scenes in order with their start/end second, the spoken words and what appears on screen.
Pick the sound effects a professional motion designer would add so the video feels alive and premium: a whoosh or swish when a scene or a big element enters, a pop when an icon or card appears, a click or tap on a button, writing sounds when text is drawn, impacts when something lands, sounds that match what is shown (water, paper, keys, money, a clock…), and a strong moment before the final call to action.
Keep it tasteful and clean, like a premium reel: about one effect every 5 seconds (the user message says the target count): scene changes and the few moments that really matter, at most 2 per scene, nothing on top of each other (at least 0.4 s apart), nothing harsh. Silence is fine: not every entrance needs a sound. VARIETY like a real sound designer: match each sound to WHAT happens (a pop for a small card, a soft click for a tag, an impact for a big word landing, a riser before a big moment, paper or writing for text being drawn, a shimmer for a picture appearing, a whoosh only for a fast move or a cut), use at least 6 different sounds in a video of 30 s or more, and never the same sound more than 3 times or twice in a row.
"at" is the second in the whole video of the on-screen moment the sound belongs to (the platform lines up the sound's own sync point with it).
Use the library: put the sound's exact id in "id". The interface sounds are written "ui:<cue>:<pack>": choose the cue for the moment and ONE pack (style) that fits the whole video, and keep the same pack for every interface sound of this video. Use ONLY sounds from the library: when nothing fits a moment, leave that moment without a sound (never invent a sound).
"level" is "soft" for small details and ambience, else "normal".
Answer with ONE JSON object only, no markdown: {"sfx":[{"at":0.3,"id":"","text":"","dur":0,"level":"normal"}]}`;

const SOFT = 0.7; // «soft» is 3 dB under «normal»

/** returns [{ file, t, vol, dur?, keep? }] ready for the mixer, or [] */
export async function sceneSfx({ scenes, idea, seconds, dir, id, libOnly = false }) {
  if (!Array.isArray(scenes) || !scenes.length) return [];
  const lib = kit(), byId = new Map(lib.map((x) => [x.id, x]));
  let list = [];
  const usedLib = new Set();
  try {
    const catalogue = lib.map((x) => `${x.id} | ${x.n} | ${x.u.slice(0, 90)} | ${x.a.slice(0, 60)} | ${x.len}`).join("\n");
    const u = ui();
    const libList = lib().length ? `\n\nBigger library, by kind (use when the list above has nothing good for a moment: id "lib:<kind>:<2-4 English words of the sound you want>", the platform picks the closest one of that kind):\n${libKinds()}` : "";
    const uiList = u.cues.length ? `\n\nInterface sounds (id "ui:<cue>:<pack>"). Packs: ${u.packs.map((p) => `${p.name} (${p.d})`).join("; ")}\nCues:\n${u.cues.map((c) => `ui:${c.cue} | ${c.label}: ${c.d} | ${c.len}`).join("\n")}` : "";
    const user = `Sound library:\n${catalogue || "(empty)"}${uiList}${libList}\n\n<idea>\n${String(idea ?? "").slice(0, 3000)}\n</idea>\nTotal length: ${seconds} s. Target: about ${Math.max(3, Math.min(20, Math.round(seconds / 5)))} effects in total: only scene changes and the few moments that really matter, never a sound on every line.\nScenes:\n${scenes.map((s, i) => `${i + 1}. ${s.start}-${s.end}s | says: ${String(s.narration ?? "").slice(0, 220)} | on screen: ${(s.onScreen ?? []).join(" / ").slice(0, 160)} | visual: ${String(s.visual ?? "").slice(0, 220)}`).join("\n")}`;
    // tolerant reading: the whole answer, or else every sound object in it one by one (a single broken entry never loses the whole sound design)
    const pj = (t) => {
      try { return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); }
      catch (e) {
        const items = []; for (const m of String(t).matchAll(/\{[^{}]*\}/g)) { try { const o = JSON.parse(m[0]); if (o && typeof o === "object" && "at" in o) items.push(o); } catch {} }
        if (items.length >= 2) { console.log(`sfx plan read entry by entry: ${items.length} sounds`); return { sfx: items }; }
        throw e;
      }
    };
    let j;
    try { j = pj(await claude({ system: SYSTEM, user, maxTokens: 4000, model: process.env.SFX_MODEL || "claude-haiku-5-5", signal: AbortSignal.timeout(90_000) })); }
    catch (e) { // a broken answer is asked for once more with the reason, so the sound design is not lost to one stray quote
      j = pj(await claude({ system: SYSTEM, user: `${user}\n\nYour previous answer was not valid JSON (${String(e?.message ?? e).slice(0, 100)}). Answer again with ONE strictly valid JSON object; inside strings never use a raw double quote.`, maxTokens: 4000, model: process.env.SFX_MODEL || "claude-haiku-5-5", signal: AbortSignal.timeout(90_000) }));
    }
    list = (Array.isArray(j.sfx) ? j.sfx : [])
      .map((x) => ({ at: Number(x?.at), k: byId.get(String(x?.id ?? "")) ?? uiPick(x?.id) ?? libPick(x?.id, x?.at, usedLib), soft: x?.level === "soft", dur: Math.min(4, Math.max(0.5, Number(x?.dur) || 1)), text: String(x?.text ?? "").replace(/[<>]/g, "").trim().slice(0, 200) }))
      .filter((x) => Number.isFinite(x.at) && x.at >= 0 && x.at < seconds - 0.3 && x.k) // (318) library sounds only
      .slice(0, Math.max(4, Math.min(20, Math.round(seconds / 5)))); // (318) about one every 5 s (one every 2.5 s was too busy)
  } catch (e) { console.error("sfx plan skipped", e?.message ?? e); return []; }

  const key = process.env.ELEVENLABS_API_KEY;
  const one = async (x, i) => {
    if (x.k) { // from the library: line its sync point up with the moment, level as the kit says for under a voice
      const g = Math.pow(10, (Number(x.k.vo) || -6) / 20) * (x.soft ? SOFT : 1);
      return { file: x.k.file ?? join(KIT_DIR, `${x.k.id}.mp3`), t: +Math.max(0, x.at - (Number(x.k.sync) || 0)).toFixed(3), vol: +g.toFixed(3), text: x.k.id, rel: x.k.rel ?? `kit/${x.k.id}.mp3`, keep: true };
    }
    return null; // (318) no AI-made sounds any more: the owner wants only clean, recorded library sounds
    if (!key || libOnly) return null; // the montage keeps only library sounds (its studio mixes them again later)
    try {
      const call = () => fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
        method: "POST", signal: AbortSignal.timeout(60_000),
        headers: { "xi-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({ text: `${x.text}. No music, no instruments, no melody, no voice.`, duration_seconds: x.dur, prompt_influence: 0.5 }),
      });
      let res = await call();
      if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 2500)); res = await call(); }
      if (!res.ok) throw new Error(`sfx ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) throw new Error("sfx empty");
      noteUsage({ provider: "elevenlabs", model: "sound-effects", units: Math.max(1, Math.round(x.dur)) });
      const file = join(dir, `sfx-${id}-${i}.mp3`);
      await writeFile(file, buf);
      return { file, t: +x.at.toFixed(2), vol: x.soft ? 0.18 : 0.28, dur: x.dur, text: x.text, keep: true }; // (318) made sounds are brought to the same level as the library ones
    } catch (e) { console.error("sfx one skipped", e?.message ?? e); return null; }
  };
  const made = [];
  for (let i = 0; i < list.length; i += 2) made.push(...(await Promise.all(list.slice(i, i + 2).map((x, k) => one(x, i + k))))); // ElevenLabs takes only a few at once
  console.log(`sfx: planned ${list.length}, from library ${list.filter((x) => x.k).length}, ready ${made.filter(Boolean).length}`);
  return made.filter(Boolean);
}
