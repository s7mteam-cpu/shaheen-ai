// «مؤثرات صوتية ذكية» for the creative motion tool: Claude listens to the scenes and picks the sounds a motion designer would add
// (a whoosh on a transition, rain on a rainy roof, a drip on a leak, a click on a button…), ElevenLabs makes each one, the mixer lays them under the voice.
// Best-effort only: any failure returns [] and the video is made without them.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { claude } from "./freegen.mjs";
import { noteUsage } from "./usage.mjs";

const SYSTEM = `You are the sound designer of a short vertical motion-graphics promo (Arabic voice-over).
You get the scenes in order with their start/end second, the spoken words and what appears on screen.
Pick the sound effects a professional motion designer would add so the video feels alive and premium:
- a soft whoosh or swoosh when a new scene or a big element enters,
- sounds that match what is shown or said (rain on a roof, a water drip, thunder far away, a click on a button, a pop when an icon appears, a soft chime on a checkmark or a shield, a camera shutter, keyboard typing, a cash register, etc.),
- a light rising riser or a soft impact before the final call to action.
Rules: never music, never melodies, never speech, voices, singing or words. Short and clean, studio quality, nothing harsh or scary.
At most 2 effects per scene and at most 14 in total. "at" is the second in the whole video when the sound starts (inside its scene).
"dur" is 0.5 to 4 seconds (ambience like rain may be up to 4). "level" is "soft" for ambience or anything under talking, else "normal".
"text" is a short English description for a sound-effect generator, e.g. "soft cinematic whoosh transition, clean".
Answer with ONE JSON object only, no markdown: {"sfx":[{"at":0.2,"dur":1.2,"level":"normal","text":""}]}`;

const LEVEL = { soft: 0.18, normal: 0.3 };

/** returns [{ file, t, vol }] ready for the mixer, or [] */
export async function sceneSfx({ scenes, idea, seconds, dir, id }) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || !Array.isArray(scenes) || !scenes.length) return [];
  let list = [];
  try {
    const user = `<idea>\n${String(idea ?? "").slice(0, 1200)}\n</idea>\nTotal length: ${seconds} s.\nScenes:\n${scenes.map((s, i) => `${i + 1}. ${s.start}-${s.end}s | says: ${String(s.narration ?? "").slice(0, 220)} | on screen: ${(s.onScreen ?? []).join(" / ").slice(0, 160)} | visual: ${String(s.visual ?? "").slice(0, 220)}`).join("\n")}`;
    const out = await claude({ system: SYSTEM, user, maxTokens: 1500, model: process.env.SFX_MODEL || "claude-haiku-5-5", signal: AbortSignal.timeout(60_000) });
    const j = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    list = (Array.isArray(j.sfx) ? j.sfx : [])
      .map((x) => ({ t: Number(x?.at), dur: Math.min(4, Math.max(0.5, Number(x?.dur) || 1)), vol: LEVEL[x?.level] ?? LEVEL.normal, text: String(x?.text ?? "").replace(/[<>]/g, "").trim().slice(0, 200) }))
      .filter((x) => Number.isFinite(x.t) && x.t >= 0 && x.t < seconds - 0.4 && x.text.length > 3)
      .slice(0, 14);
  } catch (e) { console.error("sfx plan skipped", e?.message ?? e); return []; }
  const made = await Promise.all(list.map(async (x, i) => {
    try {
      const res = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
        method: "POST", signal: AbortSignal.timeout(60_000),
        headers: { "xi-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({ text: `${x.text}. No music, no voice.`, duration_seconds: x.dur, prompt_influence: 0.5 }),
      });
      if (!res.ok) throw new Error(`sfx ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) throw new Error("sfx empty");
      noteUsage({ provider: "elevenlabs", model: "sound-effects", units: Math.max(1, Math.round(x.dur)) });
      const file = join(dir, `sfx-${id}-${i}.mp3`);
      await writeFile(file, buf);
      return { file, t: +x.t.toFixed(2), vol: x.vol, text: x.text };
    } catch (e) { console.error("sfx one skipped", e?.message ?? e); return null; }
  }));
  return made.filter(Boolean);
}
