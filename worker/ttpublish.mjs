// (345) «تيك توك»: one queued send to TikTok (an ig_posts row of kind "tt"), run from igpublish.mjs after the row is claimed.
// Needs on Railway: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET (to renew his key, and to sign the picture links TikTok pulls).
// A video goes up from here in pieces (FILE_UPLOAD). Pictures: TikTok only pulls them from a checked address, so they are
// served from our own site (/api/tiktok/media/…, a one-hour signed link) — that needs our site checked in the TikTok app.
import { createHmac, createHash, createCipheriv, randomBytes } from "node:crypto";

const API = "https://open.tiktokapis.com/v2";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.shaheen-kw.com").replace(/\/$/, "");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = () => createHash("sha256").update(process.env.IG_TOKEN_KEY || `ig:${process.env.IG_APP_SECRET ?? ""}`).digest();
function seal(text) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}
async function tj(res) {
  const d = await res.json().catch(() => ({}));
  const e = d?.error;
  if (!res.ok || (e?.code && e.code !== "ok") || d?.error_description) throw new Error(`TT:${String(e?.code || d?.error || res.status)}:${String(e?.message || d?.error_description || "").slice(0, 200)}`);
  return d;
}
const at = (sec) => (Number(sec) > 0 ? new Date(Date.now() + Number(sec) * 1000).toISOString() : null);

/** the same signature the site checks in /api/tiktok/media */
export function mediaLink(path, sec = 3600) {
  const exp = Math.floor(Date.now() / 1000) + sec;
  const p = Buffer.from(path).toString("base64url");
  const sig = createHmac("sha256", `ttm:${process.env.TIKTOK_CLIENT_SECRET ?? ""}`).update(`${p}.${exp}`).digest("base64url");
  return `${SITE}/api/tiktok/media/${p}.${exp}.${sig}.jpg`;
}

async function token(db, unseal, userId) {
  const { data } = await db.from("tt_accounts").select("*").eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("TT_NOT_LINKED");
  if (data.token_exp && new Date(data.token_exp).getTime() > Date.now() + 10 * 60_000) return unseal(data.token_enc);
  if (data.refresh_exp && new Date(data.refresh_exp).getTime() < Date.now()) throw new Error("TT_NOT_LINKED");
  const t = await tj(await fetch(`${API}/oauth/token/`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY ?? "", client_secret: process.env.TIKTOK_CLIENT_SECRET ?? "", grant_type: "refresh_token", refresh_token: unseal(data.refresh_enc) }) }));
  await db.from("tt_accounts").update({ token_enc: seal(t.access_token), token_exp: at(t.expires_in), ...(t.refresh_token ? { refresh_enc: seal(t.refresh_token), refresh_exp: at(t.refresh_expires_in) } : {}), updated_at: new Date().toISOString() }).eq("user_id", userId);
  return String(t.access_token);
}

/** Arabic reasons for the customer (the raw TikTok word stays at the end, for us) */
function friendly(msg) {
  const m = String(msg);
  const say = [
    ["unaudited_client_can_only_post_to_private_accounts", "قبل موافقة تيك توك على شاهين، النشر بس على حساب خاص. خلّي حسابك بتيك توك «خاص» وجرّب."],
    ["privacy_level_option_mismatch", "خيار «مين يشوفه» ما عاد متاح لحسابك. اختاره من جديد."],
    ["spam_risk_too_many_posts", "تيك توك وقّف النشر مؤقتاً لكثرة المنشورات. جرّب بعد شوي."],
    ["spam_risk_user_banned_from_posting", "حسابك بتيك توك ممنوع من النشر حالياً."],
    ["reached_active_user_cap", "وصلنا حد تيك توك لعدد الحسابات اليوم. جرّب بكرة."],
    ["rate_limit_exceeded", "طلبات كثير على تيك توك. جرّب بعد دقيقة."],
    ["url_ownership_unverified", "نشر الصور على تيك توك ينتظر تفعيل من فريق شاهين."],
    ["access_token_invalid", "انفكّ ربط تيك توك. اربطه من جديد من «هويتي»."],
    ["scope_not_authorized", "ما أعطيت شاهين إذن النشر. اربط تيك توك من جديد ووافق على كل الأذونات."],
    ["TT_NOT_LINKED", "اربط حساب تيك توك أولاً من «هويتي»."],
    ["TT_TOO_LONG", "الفيديو أطول من المسموح لحسابك بتيك توك."],
    ["TT_NO_PRIVACY", "اختار «مين يشوفه» قبل النشر على تيك توك."],
  ].find(([k]) => m.includes(k));
  return say ? `${say[1]} (${say[0]})` : `تيك توك: ${m}`.slice(0, 300);
}

/**
 * vids/pics: his finished files. read(path) → Buffer. jpeg(path) → a JPEG copy saved in storage, returns its path (removed by the caller later).
 * probe(buf) → seconds. Returns { media_id, permalink }.
 */
export async function ttPublish(db, unseal, row, { vids, pics, read, jpegPath, seconds }) {
  try {
    const tok = await token(db, unseal, row.user_id);
    const H = { authorization: `Bearer ${tok}`, "content-type": "application/json; charset=UTF-8" };
    const o = row.opts ?? {};
    // TikTok's rules: what his account allows right now (fresh), and the choice must be one of them
    const ci = (await tj(await fetch(`${API}/post/publish/creator_info/query/`, { method: "POST", headers: H }))).data ?? {};
    const opts = Array.isArray(ci.privacy_level_options) ? ci.privacy_level_options.map(String) : [];
    if (!o.privacy || !opts.includes(o.privacy)) throw new Error(o.privacy ? "privacy_level_option_mismatch" : "TT_NO_PRIVACY");
    const title = String(row.caption ?? "");
    const brand = { brand_content_toggle: !!o.brandPaid, brand_organic_toggle: !!o.brandOwn };
    let publishId, pull = "";
    if (vids.length) {
      const buf = await read(vids[0].path);
      const sec = await seconds(buf).catch(() => 0);
      if (ci.max_video_post_duration_sec && sec > Number(ci.max_video_post_duration_sec) + 0.5) throw new Error("TT_TOO_LONG");
      const size = buf.length;
      // the rules: under 64 MB = one piece; bigger = 10 MB pieces, the last one takes what is left over
      const chunk = size <= 64 * 1024 * 1024 ? size : 10 * 1024 * 1024;
      const count = Math.max(1, Math.floor(size / chunk));
      const init = (await tj(await fetch(`${API}/post/publish/video/init/`, { method: "POST", headers: H, body: JSON.stringify({
        post_info: { title: title.slice(0, 2200), privacy_level: o.privacy, disable_comment: !o.comment || !!ci.comment_disabled, disable_duet: !o.duet || !!ci.duet_disabled, disable_stitch: !o.stitch || !!ci.stitch_disabled, video_cover_timestamp_ms: 1000, ...brand, is_aigc: !!row.ai },
        source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: count },
      }) }))).data;
      publishId = init?.publish_id;
      if (!publishId || !init?.upload_url) throw new Error("TT:no upload address");
      for (let i = 0; i < count; i++) {
        const a = i * chunk, b = i === count - 1 ? size : a + chunk;
        const r = await fetch(init.upload_url, { method: "PUT", headers: { "content-type": "video/mp4", "content-length": String(b - a), "content-range": `bytes ${a}-${b - 1}/${size}` }, body: buf.subarray(a, b) });
        if (![200, 201, 206].includes(r.status)) throw new Error(`TT:upload ${r.status}`);
      }
    } else if (pics.length) {
      const urls = [];
      for (const p of pics.slice(0, 35)) urls.push(mediaLink(await jpegPath(p.path)));
      // (347) open our own link first, as TikTok will: if our site refuses it, say why (instead of TikTok's bare «photo_pull_failed»)
      // (348) the check no longer stops the send: what it found is added to TikTok's own error, if TikTok fails too
      const probe = await fetch(urls[0], { redirect: "manual", signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: `${e?.cause?.code || e?.cause?.message || e?.message || e}`.slice(0, 80), headers: new Headers() }));
      pull = probe.ok ? `ok ${probe.headers.get("content-type")}` : `${probe.status} ${probe.headers.get("location") ?? ""}`.trim();
      console.log("tt pull check", row.id, pull, urls[0].slice(0, 60));
      const d = (await tj(await fetch(`${API}/post/publish/content/init/`, { method: "POST", headers: H, body: JSON.stringify({
        media_type: "PHOTO", post_mode: "DIRECT_POST",
        post_info: { title: title.split("\n")[0].slice(0, 90), description: title.slice(0, 4000), privacy_level: o.privacy, disable_comment: !o.comment || !!ci.comment_disabled, auto_add_music: false, ...brand, is_aigc: !!row.ai },
        source_info: { source: "PULL_FROM_URL", photo_images: urls, photo_cover_index: 0 },
      }) }))).data;
      publishId = d?.publish_id;
      if (!publishId) throw new Error("TT:no publish id");
    } else throw new Error("NO_FILES");
    // wait for TikTok (moderation usually takes under a minute; we wait up to 15)
    const t0 = Date.now();
    for (;;) {
      await wait(8000);
      const s = (await tj(await fetch(`${API}/post/publish/status/fetch/`, { method: "POST", headers: H, body: JSON.stringify({ publish_id: publishId }) }))).data ?? {};
      if (s.status === "PUBLISH_COMPLETE") {
        const pid = Array.isArray(s.publicaly_available_post_id) ? s.publicaly_available_post_id[0] : null;
        const { data: acc } = await db.from("tt_accounts").select("name").eq("user_id", row.user_id).maybeSingle();
        return { media_id: String(pid ?? publishId), permalink: pid ? `https://www.tiktok.com/@${encodeURIComponent(String(ci.creator_username || acc?.name || "_"))}/${pics.length && !vids.length ? "photo" : "video"}/${pid}` : null };
      }
      if (s.status === "FAILED") throw new Error(`${s.fail_reason || "failed"}${pull ? ` [${pull}]` : ""}`);
      // a private post never gets a public id: once TikTok has it, it is done
      if (Date.now() - t0 > 15 * 60_000) { if (s.status === "SEND_TO_USER_INBOX" || s.status === "PROCESSING_DOWNLOAD" || s.status === "PROCESSING_UPLOAD") throw new Error("TT:took too long"); return { media_id: String(publishId), permalink: null }; }
    }
  } catch (e) {
    throw new Error(friendly(e?.message ?? e));
  }
}
