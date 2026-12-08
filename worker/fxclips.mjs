// «لقطات التغطية المتحركة» for the creative montage: every cutaway picture (drawn for a "cutaway" cue) is turned into a short moving clip by Google's
// video model (the same model as «مشاهد واقعية»), then laid INTO the customer's video at the cue's seconds, under the graphics layer, so the big words stay on top.
// Best-effort: a clip that fails or comes late is skipped and that cutaway stays the still picture with its camera push.
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
const run = (args, enc) => new Promise((ok, no) => execFile("ffmpeg", ["-v", "error", ...args], { encoding: enc || "utf8", timeout: 120_000, maxBuffer: 1 << 20 }, (e, out) => (e ? no(e) : ok(out))));
/** «ألوان طبيعية»: a clip whose frames lean blue or purple (a colour cast from the video model) is white-balanced back to natural colours */
async function naturalClip(f) {
  try {
    const px = await run(["-ss", "1", "-i", f, "-vf", "scale=1:1:flags=area", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], "buffer");
    const [r, g, b] = [px[0], px[1], px[2]]; console.log(`fx clip colour ${r},${g},${b}`);
    if (!(b > r * 1.12 && b > g * 1.08)) return;
    for (const vf of ["grayworld", "colorbalance=rs=0.15:rm=0.12:bs=-0.3:bm=-0.25:bh=-0.1"]) {
      try { const o = `${f}.wb.mp4`; await run(["-y", "-i", f, "-vf", vf, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", o]); await writeFile(f, await readFile(o)); console.log(`fx clip colour cast corrected (${vf.split("=")[0]})`); return; } catch {}
    }
  } catch (e) { console.error("fx clip colour", e?.message ?? e); }
}
import { modelFor } from "./models.mjs";
import { noteUsage } from "./usage.mjs";

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODEL = "gemini-omni-1.1-flash";

function findVideo(o) {
  if (!o || typeof o !== "object") return null;
  if (o.type === "video" || (typeof o.mime_type === "string" && o.mime_type.startsWith("video/"))) {
    const data = typeof o.data === "string" ? o.data : undefined;
    const uri = typeof o.uri === "string" ? o.uri : typeof o.url === "string" ? o.url : undefined;
    if (data || uri) return { data, uri };
  }
  for (const v of Object.values(o)) { const f = findVideo(v); if (f) return f; }
  return null;
}

/** one picture → one moving clip (mp4 file), or null */
async function animate({ still, prompt, aspect, out, deadline }) {
  const key = process.env.GEMINI_VIDEO_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return null;
  const text = `Use the attached image as the very first frame of the video and animate it naturally and cinematically: ${String(prompt).slice(0, 700)}. Smooth realistic motion, slow camera push, natural true-to-life colours with warm or daylight light (never a blue, purple or neon colour grade), no people, no on-screen text, no letters, no logos, no subtitles.`;
  try {
    const img = await readFile(still);
    const r = await fetch(`${BASE}/interactions`, {
      method: "POST", signal: AbortSignal.timeout(90_000), headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ model: await modelFor(MODEL), input: [{ type: "image", data: img.toString("base64"), mime_type: "image/jpeg" }, { type: "text", text }], background: true, store: true, response_format: { type: "video", aspect_ratio: aspect === "16:9" ? "16:9" : "9:16", resolution: "720p" } }),
    });
    let d = await r.json().catch(() => ({}));
    if (!r.ok) { console.error("fx clip start", r.status, d?.error?.message ?? ""); return null; }
    const id = String(d.id ?? d.name ?? "").replace(/^interactions\//, "");
    let v = findVideo(d);
    while (!v && id && Date.now() < deadline) {
      await new Promise((res) => setTimeout(res, 6000));
      const p = await fetch(`${BASE}/interactions/${id}`, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
      if (!p) continue;
      d = await p.json().catch(() => ({}));
      if (!p.ok) { console.error("fx clip poll", p.status, d?.error?.message ?? ""); return null; }
      v = findVideo(d);
      if (!v && /fail|cancel|error|incomplete/i.test(String(d.status ?? ""))) { console.error("fx clip", d.status); return null; }
    }
    if (!v) { console.error("fx clip timeout"); return null; }
    let buf;
    if (v.data) buf = Buffer.from(v.data, "base64");
    else {
      let host = ""; try { const u = new URL(v.uri); host = u.protocol === "https:" ? u.hostname : ""; } catch { /* not a url */ }
      if (!/(^|\.)googleapis\.com$/i.test(host) && !/(^|\.)googleusercontent\.com$/i.test(host)) { console.error("fx clip link", host); return null; } // only Google's own file hosts
      const res = await fetch(v.uri, { headers: { "x-goog-api-key": key }, redirect: "follow", signal: AbortSignal.timeout(180_000) });
      if (!res.ok) { console.error("fx clip download", res.status); return null; }
      buf = Buffer.from(await res.arrayBuffer());
    }
    if (buf.length < 10_000) return null;
    await writeFile(out, buf);
    noteUsage({ provider: "google", model: MODEL, source: "فيديو Google", units: 8 });
    return out;
  } catch (e) { console.error("fx clip", e?.message ?? e); return null; }
}

/** every cutaway that has its picture → [{ id, s, e, file }] (the ones Google made in time). Two at a time. */
export async function cutawayClips({ items, aspect, dir, deadline }) {
  const out = [];
  for (let i = 0; i < items.length; i += 2) {
    const got = await Promise.all(items.slice(i, i + 2).map(async (x) => {
      if (!existsSync(x.still)) return null;
      const f = await animate({ still: x.still, prompt: x.prompt, aspect, out: join(dir, `clip-${x.id}.mp4`), deadline });
      if (f) await naturalClip(f);
      return f ? { id: x.id, s: x.s, e: x.e, file: f } : null;
    }));
    out.push(...got.filter(Boolean));
  }
  console.log(`fx clips: asked ${items.length}, made ${out.length}`);
  return out;
}

/** lays the clips into the video at their seconds (picture only; his voice stays). The length and the frame count never change. Returns the new file, or "" */
export async function layClips({ d, base, clips, out, W, H, FPS }) {
  const ok = clips.filter((c) => existsSync(c.file) && c.e - c.s >= 0.8);
  if (!ok.length) return "";
  try {
    const args = ["-i", base];
    const chains = []; let cur = "[0:v]";
    ok.forEach((c, i) => {
      const len = (c.e - c.s).toFixed(3);
      args.push("-i", c.file);
      // the middle of the clip (where the motion is steady), filled to the frame, shifted to start at its cue
      // «الانتقالات»: how the clip comes in and goes out — "fade" (soft dissolve), "slide" (pushes in from the side), "whip" (a fast whip), "cut" (straight cut)
      const tr = ["fade", "slide", "whip", "cut"].includes(c.tr) ? c.tr : "slide", S = c.s.toFixed(3), E = c.e.toFixed(3), D = tr === "whip" ? 0.16 : 0.3;
      const fade = tr === "fade" ? `,fade=t=in:st=${S}:d=0.3:alpha=1,fade=t=out:st=${(c.e - 0.3).toFixed(3)}:d=0.3:alpha=1` : "";
      chains.push(`[${i + 1}:v]trim=start=0.6:duration=${len},setpts=PTS-STARTPTS+${S}/TB,scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},format=${tr === "fade" ? "yuva420p" : "yuv420p"}${fade}[k${i}]`);
      const x = tr === "slide" || tr === "whip" ? `:x='if(lt(t,${S}+${D}),W*pow(1-(t-${S})/${D},3),if(gt(t,${E}-${D}),-W*pow((t-(${E}-${D}))/${D},3),0))'` : "";
      chains.push(`${cur}[k${i}]overlay=enable='between(t,${S},${E})'${x}:eof_action=pass[v${i}]`);
      cur = `[v${i}]`;
    });
    await d.ff([...args, "-filter_complex", chains.join(";"), "-map", cur, "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "copy", "-r", String(FPS), out]);
    const a = await d.countFrames(base).catch(() => 0), b = await d.countFrames(out).catch(() => -1);
    if (a && Math.abs(a - b) > 1) { console.error("fx clips frames", a, b); return ""; } // never trade sync for a clip
    return out;
  } catch (e) { console.error("fx lay clips", e?.message ?? e); return ""; }
}

/** «مقاطعك»: the customer's OWN clips (his product, his place, his work), laid into his video at the seconds the director chose, picture only (his voice stays).
 * mode "full": covers the screen (like a cutaway, with a transition). mode "side": a framed window (white border, round corners) on the free side of the screen
 * while he keeps talking, sliding in and out. The length and the frame count never change. Returns the new file, or "". */
export async function layMine({ d, base, clips, out, W, H, FPS }) {
  const ok = clips.filter((c) => existsSync(c.file) && c.e - c.s >= 1);
  if (!ok.length) return "";
  try {
    const args = ["-i", base];
    const chains = []; let cur = "[0:v]";
    ok.forEach((c, i) => {
      const len = (c.e - c.s).toFixed(3), S = c.s.toFixed(3), E = c.e.toFixed(3), from = Math.max(0, Number(c.from) || 0).toFixed(3);
      args.push("-i", c.file);
      if (c.mode === "full") {
        chains.push(`[${i + 1}:v]trim=start=${from}:duration=${len},setpts=PTS-STARTPTS+${S}/TB,scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},format=yuv420p[k${i}]`);
        const D = 0.3;
        chains.push(`${cur}[k${i}]overlay=enable='between(t,${S},${E})':x='if(lt(t,${S}+${D}),W*pow(1-(t-${S})/${D},3),if(gt(t,${E}-${D}),-W*pow((t-(${E}-${D}))/${D},3),0))':eof_action=pass[v${i}]`);
      } else {
        const bw = Math.round((W * 0.44) / 2) * 2, bh = Math.round((H * 0.36) / 2) * 2, R = Math.round(W * 0.026), b = Math.max(4, Math.round(W * 0.006));
        const m = Math.round(W * 0.05), left = c.side === "left", y = Math.round(H * (Number.isFinite(c.y) ? c.y : 0.12));
        const X = left ? `${m}` : `W-w-${m}`, OFF = left ? `-w` : `W`, D = 0.35;
        chains.push(`[${i + 1}:v]trim=start=${from}:duration=${len},setpts=PTS-STARTPTS+${S}/TB,scale=w=${bw}:h=${bh}:force_original_aspect_ratio=decrease,pad=iw+${2 * b}:ih+${2 * b}:${b}:${b}:white,fps=${FPS},format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*(1-gt(hypot(max(0,abs(X-W/2)-(W/2-${R})),max(0,abs(Y-H/2)-(H/2-${R}))),${R}))'[k${i}]`);
        chains.push(`${cur}[k${i}]overlay=enable='between(t,${S},${E})':x='if(lt(t,${S}+${D}),(${OFF})+((${X})-(${OFF}))*(1-pow(1-(t-${S})/${D},3)),if(gt(t,${E}-${D}),(${X})+((${OFF})-(${X}))*pow((t-(${E}-${D}))/${D},3),${X}))':y=${y}:format=auto:eof_action=pass,format=yuv420p[v${i}]`);
      }
      cur = `[v${i}]`;
    });
    await d.ff([...args, "-filter_complex", chains.join(";"), "-map", cur, "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "copy", "-r", String(FPS), out]);
    return existsSync(out) ? out : "";
  } catch (e) { console.error("fx my clips skipped", e?.message ?? e); return ""; }
}
