// (313) Opus in the HTML studios («المونتاج المبتكر» and «الموشن المبتكر»): laid on the finished video.
//  - transitions: the picture a little before second t and a little after it are cut out, one of the 96 Opus transitions is rendered between them
//    (the last frame before the cut held, the first after it held), and put back in the same place: same length, the voice stays on time;
//  - motions: each one rendered alone on a see-through picture and laid over the video from its second.
// Anything that fails is left out and the video is still delivered as it was. Nothing here is paid for.
import { createServer } from "node:http";
import { createReadStream, readFileSync } from "node:fs";
import { join, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// the same checks as src/remotion/opusLayerData.ts (the worker runs plain JavaScript); opusids.json is made from opusPick.ts and opusList.ts
const IDS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "opusids.json"), "utf8"));
const MOTIONS = new Set(IDS.motions), CUTS = IDS.cuts;
const POS = ["full", "top", "center", "bottom"];
const r2 = (x) => Math.round(x * 100) / 100;
function cleanOpusItems(v, seconds) {
  if (!Array.isArray(v)) return [];
  const max = Number.isFinite(seconds) && seconds > 0 ? seconds : 600;
  return v.slice(0, 12).flatMap((o) => {
    o = o ?? {};
    const oid = String(o.oid ?? ""), s = Number(o.s), e = Number(o.e);
    if (!MOTIONS.has(oid) || !Number.isFinite(s) || !Number.isFinite(e)) return [];
    const s1 = Math.max(0, Math.min(max - 0.5, s)), e1 = Math.min(max, Math.max(s1 + 0.5, e));
    if (e1 - s1 > 30) return [];
    return [{ oid, s: r2(s1), e: r2(e1), pos: POS.includes(o.pos) ? o.pos : "full", size: r2(Math.min(1, Math.max(0.35, Number(o.size) || 0.6))), tx: (Array.isArray(o.tx) ? o.tx : []).slice(0, 8).map((t) => String(t ?? "").replace(/[<>]/g, "").slice(0, 80)) }];
  });
}
function cleanOpusCuts(v, seconds) {
  if (!Array.isArray(v)) return [];
  const max = Number.isFinite(seconds) && seconds > 0 ? seconds : 600, out = [];
  for (const o of v.slice(0, 40)) {
    const t = Number(o?.t), name = String(o?.name ?? "");
    if (!Object.hasOwn(CUTS, name) || !Number.isFinite(t) || t < 0.6 || t > max - 0.6 || out.some((c) => Math.abs(c.t - t) < 1)) continue;
    out.push({ t: r2(t), name }); if (out.length >= 20) break;
  }
  return out.sort((a, b) => a.t - b.t);
}
const cutFrames = (name, fps) => Math.max(6, Math.min(Math.round(((CUTS[name] ?? 15) * fps) / 30), Math.round(fps * 1.4)));
const MOODS = IDS.moods ?? {};
export const MOOD_IDS = Object.keys(MOODS);
export const cleanMood = (v) => (MOOD_IDS.includes(v) ? v : "elegant");
/** (315) Shaheen picks: the transitions of one family (the video's feel) at the given seconds, a different one at each, round v of the family */
function moodCuts(times, mood, v = 0) {
  const list = MOODS[cleanMood(mood)] ?? ["fade"];
  return (Array.isArray(times) ? times : []).map((t, i) => ({ t: Number(t), name: list[(i * 7 + (Number(v) || 0) * 3) % list.length] }));
}
/** seconds far enough apart (and from the ends) to hold a transition, at most n */
function spread(times, seconds, gap = 2.5, n = 10) {
  const out = [];
  for (const t of [...new Set((times ?? []).map((x) => Math.round(Number(x) * 100) / 100))].filter((t) => Number.isFinite(t) && t >= 1 && t <= seconds - 1).sort((a, b) => a - b)) {
    if (out.length && t - out.at(-1) < gap) continue;
    out.push(t); if (out.length >= n) break;
  }
  return out;
}
export { cleanOpusItems, cleanOpusCuts, moodCuts, spread };

const HEX = /^#[0-9a-fA-F]{6}$/;
const col = (v, d) => (typeof v === "string" && HEX.test(v) ? v : d);

/** a tiny local web server for the two short clips of a transition (the renderer reads videos by address) */
async function serveDir(dir) {
  const srv = createServer((req, res) => {
    const name = basename(decodeURIComponent((req.url || "/").split("?")[0]));
    if (!/^oc[ab]\d+\.mp4$/.test(name)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "video/mp4", "access-control-allow-origin": "*" });
    createReadStream(join(dir, name)).on("error", () => res.end()).pipe(res);
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((ok) => srv.close(() => ok())) };
}

/**
 * video: the finished video (with or without sound). Returns the path of a new video, or "" when nothing was laid.
 * r: { render(compId, props, out, opts) } from the worker (the same Remotion bundle as every other video).
 */
export async function applyOpus({ video, items, cuts, W, H, fps = 30, colors = {}, dir, ff, countFrames, r, seconds }) {
  const its = cleanOpusItems(items, seconds), cs = cleanOpusCuts(cuts, seconds);
  if (!its.length && !cs.length) return "";
  const n0 = await countFrames(video).catch(() => 0);
  if (!n0) return "";
  let cur = video, changed = false;

  // 1) transitions
  if (cs.length) {
    try {
      const wins = [];
      for (const c of cs) {
        const L = cutFrames(c.name, fps), T = Math.round(c.t * fps), a0 = T - Math.floor(L / 2), b1 = a0 + L;
        if (a0 < 1 || b1 > n0 - 1 || T <= a0 || T >= b1) continue;
        if (wins.length && a0 < wins[wins.length - 1].b1 + 1) continue;
        wins.push({ ...c, L, T, a0, b1 });
      }
      if (wins.length) {
        const srv = await serveDir(dir);
        const made = [];
        try {
          for (const [k, w] of wins.entries()) {
            const a = join(dir, `oca${k}.mp4`), b = join(dir, `ocb${k}.mp4`), out = join(dir, `occ${k}.mp4`);
            const enc = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", "-r", String(fps)];
            await ff(["-i", cur, "-vf", `trim=start_frame=${w.a0}:end_frame=${w.T},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${w.L - (w.T - w.a0)}`, ...enc, a]);
            await ff(["-i", cur, "-vf", `trim=start_frame=${w.T}:end_frame=${w.b1},setpts=PTS-STARTPTS,tpad=start_mode=clone:start=${w.L - (w.b1 - w.T)}`, ...enc, b]);
            try {
              await r.render("OpusCut", { a: `${srv.url}/oca${k}.mp4`, b: `${srv.url}/ocb${k}.mp4`, name: w.name, W, H, frames: w.L, fps }, out, { codec: "h264", crf: 15 });
              if (Math.abs((await countFrames(out).catch(() => 0)) - w.L) <= 1) made.push({ ...w, file: out });
            } catch (e) { console.error("opus cut skipped", w.name, e?.message ?? e); }
          }
        } finally { await srv.close(); }
        if (made.length) {
          // the video in pieces: before the first window, the window, between windows… all from the same picture, frame-exact
          const segs = []; let from = 0;
          for (const m of made) { segs.push({ src: 0, a: from, b: m.a0 }); segs.push({ src: m.file }); from = m.b1; }
          segs.push({ src: 0, a: from, b: n0 });
          const plain = segs.filter((s) => s.src === 0);
          const inputs = ["-i", cur, ...made.flatMap((m) => ["-i", m.file])];
          let fc = `[0:v]split=${plain.length}${plain.map((_, i) => `[p${i}]`).join("")};`, pi = 0, mi = 0;
          const labels = segs.map((s, i) => {
            if (s.src === 0) { fc += `[p${pi}]trim=start_frame=${s.a}:end_frame=${s.b},setpts=PTS-STARTPTS,format=yuv420p[s${i}];`; pi++; }
            else { mi++; fc += `[${mi}:v]setpts=PTS-STARTPTS,format=yuv420p[s${i}];`; }
            return `[s${i}]`;
          });
          fc += `${labels.join("")}concat=n=${segs.length}:v=1:a=0[v]`;
          const out = join(dir, "opus-cuts.mp4");
          await ff([...inputs, "-filter_complex", fc, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(fps), "-c:a", "copy", "-movflags", "+faststart", out]);
          const n1 = await countFrames(out).catch(() => 0);
          if (Math.abs(n1 - n0) <= 2) { cur = out; changed = true; console.log("opus cuts laid", made.length); }
          else console.error(`opus cuts skipped: frames ${n1}/${n0}`);
        }
      }
    } catch (e) { console.error("opus cuts failed", e?.message ?? e); }
  }

  // 2) motions
  if (its.length) {
    try {
      const colours = { bg: col(colors.bg, "#111111"), text: col(colors.text, "#ffffff"), accent: col(colors.accent, "#C9A45C") };
      const clips = [];
      for (const [k, it] of its.entries()) {
        const frames = Math.max(1, Math.round((it.e - it.s) * fps)), out = join(dir, `om${k}.webm`);
        try {
          await r.render("OpusClip", { items: [{ ...it, s: 0, e: it.e - it.s }], colors: colours, W, H, frames, fps }, out, { codec: "vp9", imageFormat: "png", pixelFormat: "yuva420p" });
          clips.push({ ...it, file: out });
        } catch (e) { console.error("opus motion skipped", it.oid, e?.message ?? e); }
      }
      if (clips.length) {
        const inputs = ["-i", cur, ...clips.flatMap((c) => ["-c:v", "libvpx-vp9", "-i", c.file])];
        let fc = "", last = "0:v";
        clips.forEach((c, i) => {
          fc += `[${i + 1}:v]setpts=PTS-STARTPTS+${c.s.toFixed(3)}/TB[m${i}];[${last}][m${i}]overlay=0:0:eof_action=pass:format=auto[o${i}];`;
          last = `o${i}`;
        });
        fc += `[${last}]format=yuv420p[v]`;
        const out = join(dir, "opus-motions.mp4");
        await ff([...inputs, "-filter_complex", fc, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-r", String(fps), "-c:a", "copy", "-movflags", "+faststart", out]);
        const n1 = await countFrames(out).catch(() => 0);
        if (Math.abs(n1 - n0) <= 2) { cur = out; changed = true; console.log("opus motions laid", clips.length); }
        else console.error(`opus motions skipped: frames ${n1}/${n0}`);
      }
    } catch (e) { console.error("opus motions failed", e?.message ?? e); }
  }
  return changed ? cur : "";
}
