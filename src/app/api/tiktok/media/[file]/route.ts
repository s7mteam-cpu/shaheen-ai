import { createHmac, timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * (345) a picture TikTok pulls for a photo post (TikTok only pulls from a checked address = our site). The link is made by the
 * worker (worker/ttpublish.mjs), signed with TIKTOK_CLIENT_SECRET and good for one hour; only the temporary JPEG copies
 * the worker made («…/ig-<id>.jpg») can be read this way.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const [p, exp, sig] = String(file).replace(/\.jpg$/, "").split(".");
  const secret = process.env.TIKTOK_CLIENT_SECRET;
  if (!secret || !p || !exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return new Response("not found", { status: 404 });
  const want = createHmac("sha256", `ttm:${secret}`).update(`${p}.${exp}`).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return new Response("not found", { status: 404 });
  const path = Buffer.from(p, "base64url").toString("utf8");
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/ig-[0-9a-f-]{36}\.jpg$/i.test(path)) return new Response("not found", { status: 404 });
  const d = await createAdminClient().storage.from("results").download(path);
  if (d.error || !d.data) return new Response("not found", { status: 404 });
  return new Response(d.data, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=600", "x-robots-tag": "noindex" } });
}
