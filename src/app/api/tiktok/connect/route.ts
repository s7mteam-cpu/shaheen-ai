import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/server/auth";
import { SITE } from "@/lib/server/instagram";
import { ttReady, ttLoginUrl } from "@/lib/server/tiktok";
import { ttShown } from "@/lib/server/flags";

/** (345) «اربط تيك توك»: TikTok's own login page (we never see his password). A random state in a short cookie stops forged returns. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.origin !== SITE && !url.hostname.includes("localhost")) return NextResponse.redirect(`${SITE}${url.pathname}${url.search}`);
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", url.origin));
  if (!ttReady() || !(await ttShown())) return NextResponse.redirect(new URL("/app/brand?tt=off#social", url.origin));
  const back = (url.searchParams.get("next") ?? "").startsWith("/app/") ? url.searchParams.get("next")! : "/app/brand";
  const state = randomBytes(18).toString("base64url");
  const res = NextResponse.redirect(ttLoginUrl(state));
  res.cookies.set("tt_state", `${state}|${back}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/tiktok", maxAge: 900 });
  return res;
}
