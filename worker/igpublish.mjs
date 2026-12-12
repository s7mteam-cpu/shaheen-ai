// «انشر على إنستغرام» (298) and its Facebook page copy (338): the sending runs here, in the video worker (a reel can take minutes; the website's server stops after its answer).
// Same encryption as src/lib/server/instagram.ts (key from IG_TOKEN_KEY, else IG_APP_SECRET): this service needs IG_APP_SECRET too.
import { createDecipheriv, createHash, randomUUID } from "node:crypto";
import { readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ttPublish } from "./ttpublish.mjs";

const GRAPH = "https://graph.facebook.com/v26.0";
const key = () => createHash("sha256").update(process.env.IG_TOKEN_KEY || `ig:${process.env.IG_APP_SECRET ?? ""}`).digest();
function unseal(s) {
  const [v, iv, tag, enc] = String(s).split(".");
  if (v !== "v1" || !iv || !tag || !enc) throw new Error("bad token");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function igJson(res) {
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d?.error) throw new Error(String(d?.error?.message ?? `instagram ${res.status}`).slice(0, 300));
  return d;
}

/** one queued «انشر» → claimed → his design (JPEG copies: Instagram takes JPEG only) or his video → containers → publish */
export async function igPublishJob(db, ff, row) {
  const done = (ch) => db.from("ig_posts").update({ ...ch, updated_at: new Date().toISOString() }).eq("id", row.id);
  const { data: won } = await db.from("ig_posts").update({ status: "running", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "queued").select("id");
  if (!won?.length) return;
  const temp = [];
  const beat = setInterval(() => { done({}).then(() => {}, () => {}); }, 60_000); // a long video send keeps its row fresh
  try {
    const { data: job } = await db.from("jobs").select("id,output,status").eq("id", row.job_id).eq("user_id", row.user_id).maybeSingle();
    if (!job || job.status !== "done") throw new Error("NO_DESIGN");
    const own = (p) => typeof p === "string" && p.startsWith(`${row.user_id}/`) && !p.includes("..");
    const files = (job.output?.files ?? []).filter((f) => own(f.path) && f.type !== "application/pdf");
    const vids = files.filter((f) => String(f.type ?? "").startsWith("video/") || /\.mp4$/i.test(f.path));
    const allPics = files.filter((f) => !vids.includes(f) && /\.(png|jpe?g|webp)$/i.test(f.path));
    const pics = row.kind === "tt" ? allPics.slice(0, 35) : allPics.slice(0, 10);
    const sign = async (p) => { const s = (await db.storage.from("results").createSignedUrl(p, 60 * 60)).data?.signedUrl; if (!s) throw new Error("sign"); return s; };
    const jpeg = async (p, fit = false) => {
      const d = await db.storage.from("results").download(p); if (d.error || !d.data) throw new Error("read");
      const inF = join(tmpdir(), `ig-${randomUUID()}.in`), outF = join(tmpdir(), `ig-${randomUUID()}.jpg`);
      await writeFile(inF, Buffer.from(await d.data.arrayBuffer()));
      try { await ff(["-i", inF, "-frames:v", "1", ...(fit ? ["-vf", "scale=w='min(1080,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease"] : []), "-q:v", "2", outF]); var buf = await readFile(outF); } finally { await rm(inF, { force: true }); await rm(outF, { force: true }); }
      const dest = `${row.user_id}/${row.job_id}/ig-${randomUUID()}.jpg`;
      if ((await db.storage.from("results").upload(dest, buf, { contentType: "image/jpeg" })).error) throw new Error("save");
      temp.push(dest); return sign(dest);
    };
    // (345) «تيك توك»: the video goes up from here; pictures are pulled by TikTok from our site (see ttpublish.mjs)
    if (row.kind === "tt") {
      const read = async (p) => { const d = await db.storage.from("results").download(p); if (d.error || !d.data) throw new Error("read"); return Buffer.from(await d.data.arrayBuffer()); };
      const seconds = async (buf) => {
        const f = join(tmpdir(), `tt-${randomUUID()}.mp4`); await writeFile(f, buf);
        try { const { stdout } = await promisify(execFile)("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { timeout: 30000 }); return parseFloat(stdout) || 0; } finally { await rm(f, { force: true }); }
      };
      const jpegPath = async (p) => { await jpeg(p, true); return temp[temp.length - 1]; }; // (347) TikTok photos: at most 1080 wide
      const r = await ttPublish(db, unseal, row, { vids, pics: pics.slice(0, 35), read, jpegPath, seconds });
      await done({ status: "done", media_id: r.media_id, permalink: r.permalink, error: null });
      console.log("tt published", row.id, r.media_id);
      return;
    }
    // (338) «📘 صفحة فيسبوك كمان»: the same design on his Facebook page, with the page's own key (from his «اربط فيسبوك» login)
    if (row.kind === "fb") {
      const { data: lk } = await db.from("ad_links").select("token_enc,token_exp,page_id").eq("user_id", row.user_id).maybeSingle();
      if (!lk?.page_id || (lk.token_exp && new Date(lk.token_exp).getTime() < Date.now())) throw new Error("FB_NOT_LINKED");
      const page = String(lk.page_id);
      if (!/^\d{3,30}$/.test(page)) throw new Error("FB_NOT_LINKED");
      const pg = await igJson(await fetch(`${GRAPH}/${page}?${new URLSearchParams({ fields: "access_token", access_token: unseal(lk.token_enc) })}`));
      const ptok = pg?.access_token;
      if (!ptok) throw new Error("FB_NO_PAGE");
      const message = String(row.caption ?? "").slice(0, 5000);
      const fbPost = async (path, fields) => igJson(await fetch(`${GRAPH}/${page}/${path}`, { method: "POST", body: new URLSearchParams({ ...fields, access_token: ptok }) }));
      let postId;
      if (vids.length) postId = String((await fbPost("videos", { file_url: await sign(vids[0].path), description: message })).id);
      else if (pics.length === 1) { const r = await fbPost("photos", { url: await jpeg(pics[0].path), message }); postId = String(r.post_id ?? r.id); }
      else if (pics.length > 1) {
        const ids = [];
        for (const p of pics) ids.push(String((await fbPost("photos", { url: await jpeg(p.path), published: "false" })).id));
        const f = { message }; ids.forEach((id, i) => { f[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });
        postId = String((await fbPost("feed", f)).id);
      } else throw new Error("NO_FILES");
      let permalink = null;
      try { const u = (await igJson(await fetch(`${GRAPH}/${postId}?${new URLSearchParams({ fields: "permalink_url", access_token: ptok })}`))).permalink_url; permalink = u ? (String(u).startsWith("http") ? u : `https://www.facebook.com${u}`) : null; } catch {}
      await done({ status: "done", media_id: postId, permalink, error: null });
      console.log("fb published", row.id, postId);
      return;
    }
    const { data: acc } = await db.from("ig_accounts").select("ig_user_id,token_enc,token_exp").eq("user_id", row.user_id).maybeSingle();
    if (!acc || (acc.token_exp && new Date(acc.token_exp).getTime() < Date.now())) throw new Error("NOT_LINKED");
    // (301) never to an account that is not picked yet, or that is also on another customer: it might not be his
    if (!acc.ig_user_id) throw new Error("NOT_LINKED");
    const { data: twin } = await db.from("ig_accounts").select("user_id").eq("ig_user_id", acc.ig_user_id).neq("user_id", row.user_id).limit(1);
    if (twin?.length) throw new Error("NOT_LINKED");
    const token = unseal(acc.token_enc), igId = acc.ig_user_id;
    const container = async (fields) => String((await igJson(await fetch(`${GRAPH}/${igId}/media`, { method: "POST", body: new URLSearchParams({ ...fields, access_token: token }) }))).id);
    const ready = async (id, maxMs) => {
      const t0 = Date.now();
      for (;;) {
        const d = await igJson(await fetch(`${GRAPH}/${id}?${new URLSearchParams({ fields: "status_code,status", access_token: token })}`));
        if (d.status_code === "FINISHED" || d.status_code === "PUBLISHED") return;
        if (d.status_code === "ERROR" || d.status_code === "EXPIRED") throw new Error(`instagram: ${d.status ?? d.status_code}`);
        if (Date.now() - t0 > maxMs) throw new Error("instagram: the file took too long");
        await wait(d.status_code === "IN_PROGRESS" ? 8000 : 3000);
      }
    };
    const story = row.kind === "story";
    const caption = story ? "" : String(row.caption ?? "").slice(0, 2200);
    const ai = row.ai ? { is_ai_generated: "true" } : {};
    let id;
    if (vids.length) {
      id = await container({ media_type: story ? "STORIES" : "REELS", video_url: await sign(vids[0].path), ...(story ? {} : { caption }), ...ai });
      await ready(id, 12 * 60_000);
    } else if (pics.length === 1 || (story && pics.length)) {
      id = await container({ image_url: await jpeg(pics[0].path), ...(story ? { media_type: "STORIES" } : { caption }), ...ai });
      await ready(id, 3 * 60_000);
    } else if (pics.length > 1) {
      const kids = [];
      for (const p of pics) kids.push(await container({ image_url: await jpeg(p.path), is_carousel_item: "true" }));
      for (const k of kids) await ready(k, 3 * 60_000);
      id = await container({ media_type: "CAROUSEL", children: kids.join(","), caption, ...ai });
      await ready(id, 3 * 60_000);
    } else throw new Error("NO_FILES");
    const pub = await igJson(await fetch(`${GRAPH}/${igId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: id, access_token: token }) }));
    let permalink = null;
    try { permalink = (await igJson(await fetch(`${GRAPH}/${pub.id}?${new URLSearchParams({ fields: "permalink", access_token: token })}`))).permalink ?? null; } catch {}
    await done({ status: "done", media_id: String(pub.id), permalink, error: null });
    console.log("ig published", row.id, pub.id);
  } catch (e) {
    console.error("ig publish failed", row.id, e?.message ?? e);
    await done({ status: "failed", error: String(e?.message ?? e).slice(0, 300) });
  } finally {
    clearInterval(beat);
    if (temp.length) await db.storage.from("results").remove(temp).catch(() => {});
  }
}
