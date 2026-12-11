import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE, seal, unseal } from "@/lib/server/instagram";

/**
 * (345) «تيك توك»: Login Kit (the customer's own TikTok login) + Content Posting API (Direct Post).
 * Keys on Vercel AND Railway: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET (the worker renews keys and sends the videos).
 * Before TikTok's audit every post is private (SELF_ONLY) and only 5 accounts a day can post.
 */
const API = "https://open.tiktokapis.com/v2";
export const TT_REDIRECT = `${SITE}/api/tiktok/callback`; // the one address registered in the TikTok app (Login Kit)
export const ttReady = () => !!process.env.TIKTOK_CLIENT_KEY && !!process.env.TIKTOK_CLIENT_SECRET;
export const ttLoginUrl = (state: string) => `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, scope: "user.info.basic,video.publish,video.upload", response_type: "code", redirect_uri: TT_REDIRECT, state })}`;

async function tj(res: Response) {
  const d = await res.json().catch(() => ({}));
  const e = d?.error;
  if (!res.ok || (e && e.code && e.code !== "ok") || d?.error_description) throw new Error(String(e?.message || e?.code || d?.error_description || `tiktok ${res.status}`).slice(0, 300));
  return d;
}
const form = (o: Record<string, string>) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" }, body: new URLSearchParams(o) });
const at = (sec: unknown) => (Number(sec) > 0 ? new Date(Date.now() + Number(sec) * 1000).toISOString() : null);

/** the one-time code → his keys (kept encrypted) + his name and picture */
export async function linkTikTok(userId: string, code: string) {
  const t = await tj(await fetch(`${API}/oauth/token/`, form({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, code, grant_type: "authorization_code", redirect_uri: TT_REDIRECT })));
  if (!t?.access_token || !t?.refresh_token || !t?.open_id) throw new Error("no token");
  let name: string | null = null, avatar: string | null = null;
  try {
    const u = await tj(await fetch(`${API}/user/info/?fields=open_id,avatar_url,display_name`, { headers: { authorization: `Bearer ${t.access_token}` } }));
    name = u?.data?.user?.display_name ?? null; avatar = u?.data?.user?.avatar_url ?? null;
  } catch { /* the name is only for show */ }
  const { error } = await createAdminClient().from("tt_accounts").upsert({ user_id: userId, open_id: String(t.open_id), name, avatar, token_enc: seal(t.access_token), token_exp: at(t.expires_in), refresh_enc: seal(t.refresh_token), refresh_exp: at(t.refresh_expires_in), scope: String(t.scope ?? ""), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/** his access key, renewed first when it is about to run out (TikTok replaces the renewal key each time: the new one is saved) */
export async function ttToken(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("tt_accounts").select("*").eq("user_id", userId).maybeSingle();
  if (!data) return null;
  if (data.token_exp && new Date(data.token_exp).getTime() > Date.now() + 5 * 60_000) return { token: unseal(data.token_enc), openId: data.open_id as string, name: data.name as string | null, avatar: data.avatar as string | null };
  if (data.refresh_exp && new Date(data.refresh_exp).getTime() < Date.now()) return null;
  try {
    const t = await tj(await fetch(`${API}/oauth/token/`, form({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, grant_type: "refresh_token", refresh_token: unseal(data.refresh_enc) })));
    await admin.from("tt_accounts").update({ token_enc: seal(t.access_token), token_exp: at(t.expires_in), ...(t.refresh_token ? { refresh_enc: seal(t.refresh_token), refresh_exp: at(t.refresh_expires_in) } : {}), updated_at: new Date().toISOString() }).eq("user_id", userId);
    return { token: String(t.access_token), openId: data.open_id as string, name: data.name as string | null, avatar: data.avatar as string | null };
  } catch { return null; }
}

/** what his account allows right now (TikTok's rules: the posting screen shows these, fresh, every time) */
export async function creatorInfo(userId: string) {
  const k = await ttToken(userId);
  if (!k) return null;
  const d = await tj(await fetch(`${API}/post/publish/creator_info/query/`, { method: "POST", headers: { authorization: `Bearer ${k.token}`, "content-type": "application/json; charset=UTF-8" } }));
  const c = d?.data ?? {};
  return {
    name: String(c.creator_nickname ?? k.name ?? ""), username: String(c.creator_username ?? ""), avatar: String(c.creator_avatar_url ?? k.avatar ?? ""),
    privacy: (Array.isArray(c.privacy_level_options) ? c.privacy_level_options : []).map(String),
    commentOff: !!c.comment_disabled, duetOff: !!c.duet_disabled, stitchOff: !!c.stitch_disabled, maxSec: Number(c.max_video_post_duration_sec) || 0,
  };
}

/** «فك الربط»: the keys are revoked at TikTok and forgotten here */
export async function unlinkTikTok(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("tt_accounts").select("token_enc").eq("user_id", userId).maybeSingle();
  if (data) { try { await fetch(`${API}/oauth/revoke/`, form({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, token: unseal(data.token_enc) })); } catch { /* gone already */ } }
  await admin.from("tt_accounts").delete().eq("user_id", userId);
}

/** the TikTok choices of one send, checked: only TikTok's own values pass */
export const PRIVACY = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"] as const;
export function ttOpts(x: unknown) {
  const o = (x ?? {}) as Record<string, unknown>;
  const privacy = PRIVACY.includes(o.privacy as never) ? String(o.privacy) : "";
  if (!privacy) return null;
  const brandOwn = o.brandOwn === true, brandPaid = o.brandPaid === true;
  if (brandPaid && privacy === "SELF_ONLY") return null; // TikTok: branded content cannot be private
  return { privacy, comment: o.comment === true, duet: o.duet === true, stitch: o.stitch === true, brandOwn, brandPaid, aigc: o.aigc === true };
}
