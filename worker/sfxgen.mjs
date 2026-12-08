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
Keep it tasteful but present, like a pro reel: about one effect every 2 to 3 seconds (the user message says the target count), up to 3 per scene when the scene has that many moments, nothing on top of each other (at least 0.4 s apart), nothing harsh. Every entrance of a card, word or picture, every cut to a new picture and every landing of a big word gets its sound. VARIETY like a real sound designer: match each sound to WHAT happens (a pop for a small card, a soft click for a tag, an impact for a big word landing, a riser before a big moment, paper or writing for text being drawn, a shimmer for a picture appearing, a whoosh only for a fast move or a cut), use at least 6 different sounds in a video of 30 s or more, and never the same sound more than 3 times or twice in a row.
"at" is the second in the whole video of the on-screen moment the sound belongs to (the platform lines up the sound's own sync point with it).
Use the library: put the sound's exact id in "id". The interface sounds are written "ui:<cue>:<pack>": choose the cue for the moment and ONE pack (style) that fits the whole video, and keep the same pack for every interface sound of this video. Only when nothing in the library fits (for example rain or thunder), leave "id" empty and describe the sound in English in "text" (never music or voices) with "dur" 0.5 to 4.
"level" is "soft" for small details and ambience, else "normal".
Answer with ONE JSON object only, no markdown: {"sfx":[{"at":0.3,"id":"","text":"","dur":0,"level":"normal"}]}`;

const SOFT = 0.7; // «soft» is 3 dB under «normal»

/** returns [{ file, t, vol, dur?, keep? }] ready for the mixer, or [] */
export async function sceneSfx({ scenes, idea, seconds, dir, id, libOnly = false }) {
  if (!Array.isArray(scenes) || !scenes.length) return [];
  const lib = kit(), byId = new Map(lib.map((x) => [x.id, x]));
  let list = [];
  try {
    const catalogue = lib.map((x) => `${x.id} | ${x.n} | ${x.u.slice(0, 90)} | ${x.a.slice(0, 60)} | ${x.len}`).join("\n");
    const u = ui();
    const uiList = u.cues.length ? `\n\nInterface sounds (id "ui:<cue>:<pack>"). Packs: ${u.packs.map((p) => `${p.name} (${p.d})`).join("; ")}\nCues:\n${u.cues.map((c) => `ui:${c.cue} | ${c.label}: ${c.d} | ${c.len}`).join("\n")}` : "";
    const user = `Sound library:\n${catalogue || "(empty)"}${uiList}\n\n<idea>\n${String(idea ?? "").slice(0, 1200)}\n</idea>\nTotal length: ${seconds} s. Target: about ${Math.max(6, Math.min(40, Math.round(seconds / 2.5)))} effects in total.\nScenes:\n${scenes.map((s, i) => `${i + 1}. ${s.start}-${s.end}s | says: ${String(s.narration ?? "").slice(0, 220)} | on screen: ${(s.onScreen ?? []).join(" / ").slice(0, 160)} | visual: ${String(s.visual ?? "").slice(0, 220)}`).join("\n")}`;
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
      .map((x) => ({ at: Number(x?.at), k: byId.get(String(x?.id ?? "")) ?? uiPick(x?.id), soft: x?.level === "soft", dur: Math.min(4, Math.max(0.5, Number(x?.dur) || 1)), text: String(x?.text ?? "").replace(/[<>]/g, "").trim().slice(0, 200) }))
      .filter((x) => Number.isFinite(x.at) && x.at >= 0 && x.at < seconds - 0.3 && (x.k || x.text.length > 3))
      .slice(0, Math.max(16, Math.min(40, Math.round(seconds / 2.5)))); // about one every 2.5 s
  } catch (e) { console.error("sfx plan skipped", e?.message ?? e); return []; }

  const key = process.env.ELEVENLABS_API_KEY;
  const one = async (x, i) => {
    if (x.k) { // from the library: line its sync point up with the moment, level as the kit says for under a voice
      const g = Math.pow(10, (Number(x.k.vo) || -6) / 20) * (x.soft ? SOFT : 1);
      return { file: x.k.file ?? join(KIT_DIR, `${x.k.id}.mp3`), t: +Math.max(0, x.at - (Number(x.k.sync) || 0)).toFixed(3), vol: +g.toFixed(3), text: x.k.id, rel: x.k.rel ?? `kit/${x.k.id}.mp3`, keep: true };
    }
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
      return { file, t: +x.at.toFixed(2), vol: x.soft ? 0.18 : 0.28, dur: x.dur, text: x.text };
    } catch (e) { console.error("sfx one skipped", e?.message ?? e); return null; }
  };
  const made = [];
  for (let i = 0; i < list.length; i += 2) made.push(...(await Promise.all(list.slice(i, i + 2).map((x, k) => one(x, i + k))))); // ElevenLabs takes only a few at once
  console.log(`sfx: planned ${list.length}, from library ${list.filter((x) => x.k).length}, ready ${made.filter(Boolean).length}`);
  return made.filter(Boolean);
}
