import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { metaUser } from "@/lib/server/flags";
import { SITE } from "@/lib/server/instagram";
import { adsLoginUrl, adsReady } from "@/lib/server/metaAds";

/** (329) «اربط حسابك الإعلاني»: Meta's own login with the ads permissions. Trial: full admins only. Comes back to the one
 *  registered address (/api/instagram/callback); the state cookie's last part («ads») tells it this login is for ads. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.origin !== SITE && !url.hostname.includes("localhost")) return NextResponse.redirect(`${SITE}${url.pathname}${url.search}`);
  if (!(await metaUser())) return NextResponse.redirect(new URL("/app", url.origin));
  if (!adsReady()) return NextResponse.redirect(new URL("/app/ads?ads=off", url.origin));
  const state = randomBytes(18).toString("base64url");
  const res = NextResponse.redirect(adsLoginUrl(state));
  const nx = url.searchParams.get("next") ?? "";
  const back = /^\/app\/[a-z0-9/_-]{0,60}$/i.test(nx) ? nx : "/app/ads"; // (341) هويتي's card comes back to هويتي
  res.cookies.set("ig_state", `${state}|${back}|ads`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/instagram", maxAge: 900 });
  return res;
}
