import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import sharp from "sharp";
import { createAdminClient } from "@/lib/supabase/admin";

/** «انشر على إنستغرام» (290, 297): the Instagram API with Unified Login (Meta's setup for new apps): Facebook Login for Business with a
 *  configuration (config_id); the customer logs in with Instagram or Facebook, picks his business portfolio and his Instagram account, and we get
 *  one Business Integration System User token for it. Every call happens here, on the server, at graph.facebook.com.
 *  The settings (Railway): IG_APP_ID = the Meta App ID, IG_APP_SECRET = the App secret (App settings → Basic), IG_CONFIG_ID = the configuration id
 *  (API setup with Unified login → configuration), optional IG_TOKEN_KEY (otherwise the key comes from IG_APP_SECRET). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.shaheen-kw.com").replace(/\/$/, "");
export const REDIRECT = `${SITE}/api/instagram/callback`; // the one URL registered in the Meta configuration
const GRAPH = "https://graph.facebook.com/v26.0";
export const igReady = () => !!process.env.IG_APP_ID && !!process.env.IG_APP_SECRET && !!process.env.IG_CONFIG_ID;
export const loginUrl = (state: string) => `https://www.facebook.com/v26.0/dialog/oauth?${new URLSearchParams({ client_id: process.env.IG_APP_ID!, config_id: process.env.IG_CONFIG_ID!, redirect_uri: REDIRECT, response_type: "code", override_default_response_type: "true", state })}`;

// ---------- the token is kept encrypted ----------
const key = () => createHash("sha256").update(process.env.IG_TOKEN_KEY || `ig:${process.env.IG_APP_SECRET ?? ""}`).digest();
export function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${enc.toString("base64url")}`;
}
export function unseal(s: string) {
  const [v, iv, tag, enc] = String(s).split(".");
  if (v !== "v1" || !iv || !tag || !enc) throw new Error("bad token");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64url")), d.final()]).toString("utf8");
}

/** Meta's signed_request (data deletion / deauthorize callbacks): checked with the app secret */
export function readSignedRequest(sr: string): { user_id?: string } | null {
  const [sig, payload] = String(sr ?? "").split(".");
  if (!sig || !payload) return null;
  const want = createHmac("sha256", process.env.IG_APP_SECRET ?? "").update(payload).digest();
  const got = Buffer.from(sig.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { return null; }
}

async function igJson(res: Response) {
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d?.error) throw new Error(String(d?.error?.message ?? d?.error_message ?? `instagram ${res.status}`).slice(0, 300));
  return d;
}

/** every Instagram account his login shares with us. All the accounts of ONE business portfolio come back together (one token per portfolio),
 *  so the account of THIS customer is never guessed: one account = it; several = he picks it on «هويتي» (301). */
export async function sharedAccounts(token: string) {
  const out: { id: string; username: string | null }[] = [];
  let url: string | null = `${GRAPH}/me/assigned_instagram_accounts?${new URLSearchParams({ fields: "id,username", limit: "100", access_token: token })}`;
  for (let i = 0; url && i < 5; i++) {
    const d = await igJson(await fetch(url));
    for (const a of Array.isArray(d?.data) ? d.data : []) if (a?.id) out.push({ id: String(a.id), username: a.username ?? null });
    url = typeof d?.paging?.next === "string" && d.paging.next.startsWith("https://graph.facebook.com/") ? d.paging.next : null;
  }
  for (const a of out) if (!a.username) { try { a.username = (await igJson(await fetch(`${GRAPH}/${a.id}?${new URLSearchParams({ fields: "username", access_token: token })}`))).username ?? null; } catch {} }
  return out;
}

/** is this Instagram account already linked to ANOTHER Shaheen account? (one Instagram account = one customer) */
export async function takenBy(igId: string, userId: string) {
  const { data } = await createAdminClient().from("ig_accounts").select("user_id").eq("ig_user_id", igId).neq("user_id", userId).limit(1);
  return !!data?.length;
}

/** code → the token (its life is set by our configuration) → saved encrypted; the account: the only one shared, else left for him to pick */
export async function linkAccount(userId: string, code: string) {
  const tok = await igJson(await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: process.env.IG_APP_ID!, client_secret: process.env.IG_APP_SECRET!, redirect_uri: REDIRECT, code })}`));
  if (!tok?.access_token) throw new Error("no token");
  const list = await sharedAccounts(tok.access_token);
  if (!list.length) throw new Error("NO_IG_ACCOUNT");
  const one = list.length === 1 && !(await takenBy(list[0].id, userId)) ? list[0] : null;
  const exp = Number(tok.expires_in) > 0 ? new Date(Date.now() + Number(tok.expires_in) * 1000).toISOString() : null;
  const { error } = await createAdminClient().from("ig_accounts").upsert({ user_id: userId, ig_user_id: one ? one.id : "", username: one ? one.username : null, token_enc: seal(tok.access_token), token_exp: exp, refreshed_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return { pick: !one };
}

/** «اختار حساب هالعميل»: only an account his own token shares, and not one linked to another customer */
export async function pickAccount(userId: string, igId: string) {
  const { data } = await createAdminClient().from("ig_accounts").select("token_enc,token_exp").eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("NOT_LINKED");
  const acc = (await sharedAccounts(unseal(data.token_enc))).find((a) => a.id === igId);
  if (!acc) throw new Error("NOT_SHARED");
  if (await takenBy(acc.id, userId)) throw new Error("TAKEN");
  const { error } = await createAdminClient().from("ig_accounts").update({ ig_user_id: acc.id, username: acc.username }).eq("user_id", userId);
  if (error) throw new Error(error.message);
  return acc;
}

/** his token and account; none when he has not picked one yet, or when the same Instagram account is on another customer too (nothing is ever sent then) */
export async function tokenFor(userId: string) {
  const { data } = await createAdminClient().from("ig_accounts").select("ig_user_id,username,token_enc,token_exp").eq("user_id", userId).maybeSingle();
  if (!data || !data.ig_user_id) return null;
  if (data.token_exp && new Date(data.token_exp).getTime() < Date.now()) return null;
  if (await takenBy(data.ig_user_id, userId)) return null;
  return { token: unseal(data.token_enc), igId: data.ig_user_id as string, username: data.username as string | null };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function container(igId: string, token: string, fields: Record<string, string>) {
  const d = await igJson(await fetch(`${GRAPH}/${igId}/media`, { method: "POST", body: new URLSearchParams({ ...fields, access_token: token }) }));
  return String(d.id);
}
/** Instagram fetches the file itself: wait until the container is ready (videos take longer) */
async function ready(id: string, token: string, maxMs: number) {
  const t0 = Date.now();
  for (;;) {
    const d = await igJson(await fetch(`${GRAPH}/${id}?${new URLSearchParams({ fields: "status_code,status", access_token: token })}`));
    if (d.status_code === "FINISHED" || d.status_code === "PUBLISHED") return;
    if (d.status_code === "ERROR" || d.status_code === "EXPIRED") throw new Error(`instagram: ${d.status ?? d.status_code}`);
    if (Date.now() - t0 > maxMs) throw new Error("instagram: the file took too long");
    await wait(d.status_code === "IN_PROGRESS" ? 8000 : 3000);
  }
}

/** one «انشر»: his finished design or video → JPEG copies (Instagram takes JPEG only) / the video → containers → publish. Runs in the background; the row tells how it went. */
export async function publishPost(postId: string) {
  const admin = createAdminClient();
  const { data: row } = await admin.from("ig_posts").update({ status: "running", updated_at: new Date().toISOString() }).eq("id", postId).eq("status", "queued").select("id,user_id,job_id,caption,ai,kind").maybeSingle();
  if (!row) return;
  const temp: string[] = [];
  const done = (ch: Record<string, unknown>) => admin.from("ig_posts").update({ ...ch, updated_at: new Date().toISOString() }).eq("id", postId);
  try {
    const acc = await tokenFor(row.user_id);
    if (!acc) throw new Error("NOT_LINKED");
    const { data: job } = await admin.from("jobs").select("id,user_id,output,input,status").eq("id", row.job_id).eq("user_id", row.user_id).maybeSingle();
    if (!job || job.status !== "done") throw new Error("NO_DESIGN");
    const own = (p: string) => p.startsWith(`${row.user_id}/`) && !p.includes("..");
    const files = (((job.output ?? {}) as { files?: { path: string; type?: string }[] }).files ?? []).filter((f) => own(String(f.path)) && f.type !== "application/pdf");
    const vids = files.filter((f) => String(f.type ?? "").startsWith("video/") || /\.mp4$/i.test(f.path));
    const pics = files.filter((f) => !vids.includes(f) && /\.(png|jpe?g|webp)$/i.test(f.path)).slice(0, 10);
    const sign = async (p: string) => { const s = (await admin.storage.from("results").createSignedUrl(p, 60 * 60)).data?.signedUrl; if (!s) throw new Error("sign"); return s; };
    const jpeg = async (p: string) => {
      const d = await admin.storage.from("results").download(p); if (d.error || !d.data) throw new Error("read");
      const buf = await sharp(Buffer.from(await d.data.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
      const dest = `${row.user_id}/${row.job_id}/ig-${crypto.randomUUID()}.jpg`;
      if ((await admin.storage.from("results").upload(dest, buf, { contentType: "image/jpeg" })).error) throw new Error("save");
      temp.push(dest); return sign(dest);
    };
    const caption = String(row.caption ?? "").slice(0, 2200);
    const ai: Record<string, string> = row.ai ? { is_ai_generated: "true" } : {};
    const story = row.kind === "story";
    let id: string;
    if (vids.length) {
      id = await container(acc.igId, acc.token, { media_type: story ? "STORIES" : "REELS", video_url: await sign(vids[0].path), ...(story ? {} : { caption }), ...ai });
      await ready(id, acc.token, 9 * 60_000);
    } else if (pics.length === 1 || story) {
      id = await container(acc.igId, acc.token, { image_url: await jpeg(pics[0].path), ...(story ? { media_type: "STORIES" } : { caption }), ...ai });
      await ready(id, acc.token, 2 * 60_000);
    } else if (pics.length > 1) {
      const kids: string[] = [];
      for (const p of pics) kids.push(await container(acc.igId, acc.token, { image_url: await jpeg(p.path), is_carousel_item: "true" }));
      for (const k of kids) await ready(k, acc.token, 2 * 60_000);
      id = await container(acc.igId, acc.token, { media_type: "CAROUSEL", children: kids.join(","), caption, ...ai });
      await ready(id, acc.token, 2 * 60_000);
    } else throw new Error("NO_FILES");
    const pub = await igJson(await fetch(`${GRAPH}/${acc.igId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: id, access_token: acc.token }) }));
    let permalink: string | null = null;
    try { permalink = (await igJson(await fetch(`${GRAPH}/${pub.id}?${new URLSearchParams({ fields: "permalink", access_token: acc.token })}`))).permalink ?? null; } catch {}
    await done({ status: "done", media_id: String(pub.id), permalink, error: null });
  } catch (e) {
    console.error("ig publish", postId, e);
    await done({ status: "failed", error: (e instanceof Error ? e.message : String(e)).slice(0, 300) });
  } finally {
    if (temp.length) await admin.storage.from("results").remove(temp).then(() => null, () => null);
  }
}
