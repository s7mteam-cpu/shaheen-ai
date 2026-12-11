import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { REDIRECT, seal, tokenFor, unseal } from "@/lib/server/instagram";

/**
 * (329) «📣 اعمله إعلان»: the customer turns a post he published from Shaheen into an Instagram ad, in HIS OWN ad account
 * (his card, his money, straight to Meta; Shaheen never holds it). Trial: admins only until Meta approves the app
 * (Business Verification + App Review for ads_management).
 *
 * The login is a second Facebook Login for Business configuration with the ads permissions (IG_ADS_CONFIG_ID on Vercel),
 * coming back to the same registered address (/api/instagram/callback, the state cookie says it is for ads).
 * Every ad is made PAUSED first; it spends nothing until he presses «شغّل» after seeing the total.
 */
const GRAPH = "https://graph.facebook.com/v26.0";
export const adsReady = () => !!process.env.IG_APP_ID && !!process.env.IG_APP_SECRET && !!process.env.IG_ADS_CONFIG_ID;
export const adsLoginUrl = (state: string) => `https://www.facebook.com/v26.0/dialog/oauth?${new URLSearchParams({ client_id: process.env.IG_APP_ID!, config_id: process.env.IG_ADS_CONFIG_ID!, redirect_uri: REDIRECT, response_type: "code", override_default_response_type: "true", state })}`;

async function gj(res: Response) {
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d?.error) throw new Error(String(d?.error?.error_user_msg ?? d?.error?.message ?? `meta ${res.status}`).slice(0, 300));
  return d;
}
const get = async (path: string, token: string, q: Record<string, string> = {}) => gj(await fetch(`${GRAPH}/${path}?${new URLSearchParams({ ...q, access_token: token })}`));
const post = async (path: string, token: string, body: Record<string, unknown>) => {
  const f = new URLSearchParams({ access_token: token });
  for (const [k, v] of Object.entries(body)) if (v !== undefined && v !== null) f.set(k, typeof v === "string" ? v : JSON.stringify(v));
  return gj(await fetch(`${GRAPH}/${path}`, { method: "POST", body: f }));
};

/** (337) Meta's long messages → a line the customer understands */
export function friendly(msg: string) {
  if (/2013004|فيديو غير صالح|invalid video|video.*(cannot|can't) be used/i.test(msg)) return "هالريل ما بتسمح ميتا تروّجه من هون (غالباً فيه صوت أو موسيقى من مكتبة إنستغرام). جرّب بوست صورة، أو ريل بصوتك الأصلي.";
  if (/development mode|وضع التطوير/i.test(msg)) return "تطبيق شاهين عند ميتا لسا تجريبي. لازم ينتشر (Live) قبل الإعلانات.";
  if (/payment|طريقة دفع|funding/i.test(msg)) return "حسابك الإعلاني ما فيه طريقة دفع. ضيف بطاقة بمدير الإعلانات عند ميتا وجرّب مرة ثانية.";
  return msg;
}

/** the one-time code → his token, kept encrypted */
export async function linkAds(userId: string, code: string) {
  const tok = await gj(await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: process.env.IG_APP_ID!, client_secret: process.env.IG_APP_SECRET!, redirect_uri: REDIRECT, code })}`));
  if (!tok?.access_token) throw new Error("no token");
  // a user token (not a system user) comes short-lived: swap it for the 60-day one
  if (Number(tok.expires_in) > 0 && Number(tok.expires_in) < 7 * 86400) {
    try {
      const long = await gj(await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: process.env.IG_APP_ID!, client_secret: process.env.IG_APP_SECRET!, fb_exchange_token: tok.access_token })}`));
      if (long?.access_token) { tok.access_token = long.access_token; tok.expires_in = long.expires_in ?? 60 * 86400; }
    } catch { /* keep the short one */ }
  }
  const exp = Number(tok.expires_in) > 0 ? new Date(Date.now() + Number(tok.expires_in) * 1000).toISOString() : null;
  const { error } = await createAdminClient().from("ad_links").upsert({ user_id: userId, token_enc: seal(tok.access_token), token_exp: exp, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

async function link(userId: string) {
  const { data } = await createAdminClient().from("ad_links").select("*").eq("user_id", userId).maybeSingle();
  if (!data) return null;
  try { return { ...data, token: unseal(data.token_enc as string) } as Record<string, string | null> & { token: string }; } catch { return null; }
}

/** (338) his chosen Facebook page (from «اربط فيسبوك»), for publishing on it too; null when none or the login ran out */
export async function fbPage(userId: string) {
  const { data } = await createAdminClient().from("ad_links").select("page_id,page_name,token_exp").eq("user_id", userId).maybeSingle();
  if (!data?.page_id || (data.token_exp && new Date(data.token_exp).getTime() < Date.now())) return null;
  return { id: String(data.page_id), name: String(data.page_name ?? "") };
}

/** what his login shares: ad accounts and Facebook pages (a page is needed: Meta's ad identity) */
export async function choices(userId: string) {
  const l = await link(userId);
  if (!l) return null;
  const errs: string[] = [];
  const many = async (paths: string[], fields: string) => {
    const out: Record<string, unknown>[] = [];
    for (const p of paths) {
      try { const d = await get(p, l.token, { fields, limit: "50" }); if (Array.isArray(d?.data)) out.push(...d.data); }
      catch (e) { errs.push(`${p}: ${(e as Error).message}`); }
      if (out.length) break;
    }
    return out;
  };
  const accFields = "id,name,currency,account_status";
  const raw = await many(["me/adaccounts", "me/assigned_ad_accounts"], accFields);
  // a Login for Business token often lists nothing under me/: the ids he shared are in the token itself (granular scopes),
  // or under the business portfolio he picked
  if (!raw.length) {
    const ids = new Set<string>();
    try {
      const dbg = await get("debug_token", `${process.env.IG_APP_ID}|${process.env.IG_APP_SECRET}`, { input_token: l.token });
      errs.unshift(`granted: ${((dbg?.data?.scopes ?? []) as string[]).join(",") || "none"} · type: ${dbg?.data?.type ?? "?"} · user: ${dbg?.data?.user_id ?? "?"}`);
      for (const g of (dbg?.data?.granular_scopes ?? []) as { scope: string; target_ids?: string[] }[])
        if (g.scope === "ads_management" || g.scope === "ads_read") for (const t of g.target_ids ?? []) ids.add(String(t).replace(/^act_/, ""));
    } catch (e) { errs.push(`debug_token: ${(e as Error).message}`); }
    if (!ids.size) {
      const biz = await many(["me/businesses"], "id");
      for (const b of biz.slice(0, 5)) for (const a of await many([`${b.id}/owned_ad_accounts`, `${b.id}/client_ad_accounts`], accFields)) raw.push(a);
    }
    for (const id of ids) {
      if (!/^\d{3,30}$/.test(id)) continue;
      try { raw.push(await get(`act_${id}`, l.token, { fields: accFields })); } catch (e) { errs.push(`act_${id}: ${(e as Error).message}`); }
    }
  }
  const seen = new Set<string>();
  const accounts = raw.map((a) => ({ id: String(a.id).startsWith("act_") ? String(a.id) : `act_${a.id}`, name: String(a.name ?? a.id), currency: String(a.currency ?? ""), ok: Number(a.account_status ?? 1) === 1 }))
    .filter((a) => !seen.has(a.id) && !!seen.add(a.id));
  const pages = (await many(["me/accounts", "me/assigned_pages"], "id,name")).map((p) => ({ id: String(p.id), name: String(p.name ?? p.id) }));
  return { accounts, pages, chosen: { account: l.ad_account_id, page: l.page_id }, why: accounts.length ? "" : errs.join(" · ").slice(0, 900) };
}

export async function choose(userId: string, account: { id: string; name: string; currency: string }, page: { id: string; name: string }) {
  if (!/^act_\d{3,30}$/.test(account.id) || !/^\d{3,30}$/.test(page.id)) throw new Error("bad id");
  const { error } = await createAdminClient().from("ad_links").update({ ad_account_id: account.id, account_name: account.name.slice(0, 120), currency: account.currency.slice(0, 8), page_id: page.id, page_name: page.name.slice(0, 120), updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/** (334) every post and reel on his Instagram (not stories), the ones he published from Shaheen first and marked */
export async function igMedia(userId: string) {
  const acc = await tokenFor(userId);
  if (!acc?.igId) return { items: [] as Media[], why: "اربط حساب إنستغرام أولاً." };
  let raw: Record<string, unknown>[] = [];
  try { const d = await get(`${acc.igId}/media`, acc.token, { fields: "id,caption,media_product_type,timestamp,permalink", limit: "50" }); raw = Array.isArray(d?.data) ? d.data : []; }
  catch (e) { return { items: [] as Media[], why: (e as Error).message }; }
  const { data: mine } = await createAdminClient().from("ig_posts").select("id,media_id").eq("user_id", userId).eq("status", "done").not("media_id", "is", null);
  const ours = new Map((mine ?? []).map((m) => [String(m.media_id), String(m.id)]));
  const items: Media[] = raw.filter((m) => m.media_product_type !== "STORY" && /^\d{5,30}$/.test(String(m.id))).map((m) => ({
    id: String(m.id), caption: String(m.caption ?? "").replace(/\s+/g, " ").slice(0, 80), reel: m.media_product_type === "REELS",
    at: String(m.timestamp ?? ""), permalink: (m.permalink as string | undefined) ?? null, igPostId: ours.get(String(m.id)) ?? null,
  }));
  items.sort((a, b) => Number(!!b.igPostId) - Number(!!a.igPostId) || b.at.localeCompare(a.at));
  return { items, why: "" };
}
export type Media = { id: string; caption: string; reel: boolean; at: string; permalink: string | null; igPostId: string | null };

/** currencies Meta counts without cents */
const NO_CENTS = new Set(["CLP", "COP", "CRC", "HUF", "ISK", "IDR", "JPY", "KRW", "PYG", "TWD", "VND"]);
export const GOALS = { reach: "وصول ومشاهدات", engage: "تفاعل (لايكات وتعليقات)" } as const;
export type Goal = keyof typeof GOALS;

/**
 * a post he published from Shaheen → campaign → ad set (countries, ages, daily budget, days, Instagram only) → creative (the
 * post itself) → ad. All PAUSED. Any step failing stops there and the reason is kept.
 */
export async function createBoost(userId: string, o: { mediaId: string; goal: Goal; countries: string[]; ageMin: number; ageMax: number; daily: number; days: number }) {
  const admin = createAdminClient();
  const l = await link(userId);
  if (!l?.ad_account_id || !l.page_id) throw new Error("اختار حسابك الإعلاني وصفحتك أولاً.");
  const acc = await tokenFor(userId);
  if (!acc?.igId) throw new Error("اربط حساب إنستغرام أولاً.");
  const m = (await igMedia(userId)).items.find((x) => x.id === o.mediaId);
  if (!m) throw new Error("اختار منشور من حسابك على إنستغرام.");
  const p = { id: m.igPostId, media_id: m.id }, ig = { ig_user_id: acc.igId };
  const minor = Math.round(o.daily * (NO_CENTS.has(String(l.currency)) ? 1 : 100));
  const { data: row, error } = await admin.from("ads").insert({ user_id: userId, ig_post_id: p.id, media_id: p.media_id, goal: o.goal, daily_budget: o.daily, currency: l.currency, days: o.days, targeting: { countries: o.countries, ageMin: o.ageMin, ageMax: o.ageMax }, status: "paused" }).select("id").single();
  if (error || !row) throw new Error("تعذّر الحفظ. (ملف SQL الخاص بالتحديث 329)");
  const save = (ch: Record<string, unknown>) => admin.from("ads").update({ ...ch, updated_at: new Date().toISOString() }).eq("id", row.id);
  const act = l.ad_account_id, name = `Shaheen ${new Date().toISOString().slice(0, 10)}`;
  try {
    const camp = await post(`${act}/campaigns`, l.token, { name, objective: o.goal === "reach" ? "OUTCOME_AWARENESS" : "OUTCOME_ENGAGEMENT", status: "PAUSED", special_ad_categories: [], is_adset_budget_sharing_enabled: false });
    await save({ campaign_id: camp.id });
    const start = new Date(Date.now() + 5 * 60_000), end = new Date(start.getTime() + o.days * 86400_000);
    const set = await post(`${act}/adsets`, l.token, {
      name, campaign_id: camp.id, status: "PAUSED", daily_budget: String(minor), billing_event: "IMPRESSIONS",
      optimization_goal: o.goal === "reach" ? "REACH" : "POST_ENGAGEMENT", ...(o.goal === "engage" ? { destination_type: "ON_POST" } : {}),
      bid_strategy: "LOWEST_COST_WITHOUT_CAP", start_time: start.toISOString(), end_time: end.toISOString(),
      targeting: { geo_locations: { countries: o.countries }, age_min: o.ageMin, age_max: o.ageMax, publisher_platforms: ["instagram"], instagram_positions: ["stream", "story", "reels"], targeting_automation: { advantage_audience: 0 } },
    });
    await save({ adset_id: set.id });
    const cr = await post(`${act}/adcreatives`, l.token, { name, object_id: l.page_id, instagram_user_id: ig.ig_user_id, source_instagram_media_id: p.media_id });
    await save({ creative_id: cr.id });
    const ad = await post(`${act}/ads`, l.token, { name, adset_id: set.id, creative: { creative_id: cr.id }, status: "PAUSED" });
    await save({ ad_id: ad.id });
    return { id: row.id as string };
  } catch (e) {
    const why = friendly(String((e as Error).message)).slice(0, 300);
    await save({ status: "failed", error: why });
    throw new Error(why);
  }
}

/** «شغّل» / «أوقف»: the campaign, ad set and ad together */
export async function setRunning(userId: string, id: string, on: boolean) {
  const admin = createAdminClient();
  const l = await link(userId);
  const { data: a } = await admin.from("ads").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!l || !a?.ad_id || a.status === "failed") throw new Error("الإعلان مش جاهز.");
  const st = on ? "ACTIVE" : "PAUSED";
  try { for (const x of [a.campaign_id, a.adset_id, a.ad_id]) await post(String(x), l.token, { status: st }); }
  catch (e) {
    const why = friendly(String((e as Error).message)).slice(0, 300);
    await admin.from("ads").update({ error: why, updated_at: new Date().toISOString() }).eq("id", id);
    throw new Error(why);
  }
  await admin.from("ads").update({ status: on ? "active" : "paused", updated_at: new Date().toISOString() }).eq("id", id);
}

/** (337) «🗑 احذف»: not while it runs; the campaign goes at Meta too (its ad set and ad with it) */
export async function removeAd(userId: string, id: string) {
  const admin = createAdminClient();
  const { data: a } = await admin.from("ads").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!a) throw new Error("ما لقينا الإعلان.");
  if (a.status === "active") throw new Error("أوقف الإعلان أول، وبعدين احذفه.");
  const l = await link(userId);
  if (l && a.campaign_id) { try { await gj(await fetch(`${GRAPH}/${a.campaign_id}?${new URLSearchParams({ access_token: l.token })}`, { method: "DELETE" })); } catch { /* already gone */ } }
  await admin.from("ads").delete().eq("id", id).eq("user_id", userId);
}

/** his ads with Meta's numbers (shown, reached, clicks, spent) and Meta's own state (in review, rejected…) */
export async function myAds(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("ads").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(30);
  const l = await link(userId);
  const out = [];
  for (const a of data ?? []) {
    let stats: Record<string, string> | null = null, meta: string | null = null;
    if (l && a.ad_id) {
      try { stats = (await get(`${a.ad_id}/insights`, l.token, { fields: "impressions,reach,clicks,spend", date_preset: "maximum" }))?.data?.[0] ?? null; } catch { /* none yet */ }
      try {
        const d = await get(String(a.ad_id), l.token, { fields: "effective_status,issues_info" });
        meta = d?.effective_status ?? null;
        const issue = (d?.issues_info ?? [])[0];
        if (meta === "WITH_ISSUES" && issue && !a.error) a.error = String(issue.error_message ?? issue.error_summary ?? "");
      } catch { /* ignore */ }
    }
    out.push({ ...a, error: a.error ? friendly(String(a.error)) : null, stats, meta });
  }
  return out;
}
