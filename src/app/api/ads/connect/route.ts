import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { adminAccess } from "@/lib/server/auth";
import { SITE } from "@/lib/server/instagram";
import { adsLoginUrl, adsReady } from "@/lib/server/metaAds";

/** (329) «اربط حسابك الإعلاني»: Meta's own login with the ads permissions. Trial: full admins only. Comes back to the one
 *  registered address (/api/instagram/callback); the state cookie's last part («ads») tells it this login is for ads. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.origin !== SITE && !url.hostname.includes("localhost")) return NextResponse.redirect(`${SITE}${url.pathname}${url.search}`);
  const a = await adminAccess();
  if (!a?.full) return NextResponse.redirect(new URL("/app", url.origin));
  if (!adsReady()) return NextResponse.redirect(new URL("/app/ads?ads=off", url.origin));
  const state = randomBytes(18).toString("base64url");
  const res = NextResponse.redirect(adsLoginUrl(state));
  res.cookies.set("ig_state", `${state}|/app/ads|ads`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/instagram", maxAge: 900 });
  return res;
}
